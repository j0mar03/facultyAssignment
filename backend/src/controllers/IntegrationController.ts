import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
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

  getFacultyLoad = async (req: Request, res: Response) => {
    try {
      const configuredKey = process.env.PORTFOLIO_API_KEY;
      if (!configuredKey) {
        return res.status(503).json({ error: 'PORTFOLIO_API_KEY is not configured on the server.' });
      }

      const providedKey = req.header('X-API-Key');
      if (!providedKey || providedKey !== configuredKey) {
        return res.status(401).json({ error: 'Invalid or missing X-API-Key.' });
      }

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
}
