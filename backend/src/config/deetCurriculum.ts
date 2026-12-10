import type { DmetCourseSeedItem } from './dmetCurriculum';

export const DEET_PROGRAM = 'Diploma in Electrical Engineering Technology';
export const DEET_DEPARTMENT = 'Electrical Engineering Department';
export const DEET_ACADEMIC_YEAR = '2026-2027';

const buildDeetCourse = (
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
  academicYear: DEET_ACADEMIC_YEAR,
  program: DEET_PROGRAM,
  department: DEET_DEPARTMENT,
  maxStudents: 40,
  enrolledStudents: 0,
  requiresNightSection: false,
  isActive: true,
});

export const DEET_CURRICULUM_COURSES: DmetCourseSeedItem[] = [
  // First Year - First Semester
  buildDeetCourse('CHEM 015', 'Chemistry for Engineers', 3, 3, 4, 'First', 1),
  buildDeetCourse('EETE 101', 'Basic Electrical Instruments', 0, 6, 2, 'First', 1),
  buildDeetCourse('EETE 102', 'Philippine Electrical Code', 3, 0, 3, 'First', 1),
  buildDeetCourse('ENSC 013', 'Engineering Drawing', 0, 6, 2, 'First', 1),
  buildDeetCourse('GEED 005', 'Purposive Communication/Malayuning Komunikasyon', 3, 0, 3, 'First', 1),
  buildDeetCourse('GEED 008', 'Ethics/Etika', 3, 0, 3, 'First', 1),
  buildDeetCourse('MATH 101', 'Calculus 1', 3, 0, 3, 'First', 1),
  buildDeetCourse('NSTP 001', 'National Service Training Program 1', 3, 0, 3, 'First', 1),
  buildDeetCourse('PATHFIT 1', 'Physical Activity Towards Health and Fitness 1', 2, 0, 2, 'First', 1),

  // First Year - Second Semester
  buildDeetCourse('EETE 103', 'Electrical Motors and Transformer Rewinding', 0, 6, 2, 'Second', 1),
  buildDeetCourse('EETE 104', 'Preventive Maintenance for Electrical Engineering Technology', 0, 3, 1, 'Second', 1),
  buildDeetCourse('ELEN 101', 'EE Shop Practice and Electrical Code', 0, 6, 2, 'Second', 1),
  buildDeetCourse('ENGL 012', 'Technical Communication', 3, 0, 3, 'Second', 1),
  buildDeetCourse('ENSC 014', 'Computer-Aided Drafting', 0, 3, 1, 'Second', 1),
  buildDeetCourse('ENSC 030', 'Basic Occupational Safety and Health', 3, 0, 3, 'Second', 1),
  buildDeetCourse('MATH 103', 'Calculus 2', 3, 0, 3, 'Second', 1),
  buildDeetCourse('NSTP 002', 'National Service Training Program 2', 3, 0, 3, 'Second', 1),
  buildDeetCourse('PATHFIT 2', 'Physical Activity Towards Health and Fitness 2', 2, 0, 2, 'Second', 1),
  buildDeetCourse('PHYS 013', 'Physics for Engineers (Calculus-based)', 3, 3, 4, 'Second', 1),

  // Second Year - First Semester
  buildDeetCourse('CMPE 012', 'Computer Programming', 0, 6, 2, 'First', 2),
  buildDeetCourse('ECEN 015', 'Electromagnetics', 3, 0, 3, 'First', 2),
  buildDeetCourse('EETE 201', 'Design, Layout and Estimates', 0, 6, 2, 'First', 2),
  buildDeetCourse('ELEN 201', 'Electrical Circuits 1', 3, 3, 4, 'First', 2),
  buildDeetCourse('ELEN 205', 'EE Laws, Codes and Professional Ethics', 2, 0, 2, 'First', 2),
  buildDeetCourse('ENSC 018', 'Engineering Mechanics', 3, 0, 3, 'First', 2),
  buildDeetCourse('MATH 209', 'Differential Equations', 3, 0, 3, 'First', 2),
  buildDeetCourse('PATHFIT 3', 'Physical Activity Towards Health and Fitness 3', 2, 0, 2, 'First', 2),
  buildDeetCourse('STAT 012', 'Engineering Data Analysis', 3, 0, 3, 'First', 2),

  // Second Year - Second Semester
  buildDeetCourse('ECEN 012', 'Electronic Circuits: Devices and Analysis', 3, 3, 4, 'Second', 2),
  buildDeetCourse('EETE 202', 'EE Technology Project Development 1', 0, 6, 2, 'Second', 2),
  buildDeetCourse('EETE 204', 'Photovoltaic (PV) Installation Design and Maintenance', 0, 6, 2, 'Second', 2),
  buildDeetCourse('ELEN 204', 'Electrical Circuits 2', 3, 3, 4, 'Second', 2),
  buildDeetCourse('ELEN 304', 'Electrical Standards and Practices', 0, 3, 1, 'Second', 2),
  buildDeetCourse('ENSC 021', 'Fundamentals of Deformable Bodies', 2, 0, 2, 'Second', 2),
  buildDeetCourse('ENSC 023', 'Engineering Economics', 3, 0, 3, 'Second', 2),
  buildDeetCourse('GEED 032', 'Filipinolohiya at Pambansang Kaunlaran', 3, 0, 3, 'Second', 2),
  buildDeetCourse('PATHFIT 4', 'Physical Activity Towards Health and Fitness 4', 2, 0, 2, 'Second', 2),

  // Second Year - Summer Semester
  buildDeetCourse('EETE 203', 'Practicum 1 (300 hours)', 1, 6, 3, 'Summer', 2),

  // Third Year - First Semester
  buildDeetCourse('ECEN 013', 'Industrial Electronics', 3, 3, 4, 'First', 3),
  buildDeetCourse('EETE 301', 'Illumination Engineering Design', 2, 3, 3, 'First', 3),
  buildDeetCourse('EETE 302', 'Electrical Engineering Technology Project Development 2', 0, 6, 2, 'First', 3),
  buildDeetCourse('ELEN 202', 'Mechatronics', 2, 3, 3, 'First', 3),
  buildDeetCourse('ELEN 303', 'Electrical Apparatus and Devices', 2, 3, 3, 'First', 3),
  buildDeetCourse('ELEN 411', 'Management of Engineering Projects', 3, 0, 3, 'First', 3),
  buildDeetCourse('ENSC 026', 'Environmental Science and Engineering', 2, 0, 2, 'First', 3),
  buildDeetCourse('ENSC 028', 'Materials Science and Engineering', 2, 0, 2, 'First', 3),
  buildDeetCourse('ENSC 029', 'Technopreneurship 101', 3, 0, 3, 'First', 3),

  // Third Year - Second Semester
  buildDeetCourse('EETE 303', 'Practicum 2 (300 hours)', 1, 6, 3, 'Second', 3),
  buildDeetCourse('EETE 304', 'Seminars on Issues and Trends in EET', 0, 6, 2, 'Second', 3),
];
