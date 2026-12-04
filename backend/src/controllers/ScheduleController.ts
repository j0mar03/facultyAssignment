import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Faculty } from '../entities/Faculty';
import { Course } from '../entities/Course';
import { Assignment } from '../entities/Assignment';
import { Section } from '../entities/Section';
import { SchedulingService } from '../services/SchedulingService';
import { findCoursesWithYearFallback } from '../utils/courseCatalog';
import { AuthRequest } from '../middleware/auth';
import { canAccessDepartment, canAccessProgram, isScopedChair } from '../utils/accessScope';

export class ScheduleController {
  private facultyRepo = AppDataSource.getRepository(Faculty);
  private courseRepo = AppDataSource.getRepository(Course);
  private assignmentRepo = AppDataSource.getRepository(Assignment);
  private sectionRepo = AppDataSource.getRepository(Section);

  getCalendar = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { semester, academicYear } = req.query;

      const query = this.assignmentRepo
        .createQueryBuilder('assignment')
        .leftJoinAndSelect('assignment.faculty', 'faculty')
        .leftJoinAndSelect('assignment.course', 'course')
        .leftJoinAndSelect('assignment.sectionEntity', 'sectionEntity')
        .where('assignment.status IN (:...statuses)', { statuses: ['Approved', 'Active'] })
        .andWhere('assignment.facultyId IS NOT NULL');

      if (semester) {
        query.andWhere('assignment.semester = :semester', { semester });
      }

      if (academicYear) {
        query.andWhere('assignment.academicYear = :academicYear', { academicYear });
      }

      const rawAssignments = await query.getMany();
      const assignments = isScopedChair(currentUser)
        ? rawAssignments.filter(
            (a) =>
              canAccessDepartment(currentUser, a.course?.department) ||
              canAccessProgram(currentUser, a.course?.program) ||
              canAccessProgram(currentUser, a.section || a.sectionEntity?.sectionCode) ||
              canAccessDepartment(currentUser, a.faculty?.department)
          )
        : rawAssignments;
      const events: any[] = [];

      assignments.forEach((assignment) => {
        if (!assignment.timeSlot || !assignment.faculty || !assignment.course) return;

        const sectionCode = assignment.section || assignment.sectionEntity?.sectionCode || '';
        const room = assignment.room || assignment.sectionEntity?.room || 'TBA';
        const facultyName = `${assignment.faculty.firstName} ${assignment.faculty.lastName}`;
        const loadType = assignment.isSubstitution ? 'Temporary' : assignment.type;

        events.push({
          id: assignment.id,
          facultyId: assignment.facultyId,
          facultyName,
          courseId: assignment.courseId,
          courseCode: assignment.course.code,
          courseName: assignment.course.name,
          type: loadType,
          room,
          section: sectionCode,
          sectionId: assignment.sectionId,
          semester: assignment.semester,
          academicYear: assignment.academicYear,
          status: assignment.status,
          dayOfWeek: assignment.timeSlot.dayOfWeek,
          startTime: assignment.timeSlot.startTime,
          endTime: assignment.timeSlot.endTime,
          start: this.getEventDateTime(assignment.timeSlot.dayOfWeek, assignment.timeSlot.startTime),
          end: this.getEventDateTime(assignment.timeSlot.dayOfWeek, assignment.timeSlot.endTime),
          title: `${assignment.course.code} (${sectionCode || 'No Section'}) - ${facultyName}`,
          backgroundColor: this.getEventColor(loadType),
          extendedProps: {
            sectionCode,
            isNightSection: Number(String(assignment.timeSlot.startTime).split(':')[0]) >= 18,
            enrolledStudents: assignment.sectionEntity?.enrolledStudents ?? 0,
            maxStudents: assignment.sectionEntity?.maxStudents ?? 0,
            classType: assignment.sectionEntity?.classType,
          },
        });
      });

