export interface RequiredSubjectTemplate {
  code: string;
  name: string;
  lectureHours: number;
  laboratoryHours: number;
  contactHours: number;
  credits: number;
  yearLevel: 'First Year' | 'Second Year' | 'Third Year';
  sections: string[];
  defaultSplitHours?: number[];
}

export const DCPET_PROGRAM = 'Diploma in Computer Engineering Technology';
export const DCPET_DEPARTMENT = 'Department Of Computer And Electronics Engineering Technology';

export const DCPET_SECOND_SEMESTER_SUBJECTS: RequiredSubjectTemplate[] = [
  // First Year
  {
    code: 'CMPE 103',
    name: 'Object Oriented Programming',
    lectureHours: 0,
    laboratoryHours: 6,
    contactHours: 6,
    credits: 2,
    yearLevel: 'First Year',
    sections: ['DCPET 1-1', 'DCPET 1-2', 'DCPET 1-3'],
  },
  {
    code: 'CPET 101',
    name: 'Visual Graphic Design',
    lectureHours: 0,
    laboratoryHours: 6,
    contactHours: 6,
    credits: 2,
    yearLevel: 'First Year',
    sections: ['DCPET 1-1', 'DCPET 1-2', 'DCPET 1-3'],
    defaultSplitHours: [3, 3],
  },
  {
    code: 'CPET 103',
    name: 'Web Technology and Programming 2',
    lectureHours: 2,
    laboratoryHours: 3,
    contactHours: 5,
    credits: 3,
    yearLevel: 'First Year',
    sections: ['DCPET 1-1', 'DCPET 1-2', 'DCPET 1-3'],
  },
  {
    code: 'ENSC 014',
    name: 'Computer-Aided Drafting',
    lectureHours: 0,
    laboratoryHours: 3,
    contactHours: 3,
    credits: 1,
    yearLevel: 'First Year',
    sections: ['DCPET 1-1', 'DCPET 1-2', 'DCPET 1-3'],
  },

  // Second Year
  {
    code: 'CMPE 202',
    name: 'Operating Systems',
    lectureHours: 3,
    laboratoryHours: 0,
    contactHours: 3,
    credits: 3,
    yearLevel: 'Second Year',
    sections: ['DCPET 2-1', 'DCPET 2-2', 'DCPET 2-3'],
  },
  {
    code: 'CMPE 304',
    name: 'Logic Circuits and Design',
    lectureHours: 3,
    laboratoryHours: 3,
    contactHours: 6,
    credits: 4,
    yearLevel: 'Second Year',
    sections: ['DCPET 2-1', 'DCPET 2-2', 'DCPET 2-3'],
    defaultSplitHours: [3, 3],
  },
  {
    code: 'CMPE 306',
    name: 'Fundamentals of Mixed Signals and Sensors',
    lectureHours: 3,
    laboratoryHours: 0,
    contactHours: 3,
    credits: 3,
    yearLevel: 'Second Year',
    sections: ['DCPET 2-1', 'DCPET 2-2', 'DCPET 2-3'],
  },
  {
    code: 'CMPE 401',
    name: 'Database Management Systems',
    lectureHours: 0,
    laboratoryHours: 6,
    contactHours: 6,
    credits: 2,
    yearLevel: 'Second Year',
    sections: ['DCPET 2-1', 'DCPET 2-2', 'DCPET 2-3'],
  },
  {
    code: 'CMPE-PC2',
    name: 'CPE Professional Course 2',
    lectureHours: 2,
    laboratoryHours: 3,
    contactHours: 5,
    credits: 3,
    yearLevel: 'Second Year',
    sections: ['DCPET 2-1', 'DCPET 2-2', 'DCPET 2-3'],
  },
  {
    code: 'CPET 202',
    name: 'Computer Programming (JAVA)',
    lectureHours: 0,
    laboratoryHours: 6,
    contactHours: 6,
    credits: 2,
    yearLevel: 'Second Year',
    sections: ['DCPET 2-1', 'DCPET 2-2', 'DCPET 2-3'],
  },

  // Third Year
  {
    code: 'CPET 303',
    name: 'Practicum 2 (300 hours)',
    lectureHours: 1,
    laboratoryHours: 6,
    contactHours: 7,
    credits: 3,
    yearLevel: 'Third Year',
    sections: ['DCPET 3-1', 'DCPET 3-2', 'DCPET 3-3'],
    defaultSplitHours: [3, 4],
  },
  {
    code: 'CPET 304',
    name: 'Seminars on Issues and Trends in CpET',
    lectureHours: 0,
    laboratoryHours: 6,
    contactHours: 6,
    credits: 2,
    yearLevel: 'Third Year',
    sections: ['DCPET 3-1', 'DCPET 3-2', 'DCPET 3-3'],
    defaultSplitHours: [3, 3],
  },
  {
    code: 'CPET 305',
    name: 'CpET Project Development 2',
    lectureHours: 0,
    laboratoryHours: 6,
    contactHours: 6,
    credits: 2,
    yearLevel: 'Third Year',
    sections: ['DCPET 3-1', 'DCPET 3-2', 'DCPET 3-3'],
    defaultSplitHours: [3, 3],
  },
  {
    code: 'ENSC 029',
    name: 'Technopreneurship 101',
    lectureHours: 3,
    laboratoryHours: 0,
    contactHours: 3,
    credits: 3,
    yearLevel: 'Third Year',
    sections: ['DCPET 3-1', 'DCPET 3-2', 'DCPET 3-3'],
  },
];
