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
  semester: 'First' | 'Second' | 'Summer'
): DmetCourseSeedItem => ({
  code,
  name,
  credits,
  lectureHours,
  laboratoryHours,
  contactHours: lectureHours + laboratoryHours,
  semester,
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
  buildDeetCourse('CHEM 015', 'Chemistry for Engineers', 3, 3, 4, 'First'),
  buildDeetCourse('EETE 101', 'Basic Electrical Instruments', 0, 6, 2, 'First'),
  buildDeetCourse('EETE 102', 'Philippine Electrical Code', 3, 0, 3, 'First'),
  buildDeetCourse('ENSC 013', 'Engineering Drawing', 0, 6, 2, 'First'),
  buildDeetCourse('GEED 005', 'Purposive Communication/Malayuning Komunikasyon', 3, 0, 3, 'First'),
  buildDeetCourse('GEED 008', 'Ethics/Etika', 3, 0, 3, 'First'),
  buildDeetCourse('MATH 101', 'Calculus 1', 3, 0, 3, 'First'),
  buildDeetCourse('NSTP 001', 'National Service Training Program 1', 3, 0, 3, 'First'),
  buildDeetCourse('PATHFIT 1', 'Physical Activity Towards Health and Fitness 1', 2, 0, 2, 'First'),

  // First Year - Second Semester
  buildDeetCourse('EETE 103', 'Electrical Motors and Transformer Rewinding', 0, 6, 2, 'Second'),
  buildDeetCourse('EETE 104', 'Preventive Maintenance for Electrical Engineering Technology', 0, 3, 1, 'Second'),
  buildDeetCourse('ELEN 101', 'EE Shop Practice and Electrical Code', 0, 6, 2, 'Second'),
  buildDeetCourse('ENGL 012', 'Technical Communication', 3, 0, 3, 'Second'),
  buildDeetCourse('ENSC 014', 'Computer-Aided Drafting', 0, 3, 1, 'Second'),
  buildDeetCourse('ENSC 030', 'Basic Occupational Safety and Health', 3, 0, 3, 'Second'),
  buildDeetCourse('MATH 103', 'Calculus 2', 3, 0, 3, 'Second'),
  buildDeetCourse('NSTP 002', 'National Service Training Program 2', 3, 0, 3, 'Second'),
  buildDeetCourse('PATHFIT 2', 'Physical Activity Towards Health and Fitness 2', 2, 0, 2, 'Second'),
  buildDeetCourse('PHYS 013', 'Physics for Engineers (Calculus-based)', 3, 3, 4, 'Second'),

  // Second Year - First Semester
  buildDeetCourse('CMPE 012', 'Computer Programming', 0, 6, 2, 'First'),
  buildDeetCourse('ECEN 015', 'Electromagnetics', 3, 0, 3, 'First'),
  buildDeetCourse('EETE 201', 'Design, Layout and Estimates', 0, 6, 2, 'First'),
  buildDeetCourse('ELEN 201', 'Electrical Circuits 1', 3, 3, 4, 'First'),
  buildDeetCourse('ELEN 205', 'EE Laws, Codes and Professional Ethics', 2, 0, 2, 'First'),
  buildDeetCourse('ENSC 018', 'Engineering Mechanics', 3, 0, 3, 'First'),
  buildDeetCourse('MATH 209', 'Differential Equations', 3, 0, 3, 'First'),
  buildDeetCourse('PATHFIT 3', 'Physical Activity Towards Health and Fitness 3', 2, 0, 2, 'First'),
  buildDeetCourse('STAT 012', 'Engineering Data Analysis', 3, 0, 3, 'First'),

  // Second Year - Second Semester
  buildDeetCourse('ECEN 012', 'Electronic Circuits: Devices and Analysis', 3, 3, 4, 'Second'),
  buildDeetCourse('EETE 202', 'EE Technology Project Development 1', 0, 6, 2, 'Second'),
  buildDeetCourse('EETE 204', 'Photovoltaic (PV) Installation Design and Maintenance', 0, 6, 2, 'Second'),
  buildDeetCourse('ELEN 204', 'Electrical Circuits 2', 3, 3, 4, 'Second'),
  buildDeetCourse('ELEN 304', 'Electrical Standards and Practices', 0, 3, 1, 'Second'),
  buildDeetCourse('ENSC 021', 'Fundamentals of Deformable Bodies', 2, 0, 2, 'Second'),
  buildDeetCourse('ENSC 023', 'Engineering Economics', 3, 0, 3, 'Second'),
  buildDeetCourse('GEED 032', 'Filipinolohiya at Pambansang Kaunlaran', 3, 0, 3, 'Second'),
  buildDeetCourse('PATHFIT 4', 'Physical Activity Towards Health and Fitness 4', 2, 0, 2, 'Second'),

  // Second Year - Summer Semester
  buildDeetCourse('EETE 203', 'Practicum 1 (300 hours)', 1, 6, 3, 'Summer'),

  // Third Year - First Semester
  buildDeetCourse('ECEN 013', 'Industrial Electronics', 3, 3, 4, 'First'),
  buildDeetCourse('EETE 301', 'Illumination Engineering Design', 2, 3, 3, 'First'),
  buildDeetCourse('EETE 302', 'Electrical Engineering Technology Project Development 2', 0, 6, 2, 'First'),
  buildDeetCourse('ELEN 202', 'Mechatronics', 2, 3, 3, 'First'),
  buildDeetCourse('ELEN 303', 'Electrical Apparatus and Devices', 2, 3, 3, 'First'),
  buildDeetCourse('ELEN 411', 'Management of Engineering Projects', 3, 0, 3, 'First'),
  buildDeetCourse('ENSC 026', 'Environmental Science and Engineering', 2, 0, 2, 'First'),
  buildDeetCourse('ENSC 028', 'Materials Science and Engineering', 2, 0, 2, 'First'),
  buildDeetCourse('ENSC 029', 'Technopreneurship 101', 3, 0, 3, 'First'),

  // Third Year - Second Semester
  buildDeetCourse('EETE 303', 'Practicum 2 (300 hours)', 1, 6, 3, 'Second'),
  buildDeetCourse('EETE 304', 'Seminars on Issues and Trends in EET', 0, 6, 2, 'Second'),
];
