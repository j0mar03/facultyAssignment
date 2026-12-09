export interface DmetCourseSeedItem {
  code: string;
  name: string;
  credits: number;
  lectureHours: number;
  laboratoryHours: number;
  contactHours: number;
  semester: 'First' | 'Second' | 'Summer';
  academicYear: string;
  program: string;
  department: string;
  maxStudents: number;
  enrolledStudents: number;
  requiresNightSection: boolean;
  isActive: boolean;
}

export const DMET_PROGRAM = 'Diploma in Mechanical Engineering Technology';
export const DMET_DEPARTMENT = 'Mechanical Engineering Department';
export const DMET_ACADEMIC_YEAR = '2026-2027';

const buildDmetCourse = (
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
  academicYear: DMET_ACADEMIC_YEAR,
  program: DMET_PROGRAM,
  department: DMET_DEPARTMENT,
  maxStudents: 40,
  enrolledStudents: 0,
  requiresNightSection: false,
  isActive: true,
});

export const DMET_CURRICULUM_COURSES: DmetCourseSeedItem[] = [
  // First Year - First Semester
  buildDmetCourse('CHEM 015', 'Chemistry for Engineers', 3, 3, 4, 'First'),
  buildDmetCourse('ENSC 013', 'Engineering Drawing', 0, 6, 2, 'First'),
  buildDmetCourse('GEED 008', 'Ethics/Etika', 3, 0, 3, 'First'),
  buildDmetCourse('MATH 101', 'Calculus 1', 3, 0, 3, 'First'),
  buildDmetCourse('MEEN 101', 'Mechanical Engineering Orientation', 1, 0, 1, 'First'),
  buildDmetCourse('MEEN 202', 'Workshop Theory and Practice', 0, 6, 2, 'First'),
  buildDmetCourse('METE 101', 'Basic Automotive', 0, 6, 2, 'First'),
  buildDmetCourse('PATHFIT 1', 'Physical Activity Towards Health and Fitness 1', 2, 0, 2, 'First'),
  buildDmetCourse('NSTP 001', 'National Service Training Program 1', 3, 0, 3, 'First'),
  buildDmetCourse('MEEN 414', 'ME Laws, Ethics, Contracts, Codes and Standards', 2, 0, 2, 'First'),

  // First Year - Second Semester
  buildDmetCourse('ENGL 012', 'Technical Communication', 3, 0, 3, 'Second'),
  buildDmetCourse('ENSC 014', 'Computer-Aided Drafting', 0, 3, 1, 'Second'),
  buildDmetCourse('MATH 103', 'Calculus 2', 3, 0, 3, 'Second'),
  buildDmetCourse('ENSC 030', 'Basic Occupational Safety and Health', 3, 0, 3, 'Second'),
  buildDmetCourse('MEEN 205', 'Machine Shop Theory', 0, 6, 2, 'Second'),
  buildDmetCourse('METE 103', 'RAC Servicing 1', 0, 3, 1, 'Second'),
  buildDmetCourse('METE 102', 'Advanced Automotive', 0, 6, 2, 'Second'),
  buildDmetCourse('PATHFIT 2', 'Physical Activity Towards Health and Fitness 2', 2, 0, 2, 'Second'),
  buildDmetCourse('NSTP 002', 'National Service Training Program 2', 3, 0, 3, 'Second'),
  buildDmetCourse('PHYS 013', 'Physics for Engineers (Calculus-based)', 3, 3, 4, 'Second'),

  // Second Year - First Semester
  buildDmetCourse('ENSC 016', 'Statics of Rigid Bodies', 3, 0, 3, 'First'),
  buildDmetCourse('GEED 032', 'Filipinolohiya at Pambansang Kaunlaran', 3, 0, 3, 'First'),
  buildDmetCourse('MATH 209', 'Differential Equations', 3, 0, 3, 'First'),
  buildDmetCourse('MEEN 201', 'Thermodynamics 1', 2, 3, 3, 'First'),
  buildDmetCourse('PATHFIT 3', 'Physical Activity Towards Health and Fitness 3', 2, 0, 2, 'First'),
  buildDmetCourse('ELEN 016', 'Basic Electrical Engineering', 2, 3, 3, 'First'),
  buildDmetCourse('CMPE 011', 'Computer Fundamentals and Programming', 0, 6, 2, 'First'),
  buildDmetCourse('METE 202', 'Auto Engine Rebuilding 1', 0, 6, 2, 'First'),
  buildDmetCourse('METE 201', 'CAD/CAM Operation 1 (2D)', 0, 3, 1, 'First'),
  buildDmetCourse('METE 203', 'RAC Servicing 2 (NC II)', 0, 3, 1, 'First'),

  // Second Year - Second Semester
  buildDmetCourse('ENSC 017', 'Dynamics of Rigid Bodies', 2, 0, 2, 'Second'),
  buildDmetCourse('METE 204', 'Preventive Maintenance for ME', 0, 3, 1, 'Second'),
  buildDmetCourse('METE 208', 'MET Project Development 1', 0, 6, 2, 'Second'),
  buildDmetCourse('PATHFIT 4', 'Physical Activity Towards Health and Fitness 4', 2, 0, 2, 'Second'),
  buildDmetCourse('STAT 012', 'Engineering Data Analysis', 3, 0, 3, 'Second'),
  buildDmetCourse('METE 207', 'Auto Engine Rebuilding 2 (NC II)', 0, 6, 2, 'Second'),
  buildDmetCourse('ECEN 016', 'Basic Electronics', 2, 3, 3, 'Second'),
  buildDmetCourse('METE 205', 'CAD/CAM Operation 2 3D (NC III)', 0, 3, 1, 'Second'),
  buildDmetCourse('METE 206', 'Shielded Metal Arc Welding 1', 0, 6, 2, 'Second'),
  buildDmetCourse('MEEN 204', 'Thermodynamics 2', 2, 3, 3, 'Second'),

  // Second Year - Summer Semester
  buildDmetCourse('METE 209', 'Practicum 1 (300 hours)', 1, 6, 3, 'Summer'),

  // Third Year - First Semester
  buildDmetCourse('ENSC 024', 'Engineering Management', 2, 0, 2, 'First'),
  buildDmetCourse('ENSC 029', 'Technopreneurship 101', 3, 0, 3, 'First'),
  buildDmetCourse('GEED 005', 'Purposive Communication/Malayuning Komunikasyon', 3, 0, 3, 'First'),
  buildDmetCourse('MEEN 301', 'DC and AC Machinery', 2, 3, 3, 'First'),
  buildDmetCourse('METE 301', 'Fundamentals of Driving and Practice', 0, 3, 1, 'First'),
  buildDmetCourse('METE 302', 'MET Project Development 2', 0, 6, 2, 'First'),
  buildDmetCourse('METE 303', 'Gas Metal Arc Welding', 0, 6, 2, 'First'),
  buildDmetCourse('METE 304', 'Shielded Metal Arc Welding 2', 0, 6, 2, 'First'),
  buildDmetCourse('METE 305', 'Combustion Engineering', 3, 0, 3, 'First'),

  // Third Year - Second Semester
  buildDmetCourse('METE 307', 'Practicum 2 (300 hours)', 1, 6, 3, 'Second'),
  buildDmetCourse('METE 306', 'Seminars on Issues and Trends in MET', 0, 6, 2, 'Second'),
];
