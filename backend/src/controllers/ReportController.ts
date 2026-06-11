import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Faculty } from '../entities/Faculty';
import { Course } from '../entities/Course';
import { Assignment } from '../entities/Assignment';
import { AuthRequest } from '../middleware/auth';
import { canAccessDepartment, canAccessProgram, isScopedChair } from '../utils/accessScope';

export class ReportController {
  private facultyRepo = AppDataSource.getRepository(Faculty);
  private courseRepo = AppDataSource.getRepository(Course);
  private assignmentRepo = AppDataSource.getRepository(Assignment);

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
      const faculty = await this.facultyRepo.find({
        relations: ['assignments'],
      });
      
      const courses = await this.courseRepo.find();
      
      const assignments = await this.assignmentRepo.find({
        relations: ['course'],
      });
      const scopedFaculty = this.filterFacultyByScope(currentUser, faculty);
      const scopedCourses = this.filterCoursesByScope(currentUser, courses);
      const scopedAssignments = this.filterAssignmentsByScope(currentUser, assignments);

      // Calculate statistics
      const totalFaculty = scopedFaculty.filter(f => f.isActive).length;
      const totalCourses = scopedCourses.filter(c => c.isActive).length;
      const totalAssignments = scopedAssignments.length;
      const pendingAssignments = scopedAssignments.filter(a => a.status === 'Proposed').length;
      
      // Calculate compliance issues
      let complianceIssues = 0;
      scopedFaculty.forEach(f => {
        if (f.consecutiveLowRatings >= 2) complianceIssues++;
        if (f.currentRegularLoad + f.currentExtraLoad > this.getMaxLoadForFaculty(f)) {
          complianceIssues++;
        }
      });
      
      // Calculate night class coverage
      const nightCourses = scopedCourses.filter(c => c.requiresNightSection);
      const coveredNightCourses = scopedAssignments.filter(a => 
        a.course && a.course.requiresNightSection && this.isNightTimeSlot(a.timeSlot)
      );
      const nightClassCoverage = nightCourses.length > 0 ? 
        Math.round((coveredNightCourses.length / nightCourses.length) * 100) : 100;

      // Generate alerts
      const alerts = [];
      if (pendingAssignments > 0) {
        alerts.push(`${pendingAssignments} assignments pending approval`);
      }
      if (complianceIssues > 0) {
        alerts.push(`${complianceIssues} compliance issues detected`);
      }
      if (nightClassCoverage < 80) {
        alerts.push(`Night class coverage is only ${nightClassCoverage}%`);
      }
      if (scopedFaculty.filter(f => f.consecutiveLowRatings >= 2).length > 0) {
        alerts.push(`${scopedFaculty.filter(f => f.consecutiveLowRatings >= 2).length} faculty restricted from extra load`);
      }

      const stats = {
        totalFaculty,
        totalCourses,
        totalAssignments,
        pendingAssignments,
        complianceIssues,
        nightClassCoverage,
      };

      res.json({ stats, alerts });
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
      Designee: 24, // 18 regular + 6 extra
    };
    return limits[faculty.type as keyof typeof limits] || 0;
  }

  private isNightTimeSlot(timeSlot: any): boolean {
    if (!timeSlot || !timeSlot.startTime) return false;
    const startHour = parseInt(timeSlot.startTime.split(':')[0]);
    return startHour >= 16; // 4:00 PM or later
  }

  getLoadDistribution = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const faculty = await this.facultyRepo.find({
        relations: ['assignments', 'assignments.course'],
      });
      
      const distribution = this.filterFacultyByScope(currentUser, faculty).map(f => ({
        facultyId: f.id,
        name: f.fullName,
        type: f.type,
        department: f.department,
        regularLoad: f.currentRegularLoad,
        extraLoad: f.currentExtraLoad,
        totalLoad: f.currentRegularLoad + f.currentExtraLoad,
        assignments: f.assignments.filter(a => a.status === 'Active').length,
      }));
      
      res.json(distribution);
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate load distribution report' });
    }
  };

  getComplianceReport = async (req: Request, res: Response) => {
    try {
      const currentUser = (req as AuthRequest).user;
      const violations: Array<{
        type: string;
        faculty?: string;
        course?: string;
        reason: string;
      }> = [];
      
      // Check faculty with excessive loads
      const faculty = await this.facultyRepo.find({
        relations: ['assignments'],
      });
      const scopedFaculty = this.filterFacultyByScope(currentUser, faculty);
      
      // Check night class coverage
      const nightCourses = await this.courseRepo.find({
        where: { requiresNightSection: true },
      });
      const scopedNightCourses = this.filterCoursesByScope(currentUser, nightCourses);
      
      const nightAssignments = await this.assignmentRepo.find({
        relations: ['course'],
      });
      const scopedNightAssignments = this.filterAssignmentsByScope(currentUser, nightAssignments);
      
      const coveredNightCourses = new Set(
        scopedNightAssignments
          .filter(a => a.course.requiresNightSection)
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
          percentage: scopedNightCourses.length > 0 ? (coveredNightCourses.size / scopedNightCourses.length) * 100 : 100,
          uncovered: uncoveredNightCourses,
        },
      });
    } catch (error) {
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
        faculty: course.assignments.map(a => a.faculty.fullName).join(', '),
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