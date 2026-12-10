import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Faculty } from '../entities/Faculty';
import { Course } from '../entities/Course';
import { Assignment } from '../entities/Assignment';
import { Room } from '../entities/Room';
import { AuthRequest } from '../middleware/auth';
import { canAccessDepartment, canAccessProgram, isScopedChair } from '../utils/accessScope';

export class ReportController {
  private facultyRepo = AppDataSource.getRepository(Faculty);
  private courseRepo = AppDataSource.getRepository(Course);
  private assignmentRepo = AppDataSource.getRepository(Assignment);
  private roomRepo = AppDataSource.getRepository(Room);

  private filterFacultyByScope(user: AuthRequest['user'], faculty: Faculty[]) {
    return isScopedChair(user) ? faculty.filter(member => canAccessDepartment(user, member.department)) : faculty;
  }

  private filterCoursesByScope(user: AuthRequest['user'], courses: Course[]) {
    return isScopedChair(user)
      ? courses.filter(course => canAccessDepartment(user, course.department) || canAccessProgram(user, course.program))
      : courses;
  }

  private filterAssignmentsByScope(user: AuthRequest['user'], assignments: Assignment[]) {
    return isScopedChair(user)
      ? assignments.filter(assignment =>
          canAccessDepartment(user, assignment.course?.department) ||
          canAccessProgram(user, assignment.course?.program)
        )
      : assignments;
  }

  getDashboardData = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const semester = req.query.semester ? String(req.query.semester) : undefined;
      const academicYear = req.query.academicYear ? String(req.query.academicYear) : undefined;

      const faculty = await this.facultyRepo.find({
        relations: ['assignments', 'assignments.course'],
      });
      const courses = await this.courseRepo.find();
      const assignments = await this.assignmentRepo.find({
        relations: ['course', 'faculty'],
      });

      const scopedFaculty = this.filterFacultyByScope(currentUser, faculty).filter(f => f.isActive);
      const scopedCourses = this.filterCoursesByScope(currentUser, courses).filter(c => {
        if (!c.isActive) return false;
        if (semester && c.semester !== semester) return false;
        return true;
      });
      const scopedAssignments = this.filterAssignmentsByScope(currentUser, assignments).filter(a => {
        if (semester && a.semester !== semester) return false;
        if (academicYear && a.academicYear !== academicYear) return false;
        return true;
      });

      const totalFaculty = scopedFaculty.length;
      const totalCourses = scopedCourses.length;
      const totalAssignments = scopedAssignments.length;
      const approvedAssignments = scopedAssignments.filter(
        a => a.status === 'Approved' || a.status === 'Active'
      ).length;
      const pendingAssignments = scopedAssignments.filter(a => a.status === 'Proposed').length;
      const unassignedCount = scopedAssignments.filter(
        a => !a.facultyId && !String(a.notes || '').toLowerCase().includes('servicing')
      ).length;
      const tbaRoomCount = scopedAssignments.filter(
        a =>
          (a.status === 'Approved' || a.status === 'Active') &&
          (!a.room || a.room.trim() === '' || a.room.trim().toUpperCase() === 'TBA')
      ).length;

      const getAssignmentHours = (a: any) => {
        if (a.timeSlot?.startTime && a.timeSlot?.endTime) {
          const [sh, sm] = String(a.timeSlot.startTime).split(':').map(Number);
          const [eh, em] = String(a.timeSlot.endTime).split(':').map(Number);
          const mins = (eh * 60 + em) - (sh * 60 + sm);
          if (mins > 0) return mins / 60;
        }
        return Number(a.contactHours || 0);
      };

      const timeToDecimalHours = (timeStr?: string): number => {
        if (!timeStr) return 0;
        const [hours, minutes] = String(timeStr).split(':').map(Number);
        return (hours || 0) + (minutes || 0) / 60;
      };

      const classifyLoad = (a: any, facultyType: string): 'Regular' | 'Extra' | 'Temporary' => {
        if (a.isSubstitution) return 'Temporary';
        if (a.type === 'Extra') return 'Extra';
        if (facultyType === 'Designee' && a.timeSlot) {
          const dayOfWeek = a.timeSlot.dayOfWeek;
          if (dayOfWeek === 6 || dayOfWeek === 0) return 'Temporary';
          const startHour = timeToDecimalHours(a.timeSlot.startTime);
          const endHour = timeToDecimalHours(a.timeSlot.endTime);
          if (startHour >= 9.0 && endHour <= 18.0) return 'Regular';
          if ((startHour >= 7.5 && endHour <= 9.0) || (startHour >= 18.0 && endHour <= 21.0)) {
            return 'Extra';
          }
        }
        return 'Regular';
      };

