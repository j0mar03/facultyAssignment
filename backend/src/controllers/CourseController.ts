import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Course } from '../entities/Course';
import { AuthRequest } from '../middleware/auth';
import {
  getCatalogDepartments,
  getCatalogDepartmentsForProgram,
  getCatalogPrograms,
  diplomaProgramCatalog,
} from '../config/diplomaPrograms';
import { canAccessDepartment, canAccessProgram, isScopedChair } from '../utils/accessScope';
import { findCoursesWithYearFallback } from '../utils/courseCatalog';

export class CourseController {
  private courseRepo = AppDataSource.getRepository(Course);

  getAll = async (req: Request, res: Response) => {
    try {
      const { semester, academicYear, program, department, strictAcademicYear } = req.query;
      const currentUser = (req as AuthRequest).user;

      const courses = await findCoursesWithYearFallback(this.courseRepo, {
        semester: semester ? String(semester) : undefined,
        academicYear: academicYear ? String(academicYear) : undefined,
        program: program ? String(program) : undefined,
        department: department ? String(department) : undefined,
        strictAcademicYear: strictAcademicYear === 'true',
      });
      const visibleCourses = isScopedChair(currentUser)
        ? courses.filter(course =>
            canAccessDepartment(currentUser, course.department) ||
            canAccessProgram(currentUser, course.program)
          )
        : courses;

      res.json(visibleCourses);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch courses' });
    }
  };

  getById = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const course = await this.courseRepo.findOne({
        where: { id: req.params.id },
      });
      if (!course) {
        return res.status(404).json({ error: 'Course not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, course.department) && !canAccessProgram(currentUser, course.program)) {
        return res.status(404).json({ error: 'Course not found' });
      }
      res.json(course);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch course' });
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, req.body.department) && !canAccessProgram(currentUser, req.body.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }
      const course = this.courseRepo.create(req.body);
      const saved = await this.courseRepo.save(course);
      res.status(201).json(saved);
    } catch (error) {
      res.status(400).json({ error: 'Failed to create course' });
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const existing = await this.courseRepo.findOne({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ error: 'Course not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, existing.department) && !canAccessProgram(currentUser, existing.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }
      await this.courseRepo.update(req.params.id, req.body);
      const updated = await this.courseRepo.findOne({ where: { id: req.params.id } });
      res.json(updated);
    } catch (error) {
      res.status(400).json({ error: 'Failed to update course' });
    }
  };

  delete = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const existing = await this.courseRepo.findOne({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ error: 'Course not found' });
      }
      if (isScopedChair(currentUser) && !canAccessDepartment(currentUser, existing.department) && !canAccessProgram(currentUser, existing.program)) {
        return res.status(403).json({ error: 'You do not have access to this diploma program' });
      }
      await this.courseRepo.delete(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(400).json({ error: 'Failed to delete course' });
    }
  };

  getByDepartment = async (req: Request, res: Response) => {
    try {
      const courses = await this.courseRepo.find({
        where: { department: req.params.department },
      });
      res.json(courses);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch courses by department' });
    }
  };

  getBySemester = async (req: Request, res: Response) => {
    try {
      const courses = await findCoursesWithYearFallback(this.courseRepo, {
        semester: req.params.semester,
        academicYear: req.params.year,
      });
      res.json(courses);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch courses by semester' });
    }
  };

  getProgramCatalog = async (_req: Request, res: Response) => {
    try {
      res.json({
        programs: getCatalogPrograms(),
        departments: getCatalogDepartments(),
        catalog: diplomaProgramCatalog,
        departmentsByProgram: diplomaProgramCatalog.reduce<Record<string, string[]>>((acc, item) => {
          acc[item.program] = getCatalogDepartmentsForProgram(item.program);
          return acc;
        }, {}),
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch diploma program catalog' });
    }
  };
}