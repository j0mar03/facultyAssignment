import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Section } from '../entities/Section';
import { Course } from '../entities/Course';
import { Faculty } from '../entities/Faculty';
import { Assignment } from '../entities/Assignment';
import { Room } from '../entities/Room';
import { ConstraintService } from '../services/ConstraintService';
import { AuthRequest } from '../middleware/auth';
import { canAccessDepartment, canAccessProgram, isScopedChair } from '../utils/accessScope';

export class SectionController {
  private sectionRepo = AppDataSource.getRepository(Section);
  private courseRepo = AppDataSource.getRepository(Course);
  private facultyRepo = AppDataSource.getRepository(Faculty);
  private assignmentRepo = AppDataSource.getRepository(Assignment);
  private roomRepo = AppDataSource.getRepository(Room);

  // Get all sections with filters
  getAllSections = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { 
        semester, 
        academicYear, 
        courseId, 
        facultyId, 
        status, 
        unassigned,
        hasConflicts,
        sectionCode,
        includeAllRooms
      } = req.query;

      let query = this.sectionRepo.createQueryBuilder('section')
        .leftJoinAndSelect('section.course', 'course')
        .leftJoinAndSelect('section.faculty', 'faculty')
        .leftJoinAndSelect('section.assignments', 'assignments')
        .leftJoinAndSelect('assignments.faculty', 'assignmentFaculty')
        .where('section.isActive = :isActive', { isActive: true });

      if (semester) {
        query = query.andWhere('section.semester = :semester', { semester });
      }

      if (academicYear) {
        query = query.andWhere('section.academicYear = :academicYear', { academicYear });
      }

      if (courseId) {
        query = query.andWhere('section.courseId = :courseId', { courseId });
      }

      if (facultyId) {
        query = query.andWhere('section.facultyId = :facultyId', { facultyId });
      }

      if (status) {
        query = query.andWhere('section.status = :status', { status });
      }

      if (unassigned === 'true') {
        query = query.andWhere('section.facultyId IS NULL');
      }

      if (sectionCode) {
        query = query.andWhere('section.sectionCode = :sectionCode', { sectionCode });
      }

      const sections = await query.getMany();

      // Add conflict detection if requested
      let sectionsWithConflicts = sections;
      if (hasConflicts === 'true') {
        sectionsWithConflicts = await this.detectConflicts(sections);
      }

      const visibleSections =
        isScopedChair(currentUser) && includeAllRooms !== 'true'
          ? sectionsWithConflicts.filter(section =>
              canAccessDepartment(currentUser, section.course?.department) ||
              canAccessProgram(currentUser, section.course?.program) ||
              canAccessProgram(currentUser, section.sectionCode)
            )
          : sectionsWithConflicts;