      const facultySummary = scopedFaculty.map(f => {
        const matching = (f.assignments || []).filter(a => {
          if (a.status !== 'Approved' && a.status !== 'Active') return false;
          if (semester && a.semester !== semester) return false;
          if (academicYear && a.academicYear !== academicYear) return false;
          return true;
        });

        let regularLoad = 0;
        let extraLoad = 0;
        let temporaryLoad = 0;
        for (const a of matching) {
          const hrs = getAssignmentHours(a);
          const cat = classifyLoad(a, f.type);
          if (cat === 'Temporary') temporaryLoad += hrs;
          else if (cat === 'Extra') extraLoad += hrs;
          else regularLoad += hrs;
        }

        const maxLoad = this.getMaxLoadForFaculty(f);
        const totalLoad = regularLoad + extraLoad + temporaryLoad;
        const subjects = Array.from(
          new Set(
            matching.map(a => {
              const code = a.course?.code || 'Subject';
              const sec = a.section ? ` (${a.section})` : '';
              return `${code}${sec}`;
            })
          )
        );

        return {
          facultyId: f.id,
          name: f.fullName || `${f.firstName} ${f.lastName}`,
          type: f.type,
          department: f.department,
          regularLoad,
          extraLoad,
          temporaryLoad,
          totalLoad,
          maxLoad,
          isOverloaded: regularLoad + extraLoad > maxLoad,
          subjects,
        };
      });

      const facultyWithLoad = facultySummary.filter(f => f.totalLoad > 0).length;
      const facultyWithoutLoad = totalFaculty - facultyWithLoad;
      const overloadedFaculty = facultySummary.filter(f => f.isOverloaded).length;

      const alerts: string[] = [];
      if (pendingAssignments > 0) {
        alerts.push(`${pendingAssignments} proposed class assignment(s) are waiting for approval.`);
      }
      if (unassignedCount > 0) {
        alerts.push(`${unassignedCount} class(es) still need a faculty member assigned.`);
      }
      if (tbaRoomCount > 0) {
        alerts.push(`${tbaRoomCount} approved class(es) still have Room set to TBA.`);
      }
      if (overloadedFaculty > 0) {
        alerts.push(`${overloadedFaculty} faculty member(s) exceed their maximum load limit.`);
      }

      const stats = {
        totalFaculty,
        facultyWithLoad,
        facultyWithoutLoad,
        totalCourses,
        totalAssignments,
        approvedAssignments,
        pendingAssignments,
        unassignedCount,
        tbaRoomCount,
        complianceIssues: overloadedFaculty,
      };

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const formatTime12 = (timeStr?: string) => {
        if (!timeStr || !String(timeStr).includes(':')) return timeStr || '';
        const [h, m] = String(timeStr).split(':').map(Number);
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return `${h12}:${String(m || 0).padStart(2, '0')} ${period}`;
      };
      const isServicingAssignment = (a: Assignment) =>
        String(a.notes || '').toLowerCase().includes('servicing');
      const isTbaRoom = (room?: string | null) => {
        const norm = String(room || '').trim().toUpperCase();
        return !norm || norm === 'TBA' || norm === 'TBD';
      };

      const activeRooms = await this.roomRepo.find({
        where: { isActive: true },
        order: { code: 'ASC' },
      });

      const allTermAssignments = assignments.filter(a => {
        if (a.status === 'Completed') return false;
        if (semester && a.semester !== semester) return false;
        if (academicYear && a.academicYear !== academicYear) return false;
        return true;
      });

      const slotsOverlap = (
        a: { dayOfWeek: number; startTime: string; endTime: string },
        b: { dayOfWeek: number; startTime: string; endTime: string }
      ) => a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && a.endTime > b.startTime;