      res.json(events);
    } catch (error) {
      console.error('Calendar error:', error);
      res.status(500).json({ error: 'Failed to fetch calendar data' });
    }
  };

  private getEventColor(type: string): string {
    const colors = {
      Regular: '#1976d2',
      Extra: '#ff9800',
      Temporary: '#9c27b0',
      OJT: '#4caf50',
      Seminar: '#00897b',
    };
    return colors[type as keyof typeof colors] || '#757575';
  }

  generateSchedule = async (req: Request, res: Response) => {
    try {
      const { semester, academicYear } = req.body;
      
      const faculty = await this.facultyRepo.find({
        where: { isActive: true },
        relations: ['iteesHistory'],
      });
      
      const courses = await findCoursesWithYearFallback(this.courseRepo, {
        semester,
        academicYear,
      });
      
      const existingAssignments = await this.assignmentRepo.find({
        where: { semester, academicYear },
      });
      
      const result = await SchedulingService.generateOptimalSchedule(
        faculty,
        courses,
        existingAssignments,
        semester,
        academicYear
      );
      
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate schedule' });
    }
  };

  checkConflicts = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { semester, academicYear } = req.query;
      const conflicts: any[] = [];

      const assignmentQuery = this.assignmentRepo
        .createQueryBuilder('assignment')
        .leftJoinAndSelect('assignment.faculty', 'faculty')
        .leftJoinAndSelect('assignment.course', 'course')
        .leftJoinAndSelect('assignment.sectionEntity', 'sectionEntity')
        .where('assignment.status IN (:...statuses)', { statuses: ['Approved', 'Active'] })
        .andWhere('assignment.facultyId IS NOT NULL');

      if (semester) {
        assignmentQuery.andWhere('assignment.semester = :semester', { semester });
      }

      if (academicYear) {
        assignmentQuery.andWhere('assignment.academicYear = :academicYear', { academicYear });
      }

      const rawAssignments = await assignmentQuery.getMany();
      const assignments = isScopedChair(currentUser)
        ? rawAssignments.filter(
            (a) =>
              canAccessDepartment(currentUser, a.course?.department) ||
              canAccessProgram(currentUser, a.course?.program) ||
              canAccessProgram(currentUser, a.section || a.sectionEntity?.sectionCode) ||
              canAccessDepartment(currentUser, a.faculty?.department)
          )
        : rawAssignments;

      const normalizeRoom = (r?: string | null) => String(r || '').trim().toUpperCase();

      for (let i = 0; i < assignments.length; i++) {
        for (let j = i + 1; j < assignments.length; j++) {
          const a1 = assignments[i];
          const a2 = assignments[j];

          if (a1.id === a2.id) continue;
          if (a1.semester !== a2.semester || a1.academicYear !== a2.academicYear) continue;
          if (!a1.timeSlot || !a2.timeSlot) continue;
          if (a1.timeSlot.dayOfWeek !== a2.timeSlot.dayOfWeek) continue;

          const start1 = this.timeToMinutes(a1.timeSlot.startTime);
          const end1 = this.timeToMinutes(a1.timeSlot.endTime);
          const start2 = this.timeToMinutes(a2.timeSlot.startTime);
          const end2 = this.timeToMinutes(a2.timeSlot.endTime);

          if (!(start1 < end2 && start2 < end1)) continue;

          const section1 = a1.section || a1.sectionEntity?.sectionCode || '';
          const section2 = a2.section || a2.sectionEntity?.sectionCode || '';
          const room1 = a1.room || a1.sectionEntity?.room || '';
          const room2 = a2.room || a2.sectionEntity?.room || '';
          const faculty1 = a1.faculty ? `${a1.faculty.firstName} ${a1.faculty.lastName}` : 'Unknown';
          const faculty2 = a2.faculty ? `${a2.faculty.firstName} ${a2.faculty.lastName}` : 'Unknown';

          // Faculty conflict: same faculty, overlapping day/time
          if (a1.facultyId && a1.facultyId === a2.facultyId) {
            conflicts.push({
              assignment1Id: a1.id,
              assignment2Id: a2.id,
              faculty: faculty1,
              course1: a1.course?.code || 'Unknown',
              course2: a2.course?.code || 'Unknown',
              section1,
              section2,
              day: a1.timeSlot.dayOfWeek,
              time1: `${a1.timeSlot.startTime}-${a1.timeSlot.endTime}`,
              time2: `${a2.timeSlot.startTime}-${a2.timeSlot.endTime}`,
              type: 'faculty',
              semester: a1.semester,
              academicYear: a1.academicYear,
            });
          }

          // Room conflict: same non-TBA room, overlapping day/time
          const normRoom1 = normalizeRoom(room1);
          const normRoom2 = normalizeRoom(room2);
          if (normRoom1 && normRoom1 !== 'TBA' && normRoom1 === normRoom2) {
            conflicts.push({
              assignment1Id: a1.id,
              assignment2Id: a2.id,
              faculty: `Room ${room1} (${faculty1} / ${faculty2})`,
              course1: a1.course?.code || 'Unknown',
              course2: a2.course?.code || 'Unknown',
              section1,
              section2,
              room: room1,
              day: a1.timeSlot.dayOfWeek,
              time1: `${a1.timeSlot.startTime}-${a1.timeSlot.endTime}`,
              time2: `${a2.timeSlot.startTime}-${a2.timeSlot.endTime}`,
              type: 'room',
              semester: a1.semester,
              academicYear: a1.academicYear,
            });
          }
        }
      }

      res.json({ conflicts });
    } catch (error) {
      console.error('Conflict check error:', error);
      res.status(500).json({ error: 'Failed to check conflicts' });
    }
  };

  optimizeSchedule = async (req: Request, res: Response) => {
    try {
      // Implementation for schedule optimization
      res.json({ message: 'Schedule optimization feature coming soon' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to optimize schedule' });
    }
  };

  getFacultyCalendar = async (req: Request, res: Response) => {
    try {
      const assignments = await this.assignmentRepo.find({
        where: { facultyId: req.params.facultyId },
        relations: ['course'],
      });
      
      const events = assignments.map(assignment => ({
        id: assignment.id,
        facultyId: assignment.facultyId,
        facultyName: assignment.faculty?.fullName,
        courseId: assignment.courseId,
        courseCode: assignment.course.code,
        type: assignment.type,
        room: assignment.room,
        start: this.getEventDateTime(assignment.timeSlot.dayOfWeek, assignment.timeSlot.startTime),
        end: this.getEventDateTime(assignment.timeSlot.dayOfWeek, assignment.timeSlot.endTime),
      }));
      
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch faculty calendar' });
    }
  };

  getRoomCalendar = async (req: Request, res: Response) => {
    try {
      const assignments = await this.assignmentRepo.find({
        where: { room: req.params.room },
        relations: ['faculty', 'course'],
      });
      
      const events = assignments.map(assignment => ({
        id: assignment.id,
        facultyName: assignment.faculty?.fullName || 'Unassigned',
        courseCode: assignment.course.code,
        type: assignment.type,
        start: this.getEventDateTime(assignment.timeSlot.dayOfWeek, assignment.timeSlot.startTime),
        end: this.getEventDateTime(assignment.timeSlot.dayOfWeek, assignment.timeSlot.endTime),
      }));
      
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch room calendar' });
    }
  };

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private getEventDateTime(dayOfWeek: number, time: string): string {
    // Use a fixed reference week (current week starting from Monday)
    // This ensures dates don't shift when viewing the calendar
    const today = new Date();
    const currentDay = today.getDay();
    
    // Calculate Monday of current week (day 1 = Monday)
    // JavaScript: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    // Our system: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay; // If Sunday, go back 6 days; otherwise go to Monday
    const mondayOfWeek = new Date(today);
    mondayOfWeek.setDate(today.getDate() + mondayOffset);
    mondayOfWeek.setHours(0, 0, 0, 0);
    
    // Calculate target day from Monday (0 = Sunday, 1 = Monday, etc.)
    // Adjust for JavaScript's day numbering (0 = Sunday)
    const jsDayOfWeek = dayOfWeek === 0 ? 0 : dayOfWeek; // Sunday stays 0
    const daysFromMonday = jsDayOfWeek === 0 ? 6 : jsDayOfWeek - 1; // Sunday is 6 days from Monday
    
    const targetDate = new Date(mondayOfWeek);
    targetDate.setDate(mondayOfWeek.getDate() + daysFromMonday);
    
    const [hours, minutes] = time.split(':').map(Number);
    targetDate.setHours(hours, minutes, 0, 0);
    
    return targetDate.toISOString();
  }

  private getSectionType(section: Section): string {
    // Determine if this section represents Regular or Extra load
    // This is a simplified logic - in a real system, you might need to
    // check the faculty's current load against their limits
    if (section.faculty) {
      const faculty = section.faculty;
      const currentRegularLoad = parseInt(String(faculty.currentRegularLoad || 0));
      
      // Faculty type load limits
      const loadLimits = {
        Regular: { regular: 21, extra: 9 },
        PartTime: { regular: 12, extra: 0 },
        Temporary: { regular: 21, extra: 9 },
        Designee: { regular: 18, extra: 6 },
        AdminFaculty: { regular: 0, extra: 15 }, // All load is extra (part-time hours)
        FullTimePartTime: { regular: 24, extra: 0 },
      };
      
      const limits = loadLimits[faculty.type as keyof typeof loadLimits] || { regular: 21, extra: 9 };
      
      // If faculty has already reached their regular load limit, 
      // additional sections would be considered Extra load
      if (currentRegularLoad >= limits.regular) {
        return 'Extra';
      }
    }
    
    // For now, all sections are treated as Regular load
    // In the future, you could implement logic to determine if a section
    // should be considered Extra load based on various factors
    return 'Regular';
  }
}