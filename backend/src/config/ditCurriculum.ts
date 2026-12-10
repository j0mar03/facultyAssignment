import type { DmetCourseSeedItem } from './dmetCurriculum';

export const DIT_PROGRAM = 'Diploma in Information Technology';
export const DIT_DEPARTMENT = 'Information Technology Department';
export const DIT_ACADEMIC_YEAR = '2026-2027';

const buildDitCourse = (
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
  academicYear: DIT_ACADEMIC_YEAR,
  program: DIT_PROGRAM,
  department: DIT_DEPARTMENT,
  maxStudents: 40,
  enrolledStudents: 0,
  requiresNightSection: false,
  isActive: true,
});

export const DIT_CURRICULUM_COURSES: DmetCourseSeedItem[] = [
  // First Year - First Semester
  buildDitCourse('COMP 001', 'Introduction to Computing', 2, 3, 3, 'First', 1),
  buildDitCourse('COMP 002', 'Computer Programming 1', 2, 3, 3, 'First', 1),
  buildDitCourse('GEED 004', 'Mathematics in the Modern World/ Matematika sa Makabagong Daigdig', 3, 0, 3, 'First', 1),
  buildDitCourse('GEED 005', 'Purposive Communication/ Malayuning Komunikasyon', 3, 0, 3, 'First', 1),
  buildDitCourse('ITEC 101', 'Keyboarding and Documents Processing with Laboratory', 2, 3, 3, 'First', 1),
  buildDitCourse('ITEC 102', 'Basic Computer Hardware Servicing', 2, 3, 3, 'First', 1),
  buildDitCourse('NSTP 001', 'National Service Training Program 1', 3, 0, 3, 'First', 1),
  buildDitCourse('PATHFIT 1', 'Physical Activity Towards Health and Fitness 1', 2, 0, 2, 'First', 1),

  // First Year - Second Semester
  buildDitCourse('COMP 003', 'Computer Programming 2', 2, 3, 3, 'Second', 1),
  buildDitCourse('COMP 004', 'Discrete Structures 1', 3, 0, 3, 'Second', 1),
  buildDitCourse('COMP 024', 'Technopreneurship', 3, 0, 3, 'Second', 1),
  buildDitCourse('GEED 001', 'Understanding the Self/ Pag-unawa sa Sarili', 3, 0, 3, 'Second', 1),
  buildDitCourse('GEED 007', 'Science, Technology and Society/ Agham, Teknolohiya, at Lipunan', 3, 0, 3, 'Second', 1),
  buildDitCourse('ITEC 103', 'Hardware/ Software Installation and Maintenance', 2, 3, 3, 'Second', 1),
  buildDitCourse('ITEC 104', 'Basic Electronics', 0, 6, 2, 'Second', 1),
  buildDitCourse('NSTP 002', 'National Service Training Program 2', 3, 0, 3, 'Second', 1),
  buildDitCourse('PATHFIT 2', 'Physical Activity Towards Health and Fitness 2', 2, 0, 2, 'Second', 1),

  // Second Year - First Semester
  buildDitCourse('COMP 006', 'Data Structures and Algorithms', 2, 3, 3, 'First', 2),
  buildDitCourse('COMP 007', 'Operating Systems', 2, 3, 3, 'First', 2),
  buildDitCourse('COMP 008', 'Data Communications and Networking', 2, 3, 3, 'First', 2),
  buildDitCourse('COMP 023', 'Social and Professional Issues in Computing', 3, 0, 3, 'First', 2),
  buildDitCourse('INTE 201', 'Programming 3 (Structured Programming)', 2, 3, 3, 'First', 2),
  buildDitCourse('INTE 202', 'Integrative Programming and Technologies 1', 2, 3, 3, 'First', 2),
  buildDitCourse('PATHFIT 3', 'Physical Activity Towards Health and Fitness 3', 2, 0, 2, 'First', 2),

  // Second Year - Second Semester
  buildDitCourse('COMP 009', 'Object Oriented Programming', 2, 3, 3, 'Second', 2),
  buildDitCourse('COMP 010', 'Information Management', 2, 3, 3, 'Second', 2),
  buildDitCourse('COMP 012', 'Network Administration', 2, 3, 3, 'Second', 2),
  buildDitCourse('COMP 013', 'Human Computer Interaction', 3, 0, 3, 'Second', 2),
  buildDitCourse('COMP 014', 'Quantitative Methods with Modeling and Simulation', 3, 0, 3, 'Second', 2),
  buildDitCourse('COMP 016', 'Web Development', 2, 3, 3, 'Second', 2),
  buildDitCourse('COMP 030', 'Business Intelligence', 2, 3, 3, 'Second', 2),
  buildDitCourse('INTE 403', 'Systems Administration and Maintenance', 2, 3, 3, 'Second', 2),

  // Second Year - Summer Semester
  buildDitCourse('ITEC 201', 'Practicum 1 (Junior Programmer 1 / Junior Programmer 2 - 300 hours)', 1, 6, 3, 'Summer', 2),

  // Third Year - First Semester
  buildDitCourse('COMP 015', 'Fundamentals of Research', 3, 0, 3, 'First', 3),
  buildDitCourse('COMP 017', 'Multimedia', 2, 3, 3, 'First', 3),
  buildDitCourse('COMP 018', 'Database Administration', 2, 3, 3, 'First', 3),
  buildDitCourse('COMP 019', 'Applications Development and Emerging Technologies', 2, 3, 3, 'First', 3),
  buildDitCourse('COMP 025', 'Project Management', 2, 3, 3, 'First', 3),
  buildDitCourse('COMP 027', 'Mobile Application Development (SMP PLUS)', 2, 3, 3, 'First', 3),
  buildDitCourse('INTE 351', 'Systems Analysis and Design', 3, 0, 3, 'First', 3),
  buildDitCourse('ITEC 301', 'Advance Programming', 2, 3, 3, 'First', 3),

  // Third Year - Second Semester
  buildDitCourse('ITEC 302', 'Capstone', 2, 3, 3, 'Second', 3),
  buildDitCourse('ITEC 303', 'Practicum 2 (Computer Programming Specialist - 300 hours)', 1, 6, 3, 'Second', 3),
  buildDitCourse('ITEC 304', 'Seminar on Issues and Trends in Information Technology', 0, 6, 2, 'Second', 3),
];