      const getAvailableRoomsForAssignment = (target: Assignment): string[] => {
        if (!target.timeSlot) return [];
        const occupied = new Set(
          allTermAssignments
            .filter(
              other =>
                other.id !== target.id &&
                !isTbaRoom(other.room) &&
                other.timeSlot &&
                slotsOverlap(other.timeSlot, target.timeSlot)
            )
            .map(other => String(other.room).trim().toUpperCase())
        );

        const prefersLab =
          Number(target.laboratoryHours || 0) > 0 && Number(target.lectureHours || 0) === 0;

        return activeRooms
          .filter(r => !occupied.has(r.code.trim().toUpperCase()))
          .sort((a, b) => {
            const aMatch = prefersLab ? a.type === 'Laboratory' : a.type !== 'Laboratory';
            const bMatch = prefersLab ? b.type === 'Laboratory' : b.type !== 'Laboratory';
            if (aMatch !== bMatch) return aMatch ? -1 : 1;
            return a.code.localeCompare(b.code);
          })
          .map(r => r.code);
      };

      const unassignedSubjects = scopedAssignments
        .filter(a => !a.facultyId && !isServicingAssignment(a))
        .map(a => ({
          id: a.id,
          courseCode: a.course?.code || 'Unknown',
          courseName: a.course?.name || '',
          section: a.section || 'No section',
          day: a.timeSlot ? dayNames[a.timeSlot.dayOfWeek] || '' : '',
          time: a.timeSlot
            ? `${formatTime12(a.timeSlot.startTime)} – ${formatTime12(a.timeSlot.endTime)}`
            : '',
          room: a.room || 'TBA',
          status: a.status,
          isServicing: false,
        }));

      const tbaRoomSubjects = scopedAssignments
        .filter(a => a.status !== 'Completed' && isTbaRoom(a.room))
        .sort((a, b) => Number(isServicingAssignment(a)) - Number(isServicingAssignment(b)))
        .map(a => {
          const available = getAvailableRoomsForAssignment(a);
          return {
            id: a.id,
            courseCode: a.course?.code || 'Unknown',
            courseName: a.course?.name || '',
            section: a.section || 'No section',
            facultyName: a.faculty
              ? `${a.faculty.firstName} ${a.faculty.lastName}`
              : isServicingAssignment(a)
              ? 'Servicing Subject'
              : 'Unassigned',
            day: a.timeSlot ? dayNames[a.timeSlot.dayOfWeek] || '' : '',
            time: a.timeSlot
              ? `${formatTime12(a.timeSlot.startTime)} – ${formatTime12(a.timeSlot.endTime)}`
              : '',
            status: a.status,
            isServicing: isServicingAssignment(a),
            suggestedRooms: available.slice(0, 5),
            availableRoomCount: available.length,
          };
        });

