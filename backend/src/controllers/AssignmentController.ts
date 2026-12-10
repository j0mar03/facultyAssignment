import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Assignment } from '../entities/Assignment';
import { Faculty } from '../entities/Faculty';
import { Course } from '../entities/Course';
import { Section } from '../entities/Section';
import { Room } from '../entities/Room';
import { ConstraintService } from '../services/ConstraintService';
import { AuthRequest } from '../middleware/auth';
import { canAccessDepartment, canAccessProgram, isScopedChair } from '../utils/accessScope';
import { findCoursesWithYearFallback } from '../utils/courseCatalog';
import {
  DCPET_DEPARTMENT,
  DCPET_PROGRAM,
  DCPET_SECOND_SEMESTER_SUBJECTS,
} from '../config/requiredSubjects';
import {
  CURRICULUM_BY_PROGRAM,
  parseSectionProgramAndYear,
} from '../config/curriculumRegistry';

export class AssignmentController {
  private assignmentRepo = AppDataSource.getRepository(Assignment);
  private facultyRepo = AppDataSource.getRepository(Faculty);
  private courseRepo = AppDataSource.getRepository(Course);
  private sectionRepo = AppDataSource.getRepository(Section);
  private roomRepo = AppDataSource.getRepository(Room);

  private findOrCreateSectionForAssignment = async (params: {
    sectionCode: string;
    course: Course;
    facultyId?: string;
    isApproved?: boolean;
    semester: string;
    academicYear: string;
    room?: string;
    timeSlot?: { dayOfWeek: number; startTime: string; endTime: string };
  }): Promise<Section> => {
    const { sectionCode, course, facultyId, isApproved = false, semester, academicYear, room, timeSlot } = params;
    const effectiveFacultyId = isApproved ? facultyId : undefined;
    const existing = await this.sectionRepo.findOne({
      where: {
        sectionCode,
        courseId: course.id,
        semester,
        academicYear,
      },
    });

    if (existing) {
      let changed = false;
      if (!existing.facultyId && effectiveFacultyId) {
        existing.facultyId = effectiveFacultyId;
        existing.status = 'Assigned';
        changed = true;
      }
      if (room && !existing.room) {
        existing.room = room;
        changed = true;
      }
      if (timeSlot) {
        const slots = Array.isArray(existing.timeSlots) ? existing.timeSlots : [];
        const alreadyPresent = slots.some(
          (s) =>
            s.dayOfWeek === timeSlot.dayOfWeek &&
            s.startTime === timeSlot.startTime &&
            s.endTime === timeSlot.endTime
        );
        if (!alreadyPresent) {
          existing.timeSlots = [...slots, timeSlot];
          changed = true;
        }
      }
      return changed ? this.sectionRepo.save(existing) : existing;
    }

    const lecHours = Number(course.lectureHours || 0);
    const labHours = Number(course.laboratoryHours || 0);
    const classType =
      lecHours > 0 && labHours > 0
        ? 'Combined'
        : labHours > 0
        ? 'Laboratory'
        : lecHours > 0
        ? 'Lecture'
        : 'Regular';

    const startHour = timeSlot?.startTime ? parseInt(timeSlot.startTime.split(':')[0], 10) : 0;
    const created = this.sectionRepo.create({
      sectionCode,
      courseId: course.id,
      facultyId: effectiveFacultyId,
      status: effectiveFacultyId ? 'Assigned' : 'Planning',
      classType,
      semester,
      academicYear,
      maxStudents: course.maxStudents || 30,
      enrolledStudents: 0,
      room: room || course.room || undefined,
      timeSlots: timeSlot ? [timeSlot] : [],
      isNightSection: startHour >= 18,
    });

    return this.sectionRepo.save(created);
  };

  private syncSectionFromAssignments = async (sectionId?: string | null): Promise<void> => {
    if (!sectionId) return;
    const section = await this.sectionRepo.findOne({ where: { id: sectionId } });
    if (!section) return;

    const linkedAssignments = await this.assignmentRepo.find({
      where: { sectionId },
      order: { createdAt: 'ASC' },
    });

    if (linkedAssignments.length === 0) {
      if ((section.enrolledStudents || 0) === 0) {
        await this.sectionRepo.delete(section.id);
      } else {
        await this.sectionRepo.update(section.id, {
          timeSlots: [],
          facultyId: null as any,
          room: 'TBA',
          status: 'Planning',
        });
      }
      return;
    }

    const uniqueSlots: Array<{ dayOfWeek: number; startTime: string; endTime: string }> = [];
    for (const a of linkedAssignments) {
      if (!a.timeSlot) continue;
      const exists = uniqueSlots.some(
        (s) =>
          s.dayOfWeek === a.timeSlot.dayOfWeek &&
          s.startTime === a.timeSlot.startTime &&
          s.endTime === a.timeSlot.endTime
      );
      if (!exists) {
        uniqueSlots.push(a.timeSlot);
      }
    }

    const assignedFacultyId =
      linkedAssignments.find(
        (a) => a.facultyId && (a.status === 'Approved' || a.status === 'Active')
      )?.facultyId || null;
    const assignedRoom = linkedAssignments.find((a) => a.room)?.room;

    await this.sectionRepo.update(section.id, {
      timeSlots: uniqueSlots,
      facultyId: assignedFacultyId as any,
      status: assignedFacultyId ? 'Assigned' : 'Planning',
      ...(assignedRoom ? { room: assignedRoom } : {}),
      isNightSection: uniqueSlots.some(
        (s) => parseInt((s.startTime || '0').split(':')[0], 10) >= 18
      ),
    });
  };