      const syncedSections = visibleSections
        .filter(
          (section) =>
            (section.assignments && section.assignments.length > 0) ||
            (Array.isArray(section.timeSlots) && section.timeSlots.length > 0) ||
            (section.enrolledStudents || 0) > 0
        )
        .map((section) => {
        if (!section.assignments || section.assignments.length === 0) {
          return section;
        }
        const uniqueSlots: Array<{ dayOfWeek: number; startTime: string; endTime: string }> = [];
        for (const a of section.assignments) {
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
        const approvedWithFaculty = section.assignments.find(
          (a) => a.faculty && (a.status === 'Approved' || a.status === 'Active')
        );
        const assignmentRoom = section.assignments.find((a) => a.room)?.room;
        return {
          ...section,
          timeSlots: uniqueSlots.length > 0 ? uniqueSlots : section.timeSlots,
          room: assignmentRoom || section.room,
          faculty: approvedWithFaculty ? approvedWithFaculty.faculty : undefined,
          facultyId: approvedWithFaculty ? approvedWithFaculty.facultyId : undefined,
          status: approvedWithFaculty ? 'Assigned' : 'Planning',
        };
      });

      res.json(syncedSections);
    } catch (error) {
      console.error('Get sections error:', error);
      res.status(500).json({ error: 'Failed to fetch sections' });
    }
  };

  // Get section by ID
  getSectionById = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { id } = req.params;
      
      const section = await this.sectionRepo.findOne({
        where: { id },
        relations: ['course', 'faculty']
      });

      if (!section) {
        return res.status(404).json({ error: 'Section not found' });
      }
      if (
        isScopedChair(currentUser) &&
        !canAccessDepartment(currentUser, section.course.department) &&
        !canAccessProgram(currentUser, section.course.program)
      ) {
        return res.status(404).json({ error: 'Section not found' });
      }

      res.json(section);
    } catch (error) {
      console.error('Get section error:', error);
      res.status(500).json({ error: 'Failed to fetch section' });
    }
  };

  // Create new section
  createSection = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const {
        sectionCode,
        courseId,
        facultyId,
        status,
        classType,
        semester,
        academicYear,
        maxStudents,
        enrolledStudents,
        room,
        timeSlots,
        isNightSection,
        notes
      } = req.body;

      // Validate course exists
      const course = await this.courseRepo.findOne({ where: { id: courseId } });
      if (!course) {
        return res.status(400).json({ error: 'Course not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, course.department) && !canAccessProgram(currentUser, course.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }

      // Convert empty string to null/undefined for optional fields
      const normalizedFacultyId = facultyId === '' ? null : facultyId;

      // Validate faculty exists if provided
      if (normalizedFacultyId) {
        const faculty = await this.facultyRepo.findOne({ where: { id: normalizedFacultyId } });
        if (!faculty) {
          return res.status(400).json({ error: 'Faculty not found' });
        }
      }

      // Check for scheduling conflicts if timeSlots and faculty are provided
      if (normalizedFacultyId && timeSlots && timeSlots.length > 0) {
        const conflicts = await this.checkScheduleConflicts(normalizedFacultyId, timeSlots, semester, academicYear);
        if (conflicts.length > 0) {
          return res.status(400).json({ 
            error: 'Schedule conflicts detected',
            conflicts: conflicts 
          });
        }
      }

      // Check student schedule conflicts within the same section code
      if (timeSlots && timeSlots.length > 0) {
        const sectionCodeConflicts = await this.checkSectionCodeConflicts(
          sectionCode,
          timeSlots,
          semester,
          academicYear
        );
        if (sectionCodeConflicts.length > 0) {
          const details = sectionCodeConflicts
            .map(c => `Day ${c.dayOfWeek} ${c.conflictingTime} with ${c.conflictingCourse || 'Unknown course'}`)
            .join('; ');
          return res.status(400).json({
            error: 'Section schedule conflicts detected',
            message: `Section ${sectionCode} has overlapping schedules: ${details}. Please adjust time slots.`,
            conflicts: sectionCodeConflicts
          });
        }
      }

      const section = this.sectionRepo.create({
        sectionCode,
        courseId,
        facultyId: normalizedFacultyId,
        status: status || 'Planning',
        classType: classType || 'Regular',
        semester,
        academicYear,
        maxStudents: maxStudents || 30,
        enrolledStudents: enrolledStudents || 0,
        room,
        timeSlots,
        isNightSection: isNightSection || false,
        notes
      });

      const savedSection = await this.sectionRepo.save(section);
      
      // Fetch the complete section with relations
      const completeSection = await this.sectionRepo.findOne({
        where: { id: savedSection.id },
        relations: ['course', 'faculty']
      });

      res.status(201).json(completeSection);
    } catch (error) {
      console.error('Create section error:', error);
      res.status(500).json({ error: 'Failed to create section' });
    }
  };

  // Update section
  updateSection = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { id } = req.params;
      const updateData = req.body;

      console.log('Update section request:', { id, updateData });

      const section = await this.sectionRepo.findOne({ where: { id } });
      if (!section) {
        console.log('Section not found:', id);
        return res.status(404).json({ error: 'Section not found' });
      }

      console.log('Found section:', section);

      // Get course info for load calculation
      const course = await this.courseRepo.findOne({ where: { id: section.courseId } });
      if (!course) {
        return res.status(400).json({ error: 'Course not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, course.department) && !canAccessProgram(currentUser, course.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }

      // Convert empty string to null/undefined for optional fields
      if (updateData.facultyId === '') {
        updateData.facultyId = null;
      }

      const oldFacultyId = section.facultyId;
      const newFacultyId = updateData.facultyId || null;
      const isFacultyChanging = oldFacultyId !== newFacultyId;
      const updatedTimeSlots = updateData.timeSlots || section.timeSlots;
      const updatedRoom = updateData.room || section.room;

      // Handle faculty load updates if faculty is being changed
      if (isFacultyChanging) {
        // If unassigning from old faculty, subtract load
        if (oldFacultyId) {
          const oldFaculty = await this.facultyRepo.findOne({ where: { id: oldFacultyId } });
          if (oldFaculty) {
            const contactHours = parseInt(String(course.contactHours || 0));
            
            // Find and remove the assignment
            const oldAssignment = await this.assignmentRepo.findOne({
              where: {
                facultyId: oldFacultyId,
                sectionId: id
              }
            });

            if (oldAssignment) {
              // Subtract load based on assignment type
              if (oldAssignment.type === 'Extra') {
                oldFaculty.currentExtraLoad = Math.max(0, parseInt(String(oldFaculty.currentExtraLoad)) - contactHours);
              } else {
                oldFaculty.currentRegularLoad = Math.max(0, parseInt(String(oldFaculty.currentRegularLoad)) - contactHours);
              }
              await this.facultyRepo.save(oldFaculty);
              
              // Delete or deactivate the assignment
              await this.assignmentRepo.remove(oldAssignment);
            }
          }
        }

        // If assigning to new faculty, add load
        if (newFacultyId) {
          const newFaculty = await this.facultyRepo.findOne({ where: { id: newFacultyId } });
          if (!newFaculty) {
            console.log('Faculty not found:', newFacultyId);
            return res.status(400).json({ error: 'Faculty not found' });
          }

          // Check for conflicts if timeSlots are being updated
          if (updatedTimeSlots && updatedTimeSlots.length > 0) {
            console.log('Checking schedule conflicts for timeSlots:', updatedTimeSlots);
            const conflicts = await this.checkScheduleConflicts(
              newFacultyId, 
              updatedTimeSlots, 
              section.semester, 
              section.academicYear,
              id // Exclude current section from conflict check
            );
          if (conflicts.length > 0) {
            const conflictDetails = conflicts
              .map(c => `${c.conflictingSection || 'Unknown section'} (${c.conflictingCourse || 'Unknown course'}) day ${c.dayOfWeek} ${c.conflictingTime} vs requested ${c.requestedTime || 'n/a'}`)
              .join('; ');
            console.log('Schedule conflicts found:', conflicts);
            return res.status(400).json({ 
              error: 'Schedule conflicts detected',
              message: `Schedule conflicts detected for faculty ${newFaculty.fullName || newFaculty.id}: ${conflictDetails}. Please resolve overlaps.`,
              conflicts: conflicts 
            });
          }
          }

          // Check room conflicts for new faculty/timeSlots
          if (updatedRoom && updatedTimeSlots && updatedTimeSlots.length > 0) {
            const roomConflicts = await this.checkRoomConflicts(
              updatedRoom,
              updatedTimeSlots,
              section.semester,
              section.academicYear,
              id
            );
            if (roomConflicts.length > 0) {
              const conflictDetails = roomConflicts
                .map(c => `${c.conflictingSection || 'Unknown section'} (${c.conflictingCourse || 'Unknown course'}) day ${c.dayOfWeek} ${c.conflictingTime} @ ${c.room}`)
                .join('; ');
              return res.status(400).json({
                error: 'Room conflicts detected',
                message: `Room conflicts detected for room ${updatedRoom}: ${conflictDetails}. Please pick a different room or time.`,
                conflicts: roomConflicts
              });
            }
          }

          // Update faculty load
          const contactHours = parseInt(String(course.contactHours || 0));
          const courseCredits = parseInt(String(course.credits || 0));
          
          // Determine load type based on faculty type and time slot
          let loadType: 'Regular' | 'Extra' = 'Regular';
          
          if (newFaculty.type === 'AdminFaculty') {
            // Admin Faculty: All load is extra (part-time hours)
            loadType = 'Extra';
          } else if (newFaculty.type === 'Designee' && updatedTimeSlots && updatedTimeSlots.length > 0) {
            // For designees, use time-based load categorization
            const timeSlotLoadType = ConstraintService.getDesigneeLoadType(updatedTimeSlots[0]);
            loadType = timeSlotLoadType as 'Regular' | 'Extra';
          } else {
            // For non-designees, use simplified logic
            const isExtraLoad = newFaculty.currentRegularLoad >= 21;
            loadType = isExtraLoad ? 'Extra' : 'Regular';
          }
          
          if (loadType === 'Extra') {
            newFaculty.currentExtraLoad = parseInt(String(newFaculty.currentExtraLoad)) + contactHours;
          } else {
            newFaculty.currentRegularLoad = parseInt(String(newFaculty.currentRegularLoad)) + contactHours;
          }
          
          await this.facultyRepo.save(newFaculty);

          // Create or update Assignment record
          let assignment = await this.assignmentRepo.findOne({
            where: {
              facultyId: newFacultyId,
              courseId: section.courseId,
              semester: section.semester,
              academicYear: section.academicYear,
              sectionId: id
            }
          });

          const finalTimeSlots = updatedTimeSlots || [];
          if (!assignment) {
            // Create new assignment
            assignment = this.assignmentRepo.create({
              facultyId: newFacultyId,
              courseId: section.courseId,
              sectionId: id,
              type: loadType,
              status: 'Active',
              timeSlot: finalTimeSlots.length > 0 ? {
                dayOfWeek: finalTimeSlots[0].dayOfWeek,
                startTime: finalTimeSlots[0].startTime,
                endTime: finalTimeSlots[0].endTime
              } : {
                dayOfWeek: 1,
                startTime: '08:00',
                endTime: '11:00'
              },
              semester: section.semester,
              academicYear: section.academicYear,
              section: section.sectionCode,
              room: updatedRoom || '',
              creditHours: courseCredits,
              contactHours: contactHours,
              lectureHours: parseInt(String(course.lectureHours || 0)),
              laboratoryHours: parseInt(String(course.laboratoryHours || 0)),
              approvedBy: 'System',
              approvedAt: new Date(),
              notes: `Auto-created from section assignment`
            });
          } else {
            // Update existing assignment
            assignment.type = loadType;
            assignment.status = 'Active';
            assignment.room = updatedRoom || '';
            assignment.sectionId = id;
            if (finalTimeSlots.length > 0) {
              assignment.timeSlot = {
                dayOfWeek: finalTimeSlots[0].dayOfWeek,
                startTime: finalTimeSlots[0].startTime,
                endTime: finalTimeSlots[0].endTime
              };
            }
          }

          await this.assignmentRepo.save(assignment);
        }
      } else if (newFacultyId) {
        // Faculty not changing, but validate if provided
        const faculty = await this.facultyRepo.findOne({ where: { id: newFacultyId } });
        if (!faculty) {
          console.log('Faculty not found:', newFacultyId);
          return res.status(400).json({ error: 'Faculty not found' });
        }

        // Check for conflicts if timeSlots are being updated
        if (updatedTimeSlots && updatedTimeSlots.length > 0) {
          console.log('Checking schedule conflicts for timeSlots:', updatedTimeSlots);
          const conflicts = await this.checkScheduleConflicts(
            newFacultyId, 
            updatedTimeSlots, 
            section.semester, 
            section.academicYear,
            id // Exclude current section from conflict check
          );
          if (conflicts.length > 0) {
            const conflictDetails = conflicts
              .map(c => `${c.conflictingSection || 'Unknown section'} (${c.conflictingCourse || 'Unknown course'}) day ${c.dayOfWeek} ${c.conflictingTime} vs requested ${c.requestedTime || 'n/a'}`)
              .join('; ');
            console.log('Schedule conflicts found:', conflicts);
            return res.status(400).json({ 
              error: 'Schedule conflicts detected',
              message: `Schedule conflicts detected for faculty ${faculty.fullName || faculty.id}: ${conflictDetails}. Please resolve overlaps.`,
              conflicts: conflicts 
            });
          }
        }

        // Check room conflicts
        if (updatedRoom && updatedTimeSlots && updatedTimeSlots.length > 0) {
          const roomConflicts = await this.checkRoomConflicts(
            updatedRoom,
            updatedTimeSlots,
            section.semester,
            section.academicYear,
            id
          );
          if (roomConflicts.length > 0) {
            const conflictDetails = roomConflicts
              .map(c => `${c.conflictingSection || 'Unknown section'} (${c.conflictingCourse || 'Unknown course'}) day ${c.dayOfWeek} ${c.conflictingTime} @ ${c.room}`)
              .join('; ');
            return res.status(400).json({
              error: 'Room conflicts detected',
              message: `Room conflicts detected for room ${updatedRoom}: ${conflictDetails}. Please pick a different room or time.`,
              conflicts: roomConflicts
            });
          }
        }
      }

      // Update section status if faculty is being assigned
      if (newFacultyId && !oldFacultyId) {
        updateData.status = 'Assigned';
      } else if (!newFacultyId && oldFacultyId) {
        updateData.status = 'Planning';
      }

      // Check student schedule conflicts within the same section code if time slots changed/provided
      if (updatedTimeSlots) {
        const sectionCodeConflicts = await this.checkSectionCodeConflicts(
          updateData.sectionCode || section.sectionCode,
          updatedTimeSlots,
          section.semester,
          section.academicYear,
          id
        );
        if (sectionCodeConflicts.length > 0) {
          const details = sectionCodeConflicts
            .map(c => `Day ${c.dayOfWeek} ${c.conflictingTime} with ${c.conflictingCourse || 'Unknown course'}`)
            .join('; ');
          return res.status(400).json({
            error: 'Section schedule conflicts detected',
            message: `Section ${section.sectionCode} has overlapping schedules: ${details}. Please adjust time slots.`,
            conflicts: sectionCodeConflicts
          });
        }
      }

      console.log('Updating section with data:', updateData);
      await this.sectionRepo.update(id, updateData);
      
      console.log('Fetching updated section...');
      const updatedSection = await this.sectionRepo.findOne({
        where: { id },
        relations: ['course', 'faculty']
      });

      console.log('Updated section:', updatedSection);
      res.json(updatedSection);
    } catch (error: any) {
      console.error('Update section error:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({ error: 'Failed to update section' });
    }
  };

  // Delete section
  deleteSection = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { id } = req.params;
      
      const section = await this.sectionRepo.findOne({ where: { id } });
      if (!section) {
        return res.status(404).json({ error: 'Section not found' });
      }
      const course = await this.courseRepo.findOne({ where: { id: section.courseId } });
      if (isScopedChair(currentUser) && course && !canAccessDepartment(currentUser, course.department) && !canAccessProgram(currentUser, course.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }

      // Check if section has active assignments
      const activeAssignments = await this.assignmentRepo.count({
        where: { sectionId: id, status: 'Active' }
      });

      if (activeAssignments > 0) {
        return res.status(400).json({ 
          error: 'Cannot delete section with active assignments' 
        });
      }

      // Soft delete by setting isActive to false
      await this.sectionRepo.update(id, { isActive: false });

      res.json({ message: 'Section deleted successfully' });
    } catch (error) {
      console.error('Delete section error:', error);
      res.status(500).json({ error: 'Failed to delete section' });
    }
  };

  // Get sections overview for chairperson dashboard
  getSectionsOverview = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { semester, academicYear } = req.query;

      let whereClause: any = { isActive: true };
      if (semester) whereClause.semester = semester;
      if (academicYear) whereClause.academicYear = academicYear;

      const sections = await this.sectionRepo.find({
        where: whereClause,
        relations: ['course', 'faculty', 'assignments']
      });
      const activeSections = sections.filter(
        (section) =>
          (section.assignments && section.assignments.length > 0) ||
          (Array.isArray(section.timeSlots) && section.timeSlots.length > 0) ||
          (section.enrolledStudents || 0) > 0
      );
      const visibleSections = isScopedChair(currentUser)
        ? activeSections.filter(section =>
            canAccessDepartment(currentUser, section.course?.department) ||
            canAccessProgram(currentUser, section.course?.program) ||
            canAccessProgram(currentUser, section.sectionCode)
          )
        : activeSections;

      const totalSections = visibleSections.length;
      const assignedSections = visibleSections.filter(s => s.facultyId).length;
      const unassignedSections = totalSections - assignedSections;
      const nightSections = visibleSections.filter(s => s.isNightSection).length;
      const assignedNightSections = visibleSections.filter(s => s.isNightSection && s.facultyId).length;

      // Group by course
      const courseGrouping = visibleSections.reduce((acc, section) => {
        const courseCode = section.course.code;
        if (!acc[courseCode]) {
          acc[courseCode] = {
            courseId: section.course.id,
            courseName: section.course.name,
            totalSections: 0,
            assignedSections: 0,
            sections: []
          };
        }
        acc[courseCode].totalSections++;
        if (section.facultyId) acc[courseCode].assignedSections++;
        acc[courseCode].sections.push({
          id: section.id,
          sectionCode: section.sectionCode,
          faculty: section.faculty?.fullName || null,
          status: section.status,
          enrolledStudents: section.enrolledStudents,
          maxStudents: section.maxStudents,
          isNightSection: section.isNightSection
        });
        return acc;
      }, {} as any);

      // Detect conflicts
      const conflictingSections = await this.detectConflicts(sections);
      const conflictCount = conflictingSections.filter((s: any) => s.hasConflicts).length;

      res.json({
        summary: {
          totalSections,
          assignedSections,
          unassignedSections,
          nightSections,
          assignedNightSections,
          conflictCount,
          assignmentRate: totalSections > 0 ? Math.round((assignedSections / totalSections) * 100) : 0,
          nightAssignmentRate: nightSections > 0 ? Math.round((assignedNightSections / nightSections) * 100) : 0
        },
        courseGrouping,
        unassignedSections: sections.filter(s => !s.facultyId).map(s => ({
          id: s.id,
          sectionCode: s.sectionCode,
          courseName: s.course.name,
          courseCode: s.course.code,
          isNightSection: s.isNightSection,
          enrolledStudents: s.enrolledStudents,
          maxStudents: s.maxStudents
        }))
      });
    } catch (error) {
      console.error('Get sections overview error:', error);
      res.status(500).json({ error: 'Failed to fetch sections overview' });
    }
  };

  // Check for schedule conflicts
  private async checkScheduleConflicts(
    facultyId: string, 
    timeSlots: any[], 
    semester: string, 
    academicYear: string,
    excludeSectionId?: string
  ) {
    const conflicts = [];

    // Get all existing sections for this faculty in the same semester
    let query = this.sectionRepo.createQueryBuilder('section')
      .leftJoinAndSelect('section.course', 'course')
      .where('section.facultyId = :facultyId', { facultyId })
      .andWhere('section.semester = :semester', { semester })
      .andWhere('section.academicYear = :academicYear', { academicYear })
      .andWhere('section.isActive = :isActive', { isActive: true });

    if (excludeSectionId) {
      query = query.andWhere('section.id != :excludeSectionId', { excludeSectionId });
    }

    const existingSections = await query.getMany();

    for (const newSlot of timeSlots) {
      for (const existingSection of existingSections) {
        if (existingSection.timeSlots) {
          for (const existingSlot of existingSection.timeSlots) {
            if (this.timeSlotsOverlap(newSlot, existingSlot)) {
              conflicts.push({
                conflictingSection: existingSection.sectionCode,
                conflictingCourse: existingSection.course.name,
                conflictingTime: `${existingSlot.startTime}-${existingSlot.endTime}`,
                requestedTime: `${newSlot.startTime}-${newSlot.endTime}`,
                dayOfWeek: existingSlot.dayOfWeek
              });
            }
          }
        }
      }
    }

    return conflicts;
  }

  // Check for room conflicts across sections
  private async checkRoomConflicts(
    room: string | undefined,
    timeSlots: any[] | undefined,
    semester: string,
    academicYear: string,
    excludeSectionId?: string
  ) {
    if (!room || !timeSlots || timeSlots.length === 0) return [];

    const conflicts: any[] = [];

    let query = this.sectionRepo.createQueryBuilder('section')
      .leftJoinAndSelect('section.course', 'course')
      .where('section.room = :room', { room })
      .andWhere('section.semester = :semester', { semester })
      .andWhere('section.academicYear = :academicYear', { academicYear })
      .andWhere('section.isActive = :isActive', { isActive: true });

    if (excludeSectionId) {
      query = query.andWhere('section.id != :excludeSectionId', { excludeSectionId });
    }

    const existingSections = await query.getMany();

    for (const newSlot of timeSlots) {
      for (const existingSection of existingSections) {
        if (existingSection.timeSlots) {
          for (const existingSlot of existingSection.timeSlots) {
            if (this.timeSlotsOverlap(newSlot, existingSlot)) {
              conflicts.push({
                conflictingSection: existingSection.sectionCode,
                conflictingCourse: existingSection.course?.name,
                conflictingTime: `${existingSlot.startTime}-${existingSlot.endTime}`,
                dayOfWeek: existingSlot.dayOfWeek,
                room
              });
            }
          }
        }
      }
    }

    return conflicts;
  }

  // Check for intra-section schedule conflicts (same sectionCode overlaps)
  private async checkSectionCodeConflicts(
    sectionCode: string,
    timeSlots: any[] | undefined,
    semester: string,
    academicYear: string,
    excludeSectionId?: string
  ) {
    if (!sectionCode || !timeSlots || timeSlots.length === 0) return [];

    const conflicts: any[] = [];

    let query = this.sectionRepo.createQueryBuilder('section')
      .leftJoinAndSelect('section.course', 'course')
      .where('section.sectionCode = :sectionCode', { sectionCode })
      .andWhere('section.semester = :semester', { semester })
      .andWhere('section.academicYear = :academicYear', { academicYear })
      .andWhere('section.isActive = :isActive', { isActive: true });

    if (excludeSectionId) {
      query = query.andWhere('section.id != :excludeSectionId', { excludeSectionId });
    }

    const existingSections = await query.getMany();

    for (const newSlot of timeSlots) {
      for (const existingSection of existingSections) {
        if (existingSection.timeSlots) {
          for (const existingSlot of existingSection.timeSlots) {
            if (this.timeSlotsOverlap(newSlot, existingSlot)) {
              conflicts.push({
                conflictingSection: existingSection.sectionCode,
                conflictingCourse: existingSection.course?.name,
                conflictingTime: `${existingSlot.startTime}-${existingSlot.endTime}`,
                dayOfWeek: existingSlot.dayOfWeek
              });
            }
          }
        }
      }
    }

    return conflicts;
  }

  // Check if two time slots overlap
  private timeSlotsOverlap(slot1: any, slot2: any): boolean {
    if (slot1.dayOfWeek !== slot2.dayOfWeek) return false;

    const start1 = this.timeToMinutes(slot1.startTime);
    const end1 = this.timeToMinutes(slot1.endTime);
    const start2 = this.timeToMinutes(slot2.startTime);
    const end2 = this.timeToMinutes(slot2.endTime);

    return start1 < end2 && end1 > start2;
  }

  // Convert time string to minutes
  private timeToMinutes(timeString: string): number {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
  }

  // Detect conflicts for multiple sections
  private async detectConflicts(sections: Section[]): Promise<any[]> {
    const sectionsWithConflicts = [];

    for (const section of sections) {
      let hasConflicts = false;
      const conflicts = [];

      if (section.facultyId && section.timeSlots) {
        const conflictResults = await this.checkScheduleConflicts(
          section.facultyId,
          section.timeSlots,
          section.semester,
          section.academicYear,
          section.id
        );
        if (conflictResults.length > 0) {
          hasConflicts = true;
          conflicts.push(...conflictResults);
        }
      }

      sectionsWithConflicts.push({
        ...section,
        hasConflicts,
        conflicts
      });
    }

    return sectionsWithConflicts;
  }

  // Get available rooms for a given day and time
  getAvailableRooms = async (req: Request, res: Response) => {
    try {
      const { dayOfWeek, startTime, endTime, semester, academicYear, excludeSectionId } = req.query;

      if (!dayOfWeek || !startTime || !endTime || !semester || !academicYear) {
        return res.status(400).json({ 
          error: 'Missing required parameters: dayOfWeek, startTime, endTime, semester, academicYear' 
        });
      }

      const dayOfWeekNum = parseInt(dayOfWeek as string);
      const startTimeStr = startTime as string;
      const endTimeStr = endTime as string;
      const semesterStr = semester as string;
      const academicYearStr = academicYear as string;
      const excludeId = excludeSectionId as string | undefined;

      // Get all active rooms from Room management
      const rooms = await this.roomRepo.find({
        where: { isActive: true },
        order: { code: 'ASC' },
      });

      if (!rooms || rooms.length === 0) {
        return res.json({
          availableRooms: [],
          totalRooms: 0,
          availableCount: 0,
        });
      }

      const requestedSlot = {
        dayOfWeek: dayOfWeekNum,
        startTime: startTimeStr,
        endTime: endTimeStr,
      };

      const availableRooms: string[] = [];

      // For each active room, check if there are any conflicting sections
      for (const room of rooms) {
        const conflicts = await this.checkRoomConflicts(
          room.code,
          [requestedSlot],
          semesterStr,
          academicYearStr,
          excludeId,
        );

        if (conflicts.length === 0) {
          availableRooms.push(room.code);
        }
      }

      res.json({
        availableRooms,
        totalRooms: rooms.length,
        availableCount: availableRooms.length,
      });
    } catch (error) {
      console.error('Get available rooms error:', error);
      res.status(500).json({ error: 'Failed to get available rooms' });
    }
  };

  // Assign faculty to section directly
  assignFacultyToSection = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { sectionId } = req.params;
      const { facultyId, room } = req.body;

      const section = await this.sectionRepo.findOne({
        where: { id: sectionId },
        relations: ['course']
      });

      if (!section) {
        return res.status(404).json({ error: 'Section not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, section.course.department) && !canAccessProgram(currentUser, section.course.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }

      // Validate faculty exists
      const faculty = await this.facultyRepo.findOne({ where: { id: facultyId } });
      if (!faculty) {
        return res.status(400).json({ error: 'Faculty not found' });
      }

      // Check for scheduling conflicts if timeSlots exist
      if (section.timeSlots && section.timeSlots.length > 0) {
        const conflicts = await this.checkScheduleConflicts(
          facultyId,
          section.timeSlots,
          section.semester,
          section.academicYear,
          sectionId
        );
        if (conflicts.length > 0) {
          const conflictDetails = conflicts
            .map(c => `${c.conflictingSection || 'Unknown section'} (${c.conflictingCourse || 'Unknown course'}) day ${c.dayOfWeek} ${c.conflictingTime} vs requested ${c.requestedTime || 'n/a'}`)
            .join('; ');
          return res.status(400).json({
            error: 'Schedule conflicts detected',
            message: `Schedule conflicts detected for faculty ${faculty.fullName || faculty.id}: ${conflictDetails}. Please resolve overlaps.`,
            conflicts: conflicts
          });
        }
      }

      // Check room conflicts if room/timeSlots exist
      const roomToUse = room || section.room;
      if (roomToUse && section.timeSlots && section.timeSlots.length > 0) {
        const roomConflicts = await this.checkRoomConflicts(
          roomToUse,
          section.timeSlots,
          section.semester,
          section.academicYear,
          sectionId
        );
        if (roomConflicts.length > 0) {
          const conflictDetails = roomConflicts
            .map(c => `${c.conflictingSection || 'Unknown section'} (${c.conflictingCourse || 'Unknown course'}) day ${c.dayOfWeek} ${c.conflictingTime} @ ${c.room}`)
            .join('; ');
          return res.status(400).json({
            error: 'Room conflicts detected',
            message: `Room conflicts detected for room ${roomToUse}: ${conflictDetails}. Please pick a different room or time.`,
            conflicts: roomConflicts
          });
        }
      }

      // Update section with faculty assignment and room
      section.facultyId = facultyId;
      section.status = 'Assigned';
      if (room) {
        section.room = room;
      }

      const updatedSection = await this.sectionRepo.save(section);

      // Update faculty load
      const courseCredits = parseInt(String(section.course.credits || 0));
      const contactHours = parseInt(String(section.course.contactHours || 0));
      
      // Determine load type based on faculty type and time slot
      let loadType: 'Regular' | 'Extra' = 'Regular';
      
      if (faculty.type === 'AdminFaculty') {
        // Admin Faculty: All load is extra (part-time hours)
        loadType = 'Extra';
      } else if (faculty.type === 'Designee' && section.timeSlots && section.timeSlots.length > 0) {
        // For designees, use time-based load categorization
        const timeSlotLoadType = ConstraintService.getDesigneeLoadType(section.timeSlots[0]);
        loadType = timeSlotLoadType as 'Regular' | 'Extra';
      } else {
        // For non-designees, use simplified logic
        const isExtraLoad = faculty.currentRegularLoad >= 21;
        loadType = isExtraLoad ? 'Extra' : 'Regular';
      }
      
      if (loadType === 'Extra') {
        faculty.currentExtraLoad = parseInt(String(faculty.currentExtraLoad)) + contactHours;
      } else {
        faculty.currentRegularLoad = parseInt(String(faculty.currentRegularLoad)) + contactHours;
      }
      
      await this.facultyRepo.save(faculty);

      // Create or update corresponding Assignment record
      let assignment = await this.assignmentRepo.findOne({
        where: {
          facultyId: facultyId,
          courseId: section.courseId,
          semester: section.semester,
          academicYear: section.academicYear,
          sectionId: sectionId
        }
      });

      if (!assignment) {
        // Create new assignment
        assignment = this.assignmentRepo.create({
          facultyId: facultyId,
          courseId: section.courseId,
          sectionId: sectionId,
          type: loadType,
          status: 'Active',
          timeSlot: section.timeSlots && section.timeSlots.length > 0 ? {
            dayOfWeek: section.timeSlots[0].dayOfWeek,
            startTime: section.timeSlots[0].startTime,
            endTime: section.timeSlots[0].endTime
          } : {
            dayOfWeek: 1,
            startTime: '08:00',
            endTime: '11:00'
          },
          semester: section.semester,
          academicYear: section.academicYear,
          section: section.sectionCode,
          room: section.room,
          creditHours: courseCredits,
          contactHours: contactHours,
          approvedBy: 'System',
          approvedAt: new Date().toISOString(),
          notes: `Auto-created from section assignment`
        });
      } else {
        // Update existing assignment
        assignment.type = loadType;
        assignment.status = 'Active';
        assignment.room = section.room || '';
        assignment.sectionId = sectionId;
        if (section.timeSlots && section.timeSlots.length > 0) {
          assignment.timeSlot = {
            dayOfWeek: section.timeSlots[0].dayOfWeek,
            startTime: section.timeSlots[0].startTime,
            endTime: section.timeSlots[0].endTime
          };
        }
      }

      await this.assignmentRepo.save(assignment);

      // Return the updated section with faculty info
      const completeSection = await this.sectionRepo.findOne({
        where: { id: sectionId },
        relations: ['course', 'faculty']
      });

      res.json({
        success: true,
        message: 'Faculty assigned successfully',
        section: completeSection
      });

    } catch (error) {
      console.error('Assign faculty error:', error);
      res.status(500).json({ error: 'Failed to assign faculty to section' });
    }
  };

  // Unassign faculty from section
  unassignFacultyFromSection = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const { sectionId } = req.params;

      const section = await this.sectionRepo.findOne({
        where: { id: sectionId },
        relations: ['course', 'faculty']
      });

      if (!section) {
        return res.status(404).json({ error: 'Section not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, section.course.department) && !canAccessProgram(currentUser, section.course.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }

      if (!section.facultyId) {
        return res.status(400).json({ error: 'Section is not assigned to any faculty' });
      }

      // Update faculty load (subtract the hours)
      if (section.faculty) {
        const contactHours = parseInt(String(section.course.contactHours || 0));
        
        // Determine what type of load this was based on faculty type and time slot
        let wasExtraLoad = false;
        
        if (section.faculty.type === 'AdminFaculty') {
          // Admin Faculty: All load is extra (part-time hours)
          wasExtraLoad = true;
        } else if (section.faculty.type === 'Designee' && section.timeSlots && section.timeSlots.length > 0) {
          // For designees, check if this was part-time or Saturday (extra load)
          const timeSlotLoadType = ConstraintService.getDesigneeLoadType(section.timeSlots[0]);
          wasExtraLoad = timeSlotLoadType === 'Extra';
        } else {
          // For non-designees, check current load distribution
          const currentExtraLoad = parseInt(String(section.faculty.currentExtraLoad));
          wasExtraLoad = currentExtraLoad >= contactHours;
        }
        
        if (wasExtraLoad) {
          const currentExtraLoad = parseInt(String(section.faculty.currentExtraLoad));
          section.faculty.currentExtraLoad = currentExtraLoad - contactHours;
        } else {
          const currentRegularLoad = parseInt(String(section.faculty.currentRegularLoad));
          section.faculty.currentRegularLoad = currentRegularLoad - contactHours;
        }
        
        await this.facultyRepo.save(section.faculty);
      }

      // Find and update/remove corresponding Assignment record
      const assignment = await this.assignmentRepo.findOne({
        where: {
          facultyId: section.facultyId,
          courseId: section.courseId,
          semester: section.semester,
          academicYear: section.academicYear,
          sectionId: sectionId
        }
      });

      if (assignment) {
        // Update assignment status to completed instead of deleting
        assignment.status = 'Completed';
        assignment.notes = (assignment.notes || '') + ' | Unassigned from section';
        await this.assignmentRepo.save(assignment);
      }

      // Clear faculty assignment
      section.facultyId = undefined;
      section.status = 'Planning';

      const updatedSection = await this.sectionRepo.save(section);

      res.json({
        success: true,
        message: 'Faculty unassigned successfully',
        section: updatedSection
      });

    } catch (error) {
      console.error('Unassign faculty error:', error);
      res.status(500).json({ error: 'Failed to unassign faculty from section' });
    }
  };
}