      res.json({
        stats,
        alerts,
        facultySummary: facultySummary
          .sort((a, b) => b.totalLoad - a.totalLoad)
          .slice(0, 8),
        unassignedSubjects,
        tbaRoomSubjects,
      });
    } catch (error) {
      console.error('Dashboard data error:', error);
      res.status(500).json({ error: 'Failed to generate dashboard data' });
    }
  };

  private getMaxLoadForFaculty(faculty: Faculty): number {
    const limits = {
      Regular: 30, // 21 regular + 9 extra
      PartTime: 12, // 12 regular + 0 extra
      Temporary: 30, // 21 regular + 9 extra
      Designee: 15, // 9 regular + 6 extra
      AdminFaculty: 15, // 0 regular + 15 extra
      FullTimePartTime: 24, // 24 regular + 0 extra
    };
    return limits[faculty.type as keyof typeof limits] || 0;
  }

  getLoadDistribution = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const semester = req.query.semester ? String(req.query.semester) : undefined;
      const academicYear = req.query.academicYear ? String(req.query.academicYear) : undefined;

      const faculty = await this.facultyRepo.find({
        relations: ['assignments', 'assignments.course'],
      });

      const timeToDecimalHours = (timeStr?: string): number => {
        if (!timeStr) return 0;
        const [hours, minutes] = String(timeStr).split(':').map(Number);
        return (hours || 0) + (minutes || 0) / 60;
      };

      const classifyAssignmentLoadType = (
        a: any,
        facultyType: string
      ): 'Regular' | 'Extra' | 'Temporary' => {
        if (a.isSubstitution) {
          return 'Temporary';
        }
        if (a.type === 'Extra') {
          return 'Extra';
        }
        if (facultyType === 'Designee' && a.timeSlot) {
          const dayOfWeek = a.timeSlot.dayOfWeek;
          if (dayOfWeek === 6 || dayOfWeek === 0) {
            return 'Temporary';
          }
          const startHour = timeToDecimalHours(a.timeSlot.startTime);
          const endHour = timeToDecimalHours(a.timeSlot.endTime);
          if (startHour >= 9.0 && endHour <= 18.0) {
            return 'Regular';
          }
          if ((startHour >= 7.5 && endHour <= 9.0) || (startHour >= 18.0 && endHour <= 21.0)) {
            return 'Extra';
          }
        }
        return 'Regular';
      };

      const getAssignmentHours = (a: any) => {
        if (a.timeSlot?.startTime && a.timeSlot?.endTime) {
          const [sh, sm] = String(a.timeSlot.startTime).split(':').map(Number);
          const [eh, em] = String(a.timeSlot.endTime).split(':').map(Number);
          const mins = (eh * 60 + em) - (sh * 60 + sm);
          if (mins > 0) return mins / 60;
        }
        return Number(a.contactHours || 0);
      };
      
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const formatTime12 = (timeStr?: string) => {
        if (!timeStr || !String(timeStr).includes(':')) return timeStr || '';
        const [h, m] = String(timeStr).split(':').map(Number);
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return `${h12}:${String(m || 0).padStart(2, '0')} ${period}`;
      };

      const distribution = this.filterFacultyByScope(currentUser, faculty).map(f => {
        const matchingAssignments = (f.assignments || []).filter(a => {
          if (a.status !== 'Approved' && a.status !== 'Active') return false;
          if (semester && a.semester !== semester) return false;
          if (academicYear && a.academicYear !== academicYear) return false;
          return true;
        });

        let regularLoad = 0;
        let extraLoad = 0;
        let temporaryLoad = 0;
        const subjects: Array<{
          courseCode: string;
          courseName: string;
          section: string;
          day: string;
          time: string;
          room: string;
          loadType: string;
          hours: number;
        }> = [];

        for (const a of matchingAssignments) {
          const hrs = getAssignmentHours(a);
          const loadCategory = classifyAssignmentLoadType(a, f.type);
          if (loadCategory === 'Temporary') {
            temporaryLoad += hrs;
          } else if (loadCategory === 'Extra') {
            extraLoad += hrs;
          } else {
            regularLoad += hrs;
          }

          subjects.push({
            courseCode: a.course?.code || 'Unknown',
            courseName: a.course?.name || '',
            section: a.section || 'No section',
            day: a.timeSlot ? dayNames[a.timeSlot.dayOfWeek] || '' : '',
            time: a.timeSlot
              ? `${formatTime12(a.timeSlot.startTime)} – ${formatTime12(a.timeSlot.endTime)}`
              : '',
            room: a.room || 'TBA',
            loadType: loadCategory === 'Temporary' ? 'Temporary Substitution' : loadCategory,
            hours: hrs,
          });
        }

        const distinctSections = new Set(
          matchingAssignments.map(a =>
            a.sectionId
              ? `id:${a.sectionId}`
              : a.section
              ? `code:${String(a.section).trim().toUpperCase()}`
              : `assignment:${a.id}`
          )
        );

        return {
          facultyId: f.id,
          name: f.fullName,
          type: f.type,
          department: f.department,
          regularLoad,
          extraLoad,
          temporaryLoad,
          totalLoad: regularLoad + extraLoad + temporaryLoad,
          sections: distinctSections.size,
          assignments: matchingAssignments.length,
          subjects,
        };
      });
      
      res.json(distribution);
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate load distribution report' });
    }
  };

  getComplianceReport = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const semester = req.query.semester ? String(req.query.semester) : undefined;
      const academicYear = req.query.academicYear ? String(req.query.academicYear) : undefined;
      const violations: Array<{
        type: string;
        faculty?: string;
        section?: string;
        course?: string;
        day?: string;
        reason: string;
      }> = [];

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const toMinutes = (timeStr?: string) => {
        if (!timeStr || !String(timeStr).includes(':')) return 0;
        const [h, m] = String(timeStr).split(':').map(Number);
        return (h || 0) * 60 + (m || 0);
      };
      const formatTime12 = (timeStr?: string) => {
        if (!timeStr || !String(timeStr).includes(':')) return timeStr || '';
        const [h, m] = String(timeStr).split(':').map(Number);
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return `${h12}:${String(m || 0).padStart(2, '0')} ${period}`;
      };

      const faculty = await this.facultyRepo.find({
        relations: ['assignments', 'assignments.course', 'assignments.sectionEntity'],
      });
      const scopedFaculty = this.filterFacultyByScope(currentUser, faculty).filter(f => f.isActive);

      for (const f of scopedFaculty) {
        const facultyName = f.fullName || `${f.firstName} ${f.lastName}`.trim();
        const matchingAssignments = (f.assignments || []).filter(a => {
          if (a.status !== 'Approved' && a.status !== 'Active') return false;
          if (semester && a.semester !== semester) return false;
          if (academicYear && a.academicYear !== academicYear) return false;
          return true;
        });

        // Group by dayOfWeek for daily schedule checks
        const byDay = new Map<number, Assignment[]>();
        let totalNonTempHours = 0;

        for (const a of matchingAssignments) {
          if (a.timeSlot) {
            const list = byDay.get(a.timeSlot.dayOfWeek) || [];
            list.push(a);
            byDay.set(a.timeSlot.dayOfWeek, list);

            const mins = toMinutes(a.timeSlot.endTime) - toMinutes(a.timeSlot.startTime);
            const hrs = mins > 0 ? mins / 60 : Number(a.contactHours || 0);
            if (!a.isSubstitution && !(f.type === 'Designee' && (a.timeSlot.dayOfWeek === 6 || a.timeSlot.dayOfWeek === 0))) {
              totalNonTempHours += hrs;
            }
          }
        }

        const maxLoad = this.getMaxLoadForFaculty(f);
        if (maxLoad > 0 && totalNonTempHours > maxLoad) {
          violations.push({
            type: 'Overloaded Faculty',
            faculty: facultyName,
            reason: `Assigned ${totalNonTempHours} hrs (excluding temporary substitution), exceeding the ${maxLoad}-hr limit for ${f.type}.`,
          });
        }
      }

      // Rules 1 & 2: Check by section & day (1 class in a day prohibited, and break > 3 hours prohibited)
      const allTermAssignments = await this.assignmentRepo.find({
        where: [
          { status: 'Approved' },
          { status: 'Active' },
        ],
        relations: ['course', 'faculty', 'sectionEntity'],
      });
      const termFilteredAllAssignments = allTermAssignments.filter(a => {
        if (semester && a.semester !== semester) return false;
        if (academicYear && a.academicYear !== academicYear) return false;
        return Boolean(a.timeSlot);
      });
      const scopedTermAssignments = this.filterAssignmentsByScope(currentUser, termFilteredAllAssignments);
      const scopedIds = new Set(scopedTermAssignments.map(a => a.id));

      const bySectionDay = new Map<string, { displaySection: string; dayOfWeek: number; items: Assignment[] }>();
      for (const a of scopedTermAssignments) {
        const rawSec = (a.section || a.sectionEntity?.sectionCode || '').trim();
        if (!rawSec) continue;
        const key = `${rawSec.toUpperCase()}::${a.timeSlot.dayOfWeek}`;
        const existing = bySectionDay.get(key);
        if (existing) {
          existing.items.push(a);
        } else {
          bySectionDay.set(key, {
            displaySection: rawSec,
            dayOfWeek: a.timeSlot.dayOfWeek,
            items: [a],
          });
        }
      }

      for (const { displaySection, dayOfWeek, items } of bySectionDay.values()) {
        const dayName = dayNames[dayOfWeek] || `Day ${dayOfWeek}`;
        const sorted = [...items].sort(
          (a, b) => toMinutes(a.timeSlot?.startTime) - toMinutes(b.timeSlot?.startTime)
        );

        // Rule 1: 1 class for 1 day is prohibited (by section)
        if (sorted.length === 1) {
          const onlyClass = sorted[0];
          const courseLabel = onlyClass.course?.code || 'Class';
          violations.push({
            type: 'Single Class in a Day',
            section: displaySection,
            course: courseLabel,
            day: dayName,
            reason: `${dayName}: Section ${displaySection} has only 1 class scheduled (${courseLabel}, ${formatTime12(onlyClass.timeSlot.startTime)}–${formatTime12(onlyClass.timeSlot.endTime)}). A single class in one day is prohibited.`,
          });
          continue;
        }

        // Rule 2: Break hour between consecutive classes must not exceed 3 hours (by section)
        for (let i = 0; i < sorted.length - 1; i++) {
          const prev = sorted[i];
          const next = sorted[i + 1];
          const gapMinutes = toMinutes(next.timeSlot?.startTime) - toMinutes(prev.timeSlot?.endTime);
          if (gapMinutes > 180) {
            const gapHours = Number((gapMinutes / 60).toFixed(1));
            const prevLabel = prev.course?.code || 'Class';
            const nextLabel = next.course?.code || 'Class';
            violations.push({
              type: 'Break Exceeds 3 Hours',
              section: displaySection,
              course: `${prevLabel} → ${nextLabel}`,
              day: dayName,
              reason: `${dayName}: Section ${displaySection} has a ${gapHours}-hour break between ${prevLabel} (ends ${formatTime12(prev.timeSlot.endTime)}) and ${nextLabel} (starts ${formatTime12(next.timeSlot.startTime)}). Break must not exceed 3 hours.`,
            });
          }
        }
      }

      // Rules 3 & 4: Room Conflicts & Schedule Conflicts (checked across all departments when at least one side is in scope)
      const reportedConflictKeys = new Set<string>();
      const getAssignmentLabel = (a: Assignment) => ({
        course: a.course?.code || 'Class',
        section: (a.section || a.sectionEntity?.sectionCode || '').trim() || 'No Section',
        faculty: a.faculty ? (a.faculty.fullName || `${a.faculty.firstName} ${a.faculty.lastName}`.trim()) : 'TBA',
        room: (a.room || a.sectionEntity?.room || '').trim(),
        time: `${formatTime12(a.timeSlot?.startTime)}–${formatTime12(a.timeSlot?.endTime)}`,
      });

      for (let i = 0; i < termFilteredAllAssignments.length; i++) {
        const a = termFilteredAllAssignments[i];
        const aStart = toMinutes(a.timeSlot?.startTime);
        const aEnd = toMinutes(a.timeSlot?.endTime);
        if (aEnd <= aStart) continue;

        for (let j = i + 1; j < termFilteredAllAssignments.length; j++) {
          const b = termFilteredAllAssignments[j];
          if (!scopedIds.has(a.id) && !scopedIds.has(b.id)) continue;
          if (a.semester !== b.semester || a.academicYear !== b.academicYear) continue;
          if (a.timeSlot.dayOfWeek !== b.timeSlot.dayOfWeek) continue;

          const bStart = toMinutes(b.timeSlot?.startTime);
          const bEnd = toMinutes(b.timeSlot?.endTime);
          if (bEnd <= bStart) continue;
          if (!(aStart < bEnd && aEnd > bStart)) continue;

          const dayName = dayNames[a.timeSlot.dayOfWeek] || `Day ${a.timeSlot.dayOfWeek}`;
          const infoA = getAssignmentLabel(a);
          const infoB = getAssignmentLabel(b);
          const pairKey = [a.id, b.id].sort().join('::');

          // Room Conflict
          const roomA = infoA.room.toLowerCase();
          const roomB = infoB.room.toLowerCase();
          if (
            roomA &&
            roomB &&
            roomA === roomB &&
            !['tba', 'tbd', 'field'].includes(roomA) &&
            !reportedConflictKeys.has(`room::${pairKey}`)
          ) {
            reportedConflictKeys.add(`room::${pairKey}`);
            violations.push({
              type: 'Room Conflict',
              faculty: `${infoA.faculty} / ${infoB.faculty}`,
              section: `${infoA.section} vs ${infoB.section}`,
              course: `${infoA.course} vs ${infoB.course}`,
              day: dayName,
              reason: `Room ${infoA.room} on ${dayName}: ${infoA.course} (${infoA.section}, ${infoA.faculty}, ${infoA.time}) overlaps with ${infoB.course} (${infoB.section}, ${infoB.faculty}, ${infoB.time}).`,
            });
          }

          // Faculty Schedule Conflict
          if (
            a.facultyId &&
            b.facultyId &&
            a.facultyId === b.facultyId &&
            !reportedConflictKeys.has(`faculty::${pairKey}`)
          ) {
            reportedConflictKeys.add(`faculty::${pairKey}`);
            violations.push({
              type: 'Schedule Conflict',
              faculty: infoA.faculty,
              section: `${infoA.section} vs ${infoB.section}`,
              course: `${infoA.course} vs ${infoB.course}`,
              day: dayName,
              reason: `Faculty ${infoA.faculty} on ${dayName} has overlapping schedules: ${infoA.course} (${infoA.section}, ${infoA.time}) and ${infoB.course} (${infoB.section}, ${infoB.time}).`,
            });
          }

          // Section Schedule Conflict
          if (
            infoA.section !== 'No Section' &&
            infoA.section.toUpperCase() === infoB.section.toUpperCase() &&
            !reportedConflictKeys.has(`section::${pairKey}`)
          ) {
            reportedConflictKeys.add(`section::${pairKey}`);
            violations.push({
              type: 'Schedule Conflict',
              faculty: `${infoA.faculty} / ${infoB.faculty}`,
              section: infoA.section,
              course: `${infoA.course} vs ${infoB.course}`,
              day: dayName,
              reason: `Section ${infoA.section} on ${dayName} has overlapping schedules: ${infoA.course} (${infoA.faculty}, ${infoA.time}) and ${infoB.course} (${infoB.faculty}, ${infoB.time}).`,
            });
          }
        }
      }

      // Check night class coverage
      const nightCourses = await this.courseRepo.find({
        where: { requiresNightSection: true, isActive: true },
      });
      const scopedNightCourses = this.filterCoursesByScope(currentUser, nightCourses).filter(c =>
        semester ? c.semester === semester : true
      );

      const nightAssignments = await this.assignmentRepo.find({
        relations: ['course'],
      });
      const scopedNightAssignments = this.filterAssignmentsByScope(currentUser, nightAssignments).filter(a => {
        if (a.status !== 'Approved' && a.status !== 'Active') return false;
        if (semester && a.semester !== semester) return false;
        if (academicYear && a.academicYear !== academicYear) return false;
        return true;
      });

      const coveredNightCourses = new Set(
        scopedNightAssignments
          .filter(a => a.course?.requiresNightSection)
          .map(a => a.courseId)
      );

      const uncoveredNightCourses = scopedNightCourses.filter(
        c => !coveredNightCourses.has(c.id)
      );

      res.json({
        violations,
        nightClassCoverage: {
          total: scopedNightCourses.length,
          covered: coveredNightCourses.size,
          percentage:
            scopedNightCourses.length > 0
              ? Math.round((coveredNightCourses.size / scopedNightCourses.length) * 100)
              : 100,
          uncovered: uncoveredNightCourses,
        },
      });
    } catch (error) {
      console.error('Compliance report error:', error);
      res.status(500).json({ error: 'Failed to generate compliance report' });
    }
  };

  getITEESSummary = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const faculty = await this.facultyRepo.find({
        relations: ['iteesHistory'],
      });
      
      const summary = this.filterFacultyByScope(currentUser, faculty).map(f => ({
        facultyId: f.id,
        name: f.fullName,
        latestRating: f.latestITEESRating,
        consecutiveLowRatings: f.consecutiveLowRatings,
        restrictedFromExtraLoad: f.consecutiveLowRatings >= 2,
      }));
      
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate ITEES summary' });
    }
  };

  getNightClassesReport = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const nightCourses = await this.courseRepo.find({
        where: { requiresNightSection: true },
        relations: ['assignments', 'assignments.faculty'],
      });
      
      const report = this.filterCoursesByScope(currentUser, nightCourses).map(course => ({
        courseCode: course.code,
        courseName: course.name,
        program: course.program,
        assigned: course.assignments.length > 0,
        faculty: course.assignments.map(a => a.faculty?.fullName || 'Unassigned').join(', '),
      }));
      
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate night classes report' });
    }
  };

  getDepartmentSummary = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const department = req.params.department;
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, department)) {
        return res.status(404).json({ error: 'Department not found' });
      }
      
      const faculty = await this.facultyRepo.find({
        where: { department },
        relations: ['assignments'],
      });
      
      const courses = await this.courseRepo.find({
        where: { department },
      });
      
      const assignments = await this.assignmentRepo.find({
        relations: ['faculty', 'course'],
        where: { faculty: { department } },
      });
      
      res.json({
        department,
        facultyCount: faculty.length,
        courseCount: courses.length,
        assignmentCount: assignments.length,
        averageLoad: faculty.reduce((sum, f) => sum + f.currentRegularLoad + f.currentExtraLoad, 0) / faculty.length,
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate department summary' });
    }
  };

  exportMonitoringSheet = async (req: Request, res: Response) => {
    try {
      // Generate monitoring sheet export
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=monitoring-sheet.xlsx');
      
      // Implementation for Excel export would go here
      res.json({ message: 'Export feature coming soon' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to export monitoring sheet' });
    }
  };
}