  private checkRoomConflict = async (params: {
    room?: string | null;
    semester?: string;
    academicYear?: string;
    timeSlot?: { dayOfWeek: number; startTime: string; endTime: string };
    excludeAssignmentId?: string;
    excludeSectionId?: string;
  }): Promise<string | null> => {
    const targetRoom = (params.room || '').trim();
    if (
      !targetRoom ||
      ['TBA', 'TBD', 'FIELD'].includes(targetRoom.toUpperCase()) ||
      !params.timeSlot ||
      !params.semester ||
      !params.academicYear
    ) {
      return null;
    }

    const roomEntity = await this.roomRepo.findOne({ where: { code: targetRoom } });
    if (!roomEntity) {
      return `Room "${targetRoom}" is not registered in Room Management (/rooms). Please select a valid room or TBA.`;
    }
    if (!roomEntity.isActive) {
      return `Room ${targetRoom} is currently inactive.`;
    }

    const slotsOverlap = (
      a: { dayOfWeek: number; startTime: string; endTime: string },
      b: { dayOfWeek: number; startTime: string; endTime: string }
    ) => a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && a.endTime > b.startTime;

    const termAssignments = await this.assignmentRepo.find({
      where: { semester: params.semester, academicYear: params.academicYear },
      relations: ['course', 'sectionEntity'],
    });

    const assignmentConflict = termAssignments.find(
      (a) =>
        a.id !== params.excludeAssignmentId &&
        a.status !== 'Completed' &&
        (a.room || '').trim().toLowerCase() === targetRoom.toLowerCase() &&
        a.timeSlot &&
        slotsOverlap(a.timeSlot, params.timeSlot!)
    );

    if (assignmentConflict) {
      const sec = assignmentConflict.section || assignmentConflict.sectionEntity?.sectionCode || '';
      return `Room conflict: ${targetRoom} is already used by ${assignmentConflict.course?.code || 'another class'}${sec ? ` (${sec})` : ''} at this time.`;
    }

    const assignedSectionIds = new Set(termAssignments.map((a) => a.sectionId).filter(Boolean));
    const assignedSectionKeys = new Set(
      termAssignments.map((a) => `${a.courseId}::${(a.section || '').trim().toUpperCase()}`)
    );

    const termSections = await this.sectionRepo.find({
      where: { semester: params.semester, academicYear: params.academicYear, isActive: true },
      relations: ['course'],
    });

    const sectionConflict = termSections.find(
      (s) =>
        s.id !== params.excludeSectionId &&
        !assignedSectionIds.has(s.id) &&
        !assignedSectionKeys.has(`${s.courseId}::${(s.sectionCode || '').trim().toUpperCase()}`) &&
        s.status !== 'Completed' &&
        s.status !== 'Cancelled' &&
        (s.room || '').trim().toLowerCase() === targetRoom.toLowerCase() &&
        Array.isArray(s.timeSlots) &&
        s.timeSlots.some((slot) => slotsOverlap(slot, params.timeSlot!))
    );

    if (sectionConflict) {
      return `Room conflict: ${targetRoom} is already used by section ${sectionConflict.sectionCode} (${sectionConflict.course?.code || 'scheduled class'}) at this time.`;
    }

    return null;
  };

  getAll = async (req: Request, res: Response) => {
    try {
      const { semester, academicYear, facultyId, includeCrossDepartment, includeAllRooms } = req.query;
      const currentUser = (req as AuthRequest).user;
      const where: any = {};
      
      if (semester) where.semester = semester;
      if (academicYear) where.academicYear = academicYear;
      if (facultyId) where.facultyId = String(facultyId);
      
      const assignments = await this.assignmentRepo.find({
        where,
        relations: ['faculty', 'course', 'sectionEntity'],
        order: {
          createdAt: 'DESC'
        }
      });

      // When querying a specific faculty member's cross-department load summary or all room bookings, return all matching assignments
      if ((facultyId && includeCrossDepartment === 'true') || includeAllRooms === 'true') {
        return res.json(assignments);
      }

      const visibleAssignments = isScopedChair(currentUser)
        ? assignments.filter(assignment =>
            canAccessDepartment(currentUser, assignment.course?.department) ||
            canAccessProgram(currentUser, assignment.course?.program) ||
            canAccessDepartment(currentUser, assignment.faculty?.department)
          )
        : assignments;
      res.json(visibleAssignments);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch assignments' });
    }
  };

  getById = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const assignment = await this.assignmentRepo.findOne({
        where: { id: req.params.id },
        relations: ['faculty', 'course', 'sectionEntity'],
      });
      if (!assignment) {
        return res.status(404).json({ error: 'Assignment not found' });
      }
      if (
        isScopedChair(currentUser) &&
        !canAccessDepartment(currentUser, assignment.course?.department) &&
        !canAccessProgram(currentUser, assignment.course?.program) &&
        !canAccessDepartment(currentUser, assignment.faculty?.department)
      ) {
        return res.status(404).json({ error: 'Assignment not found' });
      }
      res.json(assignment);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch assignment' });
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const assignmentData = req.body;
      const facultyId = assignmentData.facultyId ? String(assignmentData.facultyId) : null;
      assignmentData.facultyId = facultyId;

      const [faculty, course] = await Promise.all([
        facultyId ? this.facultyRepo.findOne({ where: { id: facultyId } }) : Promise.resolve(null),
        this.courseRepo.findOne({ where: { id: assignmentData.courseId } }),
      ]);

