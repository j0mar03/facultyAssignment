import { Repository } from 'typeorm';
import { Course } from '../entities/Course';

export interface CourseQueryFilters {
  semester?: string;
  academicYear?: string;
  program?: string;
  department?: string;
  strictAcademicYear?: boolean;
}

/**
 * Fetches active courses for the given filters.
 * When `academicYear` is specified and no year-specific courses exist (and
 * `strictAcademicYear` is not set), falls back to the repeating subject
 * catalog for the same semester/program/department, deduplicated by
 * code + program + semester (preferring the latest academicYear).
 */
export async function findCoursesWithYearFallback(
  courseRepo: Repository<Course>,
  filters: CourseQueryFilters
): Promise<Course[]> {
  const { semester, academicYear, program, department, strictAcademicYear } = filters;

  const baseWhere: Record<string, any> = { isActive: true };
  if (semester) baseWhere.semester = semester;
  if (program) baseWhere.program = program;
  if (department) baseWhere.department = department;

  if (!academicYear) {
    return courseRepo.find({ where: baseWhere });
  }

  if (strictAcademicYear) {
    return courseRepo.find({
      where: { ...baseWhere, academicYear },
    });
  }

  const allMatching = await courseRepo.find({
    where: baseWhere,
    order: { academicYear: 'DESC', code: 'ASC' },
  });

  // Prioritize courses defined for the requested academicYear, then fall back to repeating courses
  allMatching.sort((a, b) => {
    const aMatch = a.academicYear === academicYear ? 1 : 0;
    const bMatch = b.academicYear === academicYear ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return b.academicYear.localeCompare(a.academicYear) || a.code.localeCompare(b.code);
  });

  const seen = new Set<string>();
  const deduplicated: Course[] = [];

  for (const course of allMatching) {
    const key = `${course.code}::${course.program}::${course.semester}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduplicated.push(course);
    }
  }

  return deduplicated;
}
