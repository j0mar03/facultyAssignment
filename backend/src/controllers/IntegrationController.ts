import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Assignment } from '../entities/Assignment';
import { Faculty } from '../entities/Faculty';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const timeToDecimalHours = (timeStr?: string): number => {
  if (!timeStr) return 0;
  const [hours, minutes] = String(timeStr).split(':').map(Number);
  return (hours || 0) + (minutes || 0) / 60;
};

const classifyLoadType = (
  a: any,
  facultyType: string
): 'Regular' | 'Extra' | 'Temporary Substitution' => {
  if (a.isSubstitution) {
    return 'Temporary Substitution';
  }
  if (a.type === 'Extra') {
    return 'Extra';
  }
  if (facultyType === 'Designee' && a.timeSlot) {
    const dayOfWeek = a.timeSlot.dayOfWeek;
    if (dayOfWeek === 6 || dayOfWeek === 0) {
      return 'Temporary Substitution';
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

const getAssignmentHours = (a: any): number => {
  if (a.timeSlot?.startTime && a.timeSlot?.endTime) {
    const [sh, sm] = String(a.timeSlot.startTime).split(':').map(Number);
    const [eh, em] = String(a.timeSlot.endTime).split(':').map(Number);
    const mins = eh * 60 + em - (sh * 60 + sm);
    if (mins > 0) return mins / 60;
  }
  return Number(a.contactHours || 0);
};

export class IntegrationController {
  private facultyRepo = AppDataSource.getRepository(Faculty);
  private assignmentRepo = AppDataSource.getRepository(Assignment);

  private verifyApiKey(req: Request, res: Response): boolean {
    const configuredKey = process.env.PORTFOLIO_API_KEY;
    if (!configuredKey) {
      res.status(503).json({ error: 'PORTFOLIO_API_KEY is not configured on the server.' });
      return false;
    }

    const providedKey = req.header('X-API-Key');
    if (!providedKey || providedKey !== configuredKey) {
      res.status(401).json({ error: 'Invalid or missing X-API-Key.' });
      return false;
    }

    return true;
  }

  private async fetchFilteredRoomAssignments(req: Request) {
    const semester = req.query.semester ? String(req.query.semester).trim() : '';
    const academicYear = req.query.academicYear ? String(req.query.academicYear).trim() : '';
    const roomFilter = req.query.room ? String(req.query.room).trim().toLowerCase() : '';
    const dayParam = req.query.dayOfWeek !== undefined && req.query.dayOfWeek !== '' ? Number(req.query.dayOfWeek) : null;
    const statusParam = req.query.status ? String(req.query.status) : 'Approved,Active';
    const allowedStatuses = statusParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const qb = this.assignmentRepo
      .createQueryBuilder('assignment')
      .leftJoinAndSelect('assignment.faculty', 'faculty')
      .leftJoinAndSelect('assignment.course', 'course')
      .leftJoinAndSelect('assignment.sectionEntity', 'sectionEntity');

    if (allowedStatuses.length > 0) {
      qb.andWhere('assignment.status IN (:...statuses)', { statuses: allowedStatuses });
    }
    if (semester) {
      qb.andWhere('assignment.semester = :semester', { semester });
    }
    if (academicYear) {
      qb.andWhere('assignment.academicYear = :academicYear', { academicYear });
    }

    const assignments = await qb.getMany();

    return assignments
      .map((a) => {
        const room = (a.room || a.sectionEntity?.room || '').trim();
        const dayOfWeek = a.timeSlot?.dayOfWeek ?? 0;
        const startTime = a.timeSlot?.startTime || '';
        const endTime = a.timeSlot?.endTime || '';
        return {
          assignmentId: a.id,
          room,
          dayOfWeek,
          dayName: DAY_NAMES[dayOfWeek] || '',
          startTime,
          endTime,
          courseCode: a.course?.code || '',
          courseName: a.course?.name || '',
          section: a.section || a.sectionEntity?.sectionCode || '',
          facultyName: a.faculty
            ? a.faculty.fullName || `${a.faculty.firstName} ${a.faculty.lastName}`.trim()
            : 'TBA',
          facultyEmail: a.faculty?.email || null,
          department: a.faculty?.department || a.course?.department || null,
          semester: a.semester,
          academicYear: a.academicYear,
          status: a.status,
        };
      })
      .filter((item) => {
        if (!item.room || item.room.toUpperCase() === 'TBA') return false;
        if (roomFilter && item.room.toLowerCase() !== roomFilter) return false;
        if (dayParam !== null && !Number.isNaN(dayParam) && item.dayOfWeek !== dayParam) return false;
        return true;
      })
      .sort((a, b) => {
        const roomCmp = a.room.localeCompare(b.room);
        if (roomCmp !== 0) return roomCmp;
        if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
        return a.startTime.localeCompare(b.startTime);
      });
  }

  getFacultyLoad = async (req: Request, res: Response) => {
    try {
      if (!this.verifyApiKey(req, res)) return;

      const email = req.query.email ? String(req.query.email).trim().toLowerCase() : '';
      const semester = req.query.semester ? String(req.query.semester).trim() : '';
      const academicYear = req.query.academicYear ? String(req.query.academicYear).trim() : '';

      if (!email) {
        return res.status(400).json({ error: 'Query parameter "email" is required.' });
      }

      const faculty = await this.facultyRepo
        .createQueryBuilder('faculty')
        .leftJoinAndSelect('faculty.assignments', 'assignments')
        .leftJoinAndSelect('assignments.course', 'course')
        .leftJoinAndSelect('assignments.sectionEntity', 'sectionEntity')
        .where('LOWER(faculty.email) = :email', { email })
        .andWhere('faculty.isActive = :isActive', { isActive: true })
        .getOne();

      if (!faculty) {
        return res.status(404).json({ error: `No active faculty found with email "${email}".` });
      }

      const matchingAssignments = (faculty.assignments || []).filter((a) => {
        if (a.status !== 'Approved' && a.status !== 'Active') return false;
        if (semester && a.semester !== semester) return false;
        if (academicYear && a.academicYear !== academicYear) return false;
        return true;
      });

      let regularLoad = 0;
      let extraLoad = 0;
      let temporaryLoad = 0;

      const formattedAssignments = matchingAssignments
        .map((a) => {
          const hrs = getAssignmentHours(a);
          const loadType = classifyLoadType(a, faculty.type);
          if (loadType === 'Temporary Substitution') {
            temporaryLoad += hrs;
          } else if (loadType === 'Extra') {
            extraLoad += hrs;
          } else {
            regularLoad += hrs;
          }

          const dayOfWeek = a.timeSlot?.dayOfWeek ?? 0;
          return {
            id: a.id,
            courseCode: a.course?.code || '',
            courseName: a.course?.name || '',
            section: a.section || a.sectionEntity?.sectionCode || '',
            room: a.room || a.sectionEntity?.room || 'TBA',
            dayOfWeek,
            dayName: DAY_NAMES[dayOfWeek] || '',
            startTime: a.timeSlot?.startTime || '',
            endTime: a.timeSlot?.endTime || '',
            loadType,
            hours: hrs,
            units: Number(a.course?.credits ?? a.creditHours ?? 0),
            semester: a.semester,
            academicYear: a.academicYear,
          };
        })
        .sort((a, b) => {
          if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
          return a.startTime.localeCompare(b.startTime);
        });

      res.json({
        faculty: {
          email: faculty.email,
          name: faculty.fullName || `${faculty.firstName} ${faculty.lastName}`.trim(),
          type: faculty.type,
          department: faculty.department,
        },
        summary: {
          regularLoad,
          extraLoad,
          temporaryLoad,
          totalLoad: regularLoad + extraLoad + temporaryLoad,
        },
        assignments: formattedAssignments,
      });
    } catch (error) {
      console.error('Integration getFacultyLoad error:', error);
      res.status(500).json({ error: 'Failed to fetch faculty teaching load' });
    }
  };

  /**
   * Return scheduled room assignments for external systems (e.g. Lab Utilization).
   */
  getRoomSchedules = async (req: Request, res: Response) => {
    try {
      if (!this.verifyApiKey(req, res)) return;

      const schedules = await this.fetchFilteredRoomAssignments(req);
      res.json({
        count: schedules.length,
        schedules,
      });
    } catch (error) {
      console.error('Integration getRoomSchedules error:', error);
      res.status(500).json({ error: 'Failed to fetch room schedules' });
    }
  };

  /**
   * Return distinct room names from scheduled assignments.
   */
  getRooms = async (req: Request, res: Response) => {
    try {
      if (!this.verifyApiKey(req, res)) return;

      const schedules = await this.fetchFilteredRoomAssignments(req);
      const rooms = Array.from(new Set(schedules.map((s) => s.room))).sort((a, b) => a.localeCompare(b));

      res.json({
        count: rooms.length,
        rooms,
      });
    } catch (error) {
      console.error('Integration getRooms error:', error);
      res.status(500).json({ error: 'Failed to fetch rooms' });
    }
  };
}