      if (!course) {
        return res.status(400).json({ error: 'Course not found' });
      }
      if (facultyId && !faculty) {
        return res.status(400).json({ error: 'Faculty not found' });
      }

      if (
        isScopedChair(currentUser) &&
        !canAccessDepartment(currentUser, course.department) &&
        !canAccessProgram(currentUser, course.program) &&
        (!faculty || !canAccessDepartment(currentUser, faculty.department))
      ) {
        return res.status(403).json({ error: 'You do not have access to this assignment scope' });
      }

      const roomError = await this.checkRoomConflict({
        room: assignmentData.room,
        semester: assignmentData.semester,
        academicYear: assignmentData.academicYear,
        timeSlot: assignmentData.timeSlot,
      });
      if (roomError) {
        return res.status(400).json({ error: roomError });
      }
      
      // Find or auto-create a matching section for this assignment
      if (assignmentData.section) {
        const isApproved =
          assignmentData.status === 'Approved' || assignmentData.status === 'Active';
        const linkedSection = await this.findOrCreateSectionForAssignment({
          sectionCode: assignmentData.section,
          course,
          facultyId: faculty?.id || undefined,
          isApproved,
          semester: assignmentData.semester,
          academicYear: assignmentData.academicYear,
          room: assignmentData.room,
          timeSlot: assignmentData.timeSlot,
        });
        assignmentData.sectionId = linkedSection.id;

        if (faculty && isApproved) {
          // Update faculty load only once approved/active
          const contactHours = parseInt(String(assignmentData.contactHours || 0));
          const isExtraLoad = assignmentData.type === 'Extra';
          if (isExtraLoad) {
            faculty.currentExtraLoad = parseInt(String(faculty.currentExtraLoad)) + contactHours;
          } else {
            faculty.currentRegularLoad = parseInt(String(faculty.currentRegularLoad)) + contactHours;
          }
          await this.facultyRepo.save(faculty);
        }
      }
      
      const assignment = this.assignmentRepo.create(assignmentData);
      const saved = await this.assignmentRepo.save(assignment);
      
      // Ensure saved is a single entity, not an array
      const savedEntity = Array.isArray(saved) ? saved[0] : saved;
      
      // Return with relations
      const completeAssignment = await this.assignmentRepo.findOne({
        where: { id: savedEntity.id },
        relations: ['faculty', 'course', 'sectionEntity']
      });
      
