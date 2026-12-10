import type { DmetCourseSeedItem } from './dmetCurriculum';

export const DCPET_CURRICULUM_PROGRAM = 'Diploma in Computer Engineering Technology';
export const DCPET_CURRICULUM_DEPARTMENT = 'Department Of Computer And Electronics Engineering Technology';
export const DCPET_CURRICULUM_ACADEMIC_YEAR = '2025-2026';

const buildDcpetCourse = (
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
  academicYear: DCPET_CURRICULUM_ACADEMIC_YEAR,
  program: DCPET_CURRICULUM_PROGRAM,
  department: DCPET_CURRICULUM_DEPARTMENT,
  maxStudents: 40,
  enrolledStudents: 0,
  requiresNightSection: false,
  isActive: true,
});

export const DCPET_CURRICULUM_COURSES: DmetCourseSeedItem[] = [
  // First Year - First Semester
  buildDcpetCourse('CHEM 015', 'Chemistry for Engineers', 3, 3, 4, 'First', 1),
  buildDcpetCourse('CMPE 102', 'Programming Logic and Design', 0, 6, 2, 'First', 1),
  buildDcpetCourse('CMPE 105', 'Computer Hardware Fundamentals', 0, 6, 2, 'First', 1),
  buildDcpetCourse('CPET 102', 'Web Technology and Programming', 2, 3, 3, 'First', 1),
  buildDcpetCourse('ENSC 013', 'Engineering Drawing', 0, 6, 2, 'First', 1),
  buildDcpetCourse('MATH 101', 'Calculus 1', 3, 0, 3, 'First', 1),
  buildDcpetCourse('NSTP 001', 'National Service Training Program 1', 3, 0, 3, 'First', 1),
  buildDcpetCourse('PATHFIT 1', 'Physical Activity Towards Health and Fitness 1', 2, 0, 2, 'First', 1),

  // First Year - Second Semester
  buildDcpetCourse('CMPE 103', 'Object Oriented Programming', 0, 6, 2, 'Second', 1),
  buildDcpetCourse('CPET 101', 'Visual Graphic Design', 0, 6, 2, 'Second', 1),
  buildDcpetCourse('CPET 103', 'Web Technology and Programming 2', 2, 3, 3, 'Second', 1),
  buildDcpetCourse('ENSC 014', 'Computer-Aided Drafting', 0, 3, 1, 'Second', 1),
  buildDcpetCourse('GEED 005', 'Purposive Communication/Malayuning Komunikasyon', 3, 0, 3, 'Second', 1),
  buildDcpetCourse('MATH 103', 'Calculus 2', 3, 0, 3, 'Second', 1),
  buildDcpetCourse('NSTP 002', 'National Service Training Program 2', 3, 0, 3, 'Second', 1),
  buildDcpetCourse('PATHFIT 2', 'Physical Activity Towards Health and Fitness 2', 2, 0, 2, 'Second', 1),
  buildDcpetCourse('PHYS 013', 'Physics for Engineers (Calculus-based)', 3, 3, 4, 'Second', 1),

  // Second Year - First Semester
  buildDcpetCourse('CMPE 101', 'Computer Engineering as a Discipline', 1, 0, 1, 'First', 2),
  buildDcpetCourse('CMPE 104', 'Discrete Mathematics', 3, 0, 3, 'First', 2),
  buildDcpetCourse('CMPE 201', 'Data Structures and Algorithms', 0, 6, 2, 'First', 2),
  buildDcpetCourse('CMPE-PC1', 'CPE Professional Course 1', 2, 3, 3, 'First', 2),
  buildDcpetCourse('CPET 201', '2D Animation', 0, 6, 2, 'First', 2),
  buildDcpetCourse('ECEN 011', 'Fundamentals of Electronic Circuits', 3, 3, 4, 'First', 2),
  buildDcpetCourse('ELEN 012', 'Fundamentals of Electrical Circuits', 3, 3, 4, 'First', 2),
  buildDcpetCourse('GEED 032', 'Filipinolohiya at Pambansang Kaunlaran', 3, 0, 3, 'First', 2),
  buildDcpetCourse('PATHFIT 3', 'Physical Activity Towards Health and Fitness 3', 2, 0, 2, 'First', 2),

  // Second Year - Second Semester
  buildDcpetCourse('CMPE 202', 'Operating Systems', 3, 0, 3, 'Second', 2),
  buildDcpetCourse('CMPE 304', 'Logic Circuits and Design', 3, 3, 4, 'Second', 2),
  buildDcpetCourse('CMPE 306', 'Fundamentals of Mixed Signals and Sensors', 3, 0, 3, 'Second', 2),
  buildDcpetCourse('CMPE 401', 'Database Management Systems', 0, 6, 2, 'Second', 2),
  buildDcpetCourse('CMPE-PC2', 'CPE Professional Course 2', 2, 3, 3, 'Second', 2),
  buildDcpetCourse('CPET 202', 'Computer Programming (JAVA)', 0, 6, 2, 'Second', 2),
  buildDcpetCourse('GEED 008', 'Ethics/Etika', 3, 0, 3, 'Second', 2),
  buildDcpetCourse('PATHFIT 4', 'Physical Activity Towards Health and Fitness 4', 2, 0, 2, 'Second', 2),
  buildDcpetCourse('STAT 012', 'Engineering Data Analysis', 3, 0, 3, 'Second', 2),

  // Second Year - Summer Semester
  buildDcpetCourse('CPET 203', 'Practicum 1 (300 hours)', 1, 6, 3, 'Summer', 2),

  // Third Year - First Semester
  buildDcpetCourse('CMPE 303', 'Computer Engineering Drafting and Design', 0, 3, 1, 'First', 3),
  buildDcpetCourse('CMPE 305', 'Data and Digital Communications', 3, 3, 4, 'First', 3),
  buildDcpetCourse('CMPE 308', 'CPE Laws and Professional Practice', 2, 0, 2, 'First', 3),
  buildDcpetCourse('CMPE 311', 'Microprocessors', 3, 3, 4, 'First', 3),
  buildDcpetCourse('CMPE-PC3', 'CPE Professional Course 3', 2, 3, 3, 'First', 3),
  buildDcpetCourse('CPET 301', 'CPET Project Development 1', 0, 6, 2, 'First', 3),
  buildDcpetCourse('CPET 302', 'Database Management System 2', 0, 6, 2, 'First', 3),
  buildDcpetCourse('ENGL 012', 'Technical Communication', 3, 0, 3, 'First', 3),

  // Third Year - Second Semester
  buildDcpetCourse('CPET 303', 'Practicum 2 (300 hours)', 1, 6, 3, 'Second', 3),
  buildDcpetCourse('CPET 304', 'Seminars on Issues and Trends in CPET', 0, 6, 2, 'Second', 3),
  buildDcpetCourse('CPET 305', 'CPET Project Development 2', 0, 6, 2, 'Second', 3),
  buildDcpetCourse('ENSC 029', 'Technopreneurship 101', 3, 0, 3, 'Second', 3),
];
