import type { DmetCourseSeedItem } from './dmetCurriculum';

export const DOMT_PROGRAM = 'Diploma in Office Management Technology';
export const DOMT_DEPARTMENT = 'Office Management Technology Department';
export const DOMT_ACADEMIC_YEAR = '2026-2027';

const buildDomtCourse = (
  code: string,
  name: string,
  lectureHours: number,
  laboratoryHours: number,
  credits: number,
  semester: 'First' | 'Second' | 'Summer',
  yearLevel: 1 | 2 | 3
): DmetCourseSeedItem => ({
  code,
  name,
  credits,
  lectureHours,
  laboratoryHours,
  contactHours: lectureHours + laboratoryHours,
  semester,
  yearLevel,
  academicYear: DOMT_ACADEMIC_YEAR,
  program: DOMT_PROGRAM,
  department: DOMT_DEPARTMENT,
  maxStudents: 40,
  enrolledStudents: 0,
  requiresNightSection: false,
  isActive: true,
});

export const DOMT_CURRICULUM_COURSES: DmetCourseSeedItem[] = [
  // First Year - First Semester
  buildDomtCourse('GEED 001', 'Understanding the Self/Pag-unawa sa Sarili', 3, 0, 3, 'First', 1),
  buildDomtCourse('GEED 004', 'Mathematics in the Modern World/Matematika sa Makabagong Daigdig', 3, 0, 3, 'First', 1),
  buildDomtCourse('NSTP 001', 'National Service Training Program 1', 3, 0, 3, 'First', 1),
  buildDomtCourse('OFAD 101', 'Keyboard and Documents Processing', 1, 6, 3, 'First', 1),
  buildDomtCourse('OFAD 102', 'Foundation of Shorthand', 3, 3, 4, 'First', 1),
  buildDomtCourse('OFAD 103', 'Administrative Office Procedures and Records Management', 3, 0, 3, 'First', 1),
  buildDomtCourse('PATHFIT 1', 'Physical Activity Towards Health and Fitness 1', 2, 0, 2, 'First', 1),

  // First Year - Second Semester
  buildDomtCourse('COMP 101', 'Integrated Software Application', 1, 6, 3, 'Second', 1),
  buildDomtCourse('GEED 005', 'Purposive Communication/Malayuning Komunikasyon', 3, 0, 3, 'Second', 1),
  buildDomtCourse('GEED 008', 'Ethics/Etika', 3, 0, 3, 'Second', 1),
  buildDomtCourse('NSTP 002', 'National Service Training Program 2', 3, 0, 3, 'Second', 1),
  buildDomtCourse('OFAD 104', 'Advanced Shorthand', 3, 3, 4, 'Second', 1),
  buildDomtCourse('OFAD 201', 'Personal and Professional Development', 3, 0, 3, 'Second', 1),
  buildDomtCourse('OMTE 101', 'Advanced Keyboard and Documents Processing with Laboratory', 1, 6, 3, 'Second', 1),
  buildDomtCourse('PATHFIT 2', 'Physical Activity Towards Health and Fitness 2', 2, 0, 2, 'Second', 1),

  // Second Year - First Semester
  buildDomtCourse('OMTE 102', 'Accounting Principles', 3, 0, 3, 'First', 2),
  buildDomtCourse('ENGL 017', 'Business Report Writing', 3, 0, 3, 'First', 2),
  buildDomtCourse('ENTR 101', 'Entrepreneurial Behavior', 3, 0, 3, 'First', 2),
  buildDomtCourse('OFAD 361', 'Legal Terminology with Transcription for Court Stenographers and Legal Office Associates', 3, 0, 3, 'First', 2),
  buildDomtCourse('OFAD 351', 'Legal Office Procedures', 1, 6, 3, 'First', 2),
  buildDomtCourse('LAW 015', 'Business Law (Obligations and Contracts)', 3, 0, 3, 'First', 2),
  buildDomtCourse('OFAD 105', 'Principles of Public and Customer Relations', 3, 0, 3, 'First', 2),
  buildDomtCourse('PATHFIT 3', 'Physical Activity Towards Health and Fitness 3', 2, 0, 2, 'First', 2),

  // Second Year - Second Semester
  buildDomtCourse('ACCO 017', 'Corporate Accounting', 3, 0, 3, 'Second', 2),
  buildDomtCourse('OMTE 201', 'Legal Transcription', 3, 0, 3, 'Second', 2),
  buildDomtCourse('OFAD 205', 'Internet Research for Business', 1, 6, 3, 'Second', 2),
  buildDomtCourse('OFAD 203', 'Transcription and Speedbuilding with Laboratory', 3, 3, 4, 'Second', 2),
  buildDomtCourse('OFAD 302', 'Machine Shorthand 1', 1, 6, 3, 'Second', 2),

  // Second Year - Summer Semester
  buildDomtCourse('OMTE 203', 'Practicum 1 (Office Management 300 hrs.)', 1, 6, 3, 'Summer', 2),

  // Third Year - First Semester
  buildDomtCourse('COMP 106', 'Introduction to Database Management System', 2, 3, 3, 'First', 3),
  buildDomtCourse('OFAD 371', 'Filipino Stenography', 3, 0, 3, 'First', 3),
  buildDomtCourse('OFAD 202', 'Web Design for Business', 1, 6, 3, 'First', 3),
  buildDomtCourse('OFAD 301', 'Events Management', 3, 0, 3, 'First', 3),
  buildDomtCourse('OFAD 451', 'Machine Shorthand 2', 1, 6, 3, 'First', 3),

  // Third Year - Second Semester
  buildDomtCourse('OMTE 301', 'Practicum 2 (Legal Office Management 300 hrs)', 1, 6, 3, 'Second', 3),
  buildDomtCourse('OMTE 303', 'Seminar on Issues and Trends in Office Management Technology', 0, 6, 2, 'Second', 3),
];