      res.status(201).json(completeAssignment);
    } catch (error) {
      console.error('Assignment creation error:', error);
      res.status(400).json({ error: 'Failed to create assignment' });
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const assignment = await this.assignmentRepo.findOne({
        where: { id: req.params.id },
        relations: ['faculty', 'course'],
      });
      if (!assignment) {
        return res.status(404).json({ error: 'Assignment not found' });
      }
      if (
        isScopedChair(currentUser) &&
        !canAccessDepartment(currentUser, assignment.course?.department) &&
        !canAccessProgram(currentUser, assignment.course?.program) &&
        !canAccessDepartment(currentUser, assignment.faculty?.department)
      ) {
        return res.status(403).json({ error: 'You do not have access to this assignment scope' });
      }

      const allowedFields = [
        'facultyId',
        'courseId',
        'type',
        'status',
        'timeSlot',
        'semester',
        'academicYear',
        'section',
        'sectionId',
        'room',
        'creditHours',
        'contactHours',
        'lectureHours',
        'laboratoryHours',
        'notes',
        'isSubstitution',
        'originalFacultyId',
      ] as const;

      const updatePayload: Record<string, any> = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updatePayload[field] = req.body[field];
        }
      }

      if (updatePayload.facultyId === '') {
        updatePayload.facultyId = null;
      }

      if (!updatePayload.timeSlot && req.body.dayOfWeek !== undefined && req.body.startTime && req.body.endTime) {
        updatePayload.timeSlot = {
          dayOfWeek: Number(req.body.dayOfWeek),
          startTime: req.body.startTime,
          endTime: req.body.endTime,
        };
      }

      if (updatePayload.section) {
        const targetCourse =
          updatePayload.courseId && updatePayload.courseId !== assignment.courseId
            ? await this.courseRepo.findOne({ where: { id: updatePayload.courseId } })
            : assignment.course;

        if (targetCourse) {
          const effectiveStatus = updatePayload.status || assignment.status;
          const linkedSection = await this.findOrCreateSectionForAssignment({
            sectionCode: updatePayload.section,
            course: targetCourse,
            facultyId: updatePayload.facultyId || assignment.facultyId || undefined,
            isApproved: effectiveStatus === 'Approved' || effectiveStatus === 'Active',
            semester: updatePayload.semester || assignment.semester,
            academicYear: updatePayload.academicYear || assignment.academicYear,
            room: updatePayload.room ?? assignment.room,
            timeSlot: updatePayload.timeSlot || assignment.timeSlot,
          });
          updatePayload.sectionId = linkedSection.id;
        }
      }

      await this.assignmentRepo.update(req.params.id, updatePayload);
      if (assignment.sectionId && assignment.sectionId !== updatePayload.sectionId) {
        await this.syncSectionFromAssignments(assignment.sectionId);
      }
      if (updatePayload.sectionId || assignment.sectionId) {
        await this.syncSectionFromAssignments(updatePayload.sectionId || assignment.sectionId);
      }
      const updated = await this.assignmentRepo.findOne({
        where: { id: req.params.id },
        relations: ['faculty', 'course', 'sectionEntity'],
      });
      res.json(updated);
    } catch (error) {
      console.error('Assignment update error:', error);
      res.status(400).json({ error: 'Failed to update assignment' });
    }
  };

  delete = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const assignment = await this.assignmentRepo.findOne({
        where: { id: req.params.id },
        relations: ['faculty', 'course'],
      });
      if (!assignment) {
        return res.status(404).json({ error: 'Assignment not found' });
      }
      if (
        isScopedChair(currentUser) &&
        !canAccessDepartment(currentUser, assignment.course?.department) &&
        !canAccessProgram(currentUser, assignment.course?.program) &&
        !canAccessDepartment(currentUser, assignment.faculty?.department)
      ) {
        return res.status(403).json({ error: 'You do not have access to this assignment scope' });
      }

      const linkedSectionId = assignment.sectionId;
      await this.assignmentRepo.delete(req.params.id);
      if (linkedSectionId) {
        await this.syncSectionFromAssignments(linkedSectionId);
      }
      res.status(204).send();
    } catch (error) {
      res.status(400).json({ error: 'Failed to delete assignment' });
    }
  };

  approve = async (req: Request, res: Response) => {
    try {
      const assignment = await this.assignmentRepo.findOne({
        where: { id: req.params.id },
        relations: ['course', 'sectionEntity'],
      });
      if (!assignment) {
        return res.status(404).json({ error: 'Assignment not found' });
      }

      const wasAlreadyApproved =
        assignment.status === 'Approved' || assignment.status === 'Active';

      if (!wasAlreadyApproved) {
        const termApproved = await this.assignmentRepo.find({
          where: [
            { semester: assignment.semester, academicYear: assignment.academicYear, status: 'Approved' },
            { semester: assignment.semester, academicYear: assignment.academicYear, status: 'Active' },
          ],
          relations: ['course', 'sectionEntity'],
        });
        const otherApproved = termApproved.filter((a) => a.id !== assignment.id);

        const slotsOverlap = (
          a: { dayOfWeek: number; startTime: string; endTime: string },
          b: { dayOfWeek: number; startTime: string; endTime: string }
        ) => a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && a.endTime > b.startTime;

        // 1. Validate time slot & faculty load/conflicts if faculty is assigned
        if (assignment.facultyId) {
          const faculty = await this.facultyRepo.findOne({
            where: { id: assignment.facultyId },
            relations: ['iteesHistory'],
          });
          if (!faculty) {
            return res.status(400).json({ error: 'Assigned faculty not found.' });
          }

          const facultyApproved = otherApproved.filter((a) => a.facultyId === assignment.facultyId);
          const validation = ConstraintService.canAssignLoad(
            faculty,
            assignment.course,
            assignment.type,
            assignment.timeSlot,
            facultyApproved
          );

          if (!validation.valid) {
            return res.status(400).json({
              error: validation.reason || 'Assignment failed load/schedule validation.',
            });
          }
        } else if (assignment.timeSlot) {
          // Servicing subject without faculty: validate time slot vs subject required hours
          const [sh, sm] = assignment.timeSlot.startTime.split(':').map(Number);
          const [eh, em] = assignment.timeSlot.endTime.split(':').map(Number);
          const slotHours = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
          if (slotHours <= 0) {
            return res.status(400).json({ error: 'End time must be after start time.' });
          }
          const requiredHours =
            Number(assignment.course?.contactHours || 0) ||
            Number(assignment.course?.lectureHours || 0) + Number(assignment.course?.laboratoryHours || 0);
          if (requiredHours > 0 && slotHours > requiredHours) {
            return res.status(400).json({
              error: `Assigned time (${slotHours}h) exceeds ${assignment.course?.code} required hours (${requiredHours}h).`,
            });
          }
        }

        // 2. Check section schedule conflict among approved assignments
        const targetSectionCode = (assignment.section || assignment.sectionEntity?.sectionCode || '').trim().toLowerCase();
        if (targetSectionCode && assignment.timeSlot) {
          const sectionConflict = otherApproved.find((a) => {
            const otherCode = (a.section || a.sectionEntity?.sectionCode || '').trim().toLowerCase();
            return otherCode === targetSectionCode && a.timeSlot && slotsOverlap(a.timeSlot, assignment.timeSlot);
          });
          if (sectionConflict) {
            return res.status(400).json({
              error: `Section conflict: ${assignment.section || assignment.sectionEntity?.sectionCode} already has ${sectionConflict.course?.code || 'a subject'} at this time.`,
            });
          }
        }

        // 3. Validate room status & check room conflicts
        const roomError = await this.checkRoomConflict({
          room: assignment.room,
          semester: assignment.semester,
          academicYear: assignment.academicYear,
          timeSlot: assignment.timeSlot,
          excludeAssignmentId: assignment.id,
          excludeSectionId: assignment.sectionId || undefined,
        });
        if (roomError) {
          return res.status(400).json({ error: roomError });
        }
      }

      assignment.status = 'Approved';
      assignment.approvedBy = req.body.approvedBy;
      assignment.approvedAt = new Date();
      
      const saved = await this.assignmentRepo.save(assignment);

      if (assignment.sectionId) {
        await this.syncSectionFromAssignments(assignment.sectionId);
      }

      if (!wasAlreadyApproved && assignment.facultyId) {
        const faculty = await this.facultyRepo.findOne({ where: { id: assignment.facultyId } });
        if (faculty) {
          const contactHours = parseInt(String(assignment.contactHours || 0));
          if (assignment.type === 'Extra') {
            faculty.currentExtraLoad = parseInt(String(faculty.currentExtraLoad || 0)) + contactHours;
          } else {
            faculty.currentRegularLoad = parseInt(String(faculty.currentRegularLoad || 0)) + contactHours;
          }
          await this.facultyRepo.save(faculty);
        }
      }

      res.json(saved);
    } catch (error) {
      res.status(400).json({ error: 'Failed to approve assignment' });
    }
  };

  getByFaculty = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const assignments = await this.assignmentRepo.find({
        where: { facultyId: req.params.facultyId },
        relations: ['course'],
      });
      const visibleAssignments = isScopedChair(currentUser)
        ? assignments.filter(assignment =>
            canAccessDepartment(currentUser, assignment.course?.department) ||
            canAccessProgram(currentUser, assignment.course?.program)
          )
        : assignments;
      res.json(visibleAssignments);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch faculty assignments' });
    }
  };

  getByCourse = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const assignments = await this.assignmentRepo.find({
        where: { courseId: req.params.courseId },
        relations: ['faculty'],
      });
      const visibleAssignments = isScopedChair(currentUser)
        ? assignments.filter(assignment => canAccessDepartment(currentUser, assignment.faculty?.department))
        : assignments;
      res.json(visibleAssignments);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch course assignments' });
    }
  };

  validateAssignment = async (req: Request, res: Response) => {
    try {
      const { facultyId, courseId, type, timeSlot, room, semester, academicYear } = req.body;
      console.log('Validating assignment:', { facultyId, courseId, type, timeSlot, room, semester, academicYear });
      
      const faculty = facultyId
        ? await this.facultyRepo.findOne({
            where: { id: facultyId },
            relations: ['iteesHistory'],
          })
        : null;
      
      const course = await this.courseRepo.findOne({
        where: { id: courseId },
      });
      
      if (!course) {
        return res.status(400).json({ 
          valid: false, 
          errors: ['Course not found'] 
        });
      }

      if (facultyId && !faculty) {
        return res.status(400).json({ 
          valid: false, 
          errors: ['Faculty or course not found'] 
        });
      }

      const errors: string[] = [];

      // Check room conflict if room, semester, and academicYear are provided
      const roomError = await this.checkRoomConflict({
        room,
        semester,
        academicYear,
        timeSlot,
      });
      if (roomError) {
        errors.push(roomError);
      }

      // Servicing subject (no faculty required): only validate time slot duration vs course hours
      if (!faculty) {
        const [sh, sm] = String(timeSlot?.startTime || '00:00').split(':').map(Number);
        const [eh, em] = String(timeSlot?.endTime || '00:00').split(':').map(Number);
        const slotHours = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
        if (slotHours <= 0) {
          errors.push('End time must be after start time.');
        }
        const requiredHours =
          Number(course.contactHours) ||
          Number(course.lectureHours || 0) + Number(course.laboratoryHours || 0);
        if (requiredHours > 0 && slotHours > requiredHours) {
          errors.push(`Assigned time (${slotHours}h) exceeds ${course.code} required hours (${requiredHours}h).`);
        }
        return res.json({ valid: errors.length === 0, errors });
      }
      
      const existingAssignments = await this.assignmentRepo.find({
        where: { facultyId },
      });
      
      const validation = ConstraintService.canAssignLoad(
        faculty,
        course,
        type,
        timeSlot,
        existingAssignments
      );

      if (!validation.valid && validation.reason) {
        errors.push(validation.reason);
      }
      
      return res.json({
        valid: errors.length === 0,
        errors,
      });
    } catch (error) {
      console.error('Assignment validation error:', error);
      res.status(500).json({ 
        valid: false, 
        errors: ['Failed to validate assignment due to server error'] 
      });
    }
  };

  generateProposed = async (req: Request, res: Response) => {
    try {
      const semester = String(req.body.semester || 'Second');
      const academicYear = String(req.body.academicYear || '2026-2027');
      const requestedProgram = req.body.program ? String(req.body.program) : undefined;

      const yearMatch = academicYear.match(/^(\d{4})-(\d{4})$/);
      const previousAcademicYear = yearMatch
        ? `${Number(yearMatch[1]) - 1}-${Number(yearMatch[2]) - 1}`
        : null;

      const [existingTargetAssignments, previousAssignments, allSections] = await Promise.all([
        this.assignmentRepo.find({
          where: { semester, academicYear },
          relations: ['course', 'sectionEntity'],
        }),
        previousAcademicYear
          ? this.assignmentRepo.find({
              where: { semester, academicYear: previousAcademicYear },
              relations: ['course', 'sectionEntity'],
            })
          : Promise.resolve([]),
        this.sectionRepo.find({
          relations: ['course'],
        }),
      ]);

      const addHours = (startTime: string, hours: number): string => {
        const [sh, sm] = startTime.split(':').map(Number);
        const total = Math.min(21 * 60, sh * 60 + sm + Math.round(hours * 60));
        return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
      };

      let createdCount = 0;
      let skippedCount = 0;

      const isDcpetRequested =
        !requestedProgram ||
        requestedProgram.toLowerCase().includes('computer engineering');

      // 1. Apply DCPET Second Semester template when DCPET (or All Programs) is selected
      if (isDcpetRequested && semester === 'Second') {
        for (const template of DCPET_SECOND_SEMESTER_SUBJECTS) {
          let course =
            (await this.courseRepo.findOne({ where: { code: template.code, academicYear, isActive: true } })) ||
            (await this.courseRepo.findOne({ where: { code: template.code, isActive: true }, order: { academicYear: 'DESC' } }));

          if (!course) {
            course = await this.courseRepo.save(
              this.courseRepo.create({
                code: template.code,
                name: template.name,
                credits: template.credits,
                contactHours: template.contactHours,
                lectureHours: template.lectureHours,
                laboratoryHours: template.laboratoryHours,
                program: DCPET_PROGRAM,
                department: DCPET_DEPARTMENT,
                semester,
                academicYear,
                requiresNightSection: false,
                maxStudents: 30,
                enrolledStudents: 0,
                isActive: true,
              })
            );
          }

          for (let secIdx = 0; secIdx < template.sections.length; secIdx++) {
            const sectionCode = template.sections[secIdx];
            const alreadyExists = existingTargetAssignments.some(
              (a) =>
                (a.courseId === course!.id || a.course?.code === template.code) &&
                (a.section === sectionCode || a.sectionEntity?.sectionCode === sectionCode)
            );

            if (alreadyExists) {
              skippedCount++;
              continue;
            }

            const exactPrev = previousAssignments.filter(
              (a) =>
                a.course?.code === template.code &&
                (a.section === sectionCode || a.sectionEntity?.sectionCode === sectionCode) &&
                a.timeSlot
            );

            const fallbackPrev =
              exactPrev.length > 0
                ? exactPrev
                : previousAssignments
                    .filter((a) => a.course?.code === template.code && a.timeSlot)
                    .slice(0, 1);

            if (fallbackPrev.length > 0) {
              for (const prev of fallbackPrev) {
                const linkedSection = await this.findOrCreateSectionForAssignment({
                  sectionCode,
                  course,
                  facultyId: exactPrev.length > 0 ? prev.facultyId || undefined : undefined,
                  semester,
                  academicYear,
                  room: prev.room || undefined,
                  timeSlot: prev.timeSlot,
                });

                const created = this.assignmentRepo.create({
                  facultyId: exactPrev.length > 0 ? prev.facultyId || null : null,
                  courseId: course.id,
                  type: prev.type || 'Regular',
                  status: 'Proposed',
                  timeSlot: prev.timeSlot,
                  semester,
                  academicYear,
                  section: sectionCode,
                  sectionId: linkedSection.id,
                  room: prev.room || undefined,
                  creditHours: Number(course.credits || template.credits),
                  contactHours: Number(prev.contactHours || course.contactHours || template.contactHours),
                  lectureHours: Number(prev.lectureHours ?? course.lectureHours ?? template.lectureHours),
                  laboratoryHours: Number(prev.laboratoryHours ?? course.laboratoryHours ?? template.laboratoryHours),
                  notes: previousAcademicYear
                    ? `Proposed from ${semester} Semester ${previousAcademicYear} schedule`
                    : 'Proposed required subject assignment',
                });
                const saved = await this.assignmentRepo.save(created);
                existingTargetAssignments.push({ ...saved, course, section: sectionCode } as any);
                createdCount++;
              }
            } else {
              const splitHours = template.defaultSplitHours || [template.contactHours];
              for (let slotIdx = 0; slotIdx < splitHours.length; slotIdx++) {
                const hours = splitHours[slotIdx];
                const dayOfWeek = ((secIdx + slotIdx * 2) % 5) + 1;
                const timeSlot = {
                  dayOfWeek,
                  startTime: '09:00',
                  endTime: addHours('09:00', hours),
                };

                const linkedSection = await this.findOrCreateSectionForAssignment({
                  sectionCode,
                  course,
                  semester,
                  academicYear,
                  timeSlot,
                });

                const created = this.assignmentRepo.create({
                  facultyId: null,
                  courseId: course.id,
                  type: 'Regular',
                  status: 'Proposed',
                  timeSlot,
                  semester,
                  academicYear,
                  section: sectionCode,
                  sectionId: linkedSection.id,
                  creditHours: Number(course.credits || template.credits),
                  contactHours: hours,
                  lectureHours: splitHours.length === 1 ? template.lectureHours : 0,
                  laboratoryHours: splitHours.length === 1 ? template.laboratoryHours : hours,
                  notes: 'Proposed required subject assignment (assign faculty)',
                });
                const saved = await this.assignmentRepo.save(created);
                existingTargetAssignments.push({ ...saved, course, section: sectionCode } as any);
                createdCount++;
              }
            }
          }
        }
      }

      // 2. Also generate for any non-DCPET program (e.g., DECET) or other semester from catalog + previous year
      if (!isDcpetRequested || semester !== 'Second') {
        const catalogCourses = await findCoursesWithYearFallback(this.courseRepo, {
          academicYear,
          program: requestedProgram,
        });

        const programCourses = catalogCourses.filter((c) => {
          if (requestedProgram && c.program !== requestedProgram) return false;
          // If no program filter, scope to current user's accessible courses
          const currentUser = (req as AuthRequest).user;
          if (
            isScopedChair(currentUser) &&
            !canAccessDepartment(currentUser, c.department) &&
            !canAccessProgram(currentUser, c.program)
          ) {
            return false;
          }
          return true;
        });

        for (const course of programCourses) {
          // Find known sections for this course or program from previous assignments & existing sections
          const courseSectionsFromPrev = previousAssignments
            .filter((a) => a.course?.code === course.code)
            .map((a) => a.section || a.sectionEntity?.sectionCode)
            .filter(Boolean) as string[];

          const courseSectionsFromTable = allSections
            .filter((s) => s.course?.code === course.code || s.courseId === course.id)
            .map((s) => s.sectionCode);

          const programSectionsFromTable = allSections
            .filter((s) => s.course?.program === course.program)
            .map((s) => s.sectionCode);

          const sectionList = Array.from(
            new Set(
              courseSectionsFromPrev.length > 0
                ? courseSectionsFromPrev
                : courseSectionsFromTable.length > 0
                ? courseSectionsFromTable
                : programSectionsFromTable.length > 0
                ? programSectionsFromTable
                : [
                    course.program.toLowerCase().includes('electronics')
                      ? 'DECET 1-1'
                      : 'Section 1',
                  ]
            )
          ).sort();

          for (let secIdx = 0; secIdx < sectionList.length; secIdx++) {
            const sectionCode = sectionList[secIdx];
            const alreadyExists = existingTargetAssignments.some(
              (a) =>
                (a.courseId === course.id || a.course?.code === course.code) &&
                (a.section === sectionCode || a.sectionEntity?.sectionCode === sectionCode)
            );

            if (alreadyExists) {
              skippedCount++;
              continue;
            }

            const exactPrev = previousAssignments.filter(
              (a) =>
                a.course?.code === course.code &&
                (a.section === sectionCode || a.sectionEntity?.sectionCode === sectionCode) &&
                a.timeSlot
            );

            const fallbackPrev =
              exactPrev.length > 0
                ? exactPrev
                : previousAssignments
                    .filter((a) => a.course?.code === course.code && a.timeSlot)
                    .slice(0, 1);

            if (fallbackPrev.length > 0) {
              for (const prev of fallbackPrev) {
                const linkedSection = await this.findOrCreateSectionForAssignment({
                  sectionCode,
                  course,
                  facultyId: exactPrev.length > 0 ? prev.facultyId || undefined : undefined,
                  semester,
                  academicYear,
                  room: prev.room || undefined,
                  timeSlot: prev.timeSlot,
                });

                const created = this.assignmentRepo.create({
                  facultyId: exactPrev.length > 0 ? prev.facultyId || null : null,
                  courseId: course.id,
                  type: prev.type || 'Regular',
                  status: 'Proposed',
                  timeSlot: prev.timeSlot,
                  semester,
                  academicYear,
                  section: sectionCode,
                  sectionId: linkedSection.id,
                  room: prev.room || undefined,
                  creditHours: Number(course.credits || 0),
                  contactHours: Number(prev.contactHours || course.contactHours || 3),
                  lectureHours: Number(prev.lectureHours ?? course.lectureHours ?? 0),
                  laboratoryHours: Number(prev.laboratoryHours ?? course.laboratoryHours ?? 0),
                  notes: previousAcademicYear
                    ? `Proposed from ${semester} Semester ${previousAcademicYear} schedule`
                    : 'Proposed subject assignment',
                });
                const saved = await this.assignmentRepo.save(created);
                existingTargetAssignments.push({ ...saved, course, section: sectionCode } as any);
                createdCount++;
              }
            } else {
              const requiredHours =
                Number(course.contactHours) ||
                Number(course.lectureHours || 0) + Number(course.laboratoryHours || 0) ||
                3;
              const dayOfWeek = (secIdx % 5) + 1;
              const timeSlot = {
                dayOfWeek,
                startTime: '09:00',
                endTime: addHours('09:00', requiredHours),
              };

              const linkedSection = await this.findOrCreateSectionForAssignment({
                sectionCode,
                course,
                semester,
                academicYear,
                timeSlot,
              });

              const created = this.assignmentRepo.create({
                facultyId: null,
                courseId: course.id,
                type: 'Regular',
                status: 'Proposed',
                timeSlot,
                semester,
                academicYear,
                section: sectionCode,
                sectionId: linkedSection.id,
                creditHours: Number(course.credits || 0),
                contactHours: requiredHours,
                lectureHours: Number(course.lectureHours || 0),
                laboratoryHours: Number(course.laboratoryHours || 0),
                notes: 'Proposed subject assignment (assign faculty)',
              });
              const saved = await this.assignmentRepo.save(created);
              existingTargetAssignments.push({ ...saved, course, section: sectionCode } as any);
              createdCount++;
            }
          }
        }
      }

      res.status(201).json({
        createdCount,
        skippedCount,
        previousAcademicYear,
      });
    } catch (error) {
      console.error('Generate proposed assignments error:', error);
      res.status(500).json({ error: 'Failed to generate proposed assignments' });
    }
  };

  /**
   * Compare each active section against its program/year curriculum for the requested term
   * and return missing or partially scheduled subjects.
   */
  getMissingCurriculumSubjects = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const semester = req.query.semester ? String(req.query.semester).trim() : '';
      const academicYear = req.query.academicYear ? String(req.query.academicYear).trim() : '';

      if (!semester || !academicYear) {
        return res.status(400).json({ error: 'semester and academicYear are required' });
      }

      const [termSections, termAssignments, catalogCourses] = await Promise.all([
        this.sectionRepo.find({
          where: { isActive: true, semester, academicYear },
          relations: ['course'],
        }),
        this.assignmentRepo.find({
          where: { semester, academicYear },
          relations: ['course', 'sectionEntity'],
        }),
        findCoursesWithYearFallback(this.courseRepo, { semester, academicYear }),
      ]);

      // Build course lookup maps (prefer exact program+code, fall back to code)
      const courseByProgramAndCode = new Map<string, Course>();
      const courseByCode = new Map<string, Course>();
      for (const course of catalogCourses) {
        const codeKey = course.code.trim().toUpperCase();
        const progKey = (course.program || '').trim().toLowerCase();
        if (!courseByProgramAndCode.has(`${progKey}::${codeKey}`)) {
          courseByProgramAndCode.set(`${progKey}::${codeKey}`, course);
        }
        if (!courseByCode.has(codeKey)) {
          courseByCode.set(codeKey, course);
        }
      }

      // Collect unique section codes visible to the user
      const sectionMetaMap = new Map<string, { sectionCode: string; department?: string; program?: string }>();
      for (const s of termSections) {
        const code = (s.sectionCode || '').trim();
        if (!code || s.status === 'Cancelled' || s.status === 'Completed') continue;
        if (
          isScopedChair(currentUser) &&
          !canAccessDepartment(currentUser, s.course?.department) &&
          !canAccessProgram(currentUser, s.course?.program) &&
          !canAccessProgram(currentUser, code)
        ) {
          continue;
        }
        const key = code.toUpperCase();
        if (!sectionMetaMap.has(key)) {
          sectionMetaMap.set(key, {
            sectionCode: code,
            department: s.course?.department,
            program: s.course?.program,
          });
        }
      }

      for (const a of termAssignments) {
        const code = (a.section || a.sectionEntity?.sectionCode || '').trim();
        if (!code || a.status === 'Completed') continue;
        if (
          isScopedChair(currentUser) &&
          !canAccessDepartment(currentUser, a.course?.department) &&
          !canAccessProgram(currentUser, a.course?.program) &&
          !canAccessProgram(currentUser, code)
        ) {
          continue;
        }
        const key = code.toUpperCase();
        if (!sectionMetaMap.has(key)) {
          sectionMetaMap.set(key, {
            sectionCode: code,
            department: a.course?.department,
            program: a.course?.program,
          });
        }
      }

      // Sum assigned hours per (sectionCodeUpper :: courseCodeUpper)
      const assignedHoursMap = new Map<string, number>();
      const getSlotHours = (a: Assignment) => {
        if (a.timeSlot?.startTime && a.timeSlot?.endTime) {
          const [sh, sm] = String(a.timeSlot.startTime).split(':').map(Number);
          const [eh, em] = String(a.timeSlot.endTime).split(':').map(Number);
          const mins = eh * 60 + em - (sh * 60 + sm);
          if (mins > 0) return mins / 60;
        }
        return Number(a.contactHours || 0);
      };

      for (const a of termAssignments) {
        if (a.status === 'Completed') continue;
        const sec = (a.section || a.sectionEntity?.sectionCode || '').trim().toUpperCase();
        const courseCode = (a.course?.code || '').trim().toUpperCase();
        if (!sec || !courseCode) continue;
        const key = `${sec}::${courseCode}`;
        assignedHoursMap.set(key, (assignedHoursMap.get(key) || 0) + getSlotHours(a));
      }

      const sections: Array<{
        sectionCode: string;
        program: string;
        programKey: string;
        yearLevel: number;
        totalExpected: number;
        missingCount: number;
        missingSubjects: Array<{
          code: string;
          name: string;
          credits: number;
          lectureHours: number;
          laboratoryHours: number;
          requiredHours: number;
          assignedHours: number;
          remainingHours: number;
          status: 'Missing' | 'Partial';
          courseId: string | null;
        }>;
      }> = [];

      let totalSectionsChecked = 0;

      for (const [sectionKey, meta] of Array.from(sectionMetaMap.entries()).sort((a, b) =>
        a[0].localeCompare(b[0])
      )) {
        const { programKey, yearLevel } = parseSectionProgramAndYear(meta.sectionCode);
        if (!programKey || !yearLevel) continue;

        const curriculum = CURRICULUM_BY_PROGRAM[programKey];
        if (!curriculum) continue;

        const expectedSubjects = curriculum.courses.filter(
          (c) => c.yearLevel === yearLevel && c.semester === semester
        );
        if (expectedSubjects.length === 0) continue;

        totalSectionsChecked++;
        const missingSubjects: typeof sections[number]['missingSubjects'] = [];

        for (const item of expectedSubjects) {
          const codeKey = item.code.trim().toUpperCase();
          const assignedHours = assignedHoursMap.get(`${sectionKey}::${codeKey}`) || 0;
          const requiredHours = item.contactHours;

          if (assignedHours + 0.01 < requiredHours) {
            const matchedCourse =
              courseByProgramAndCode.get(`${curriculum.program.toLowerCase()}::${codeKey}`) ||
              courseByCode.get(codeKey) ||
              null;
            missingSubjects.push({
              code: item.code,
              name: item.name,
              credits: item.credits,
              lectureHours: item.lectureHours,
              laboratoryHours: item.laboratoryHours,
              requiredHours,
              assignedHours,
              remainingHours: Number((requiredHours - assignedHours).toFixed(1)),
              status: assignedHours > 0 ? 'Partial' : 'Missing',
              courseId: matchedCourse?.id || null,
            });
          }
        }

        if (missingSubjects.length > 0) {
          sections.push({
            sectionCode: meta.sectionCode,
            program: curriculum.program,
            programKey,
            yearLevel,
            totalExpected: expectedSubjects.length,
            missingCount: missingSubjects.length,
            missingSubjects,
          });
        }
      }

      res.json({
        semester,
        academicYear,
        totalSectionsChecked,
        sectionsWithMissing: sections.length,
        sections,
      });
    } catch (error) {
      console.error('Get missing curriculum subjects error:', error);
      res.status(500).json({ error: 'Failed to check missing curriculum subjects' });
    }
  };
}