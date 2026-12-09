export interface DiplomaProgramCatalogItem {
  program: string;
  department: string;
}

export const diplomaProgramCatalog: DiplomaProgramCatalogItem[] = [
  {
    program: 'Diploma in Computer Engineering Technology',
    department: 'Department Of Computer And Electronics Engineering Technology',
  },
  {
    program: 'Diploma in Computer Engineering',
    department: 'Computer Engineering Department',
  },
  {
    program: 'Diploma in Electronics Engineering',
    department: 'Electronics Engineering Department',
  },
  {
    program: 'Diploma in Mechanical Engineering Technology',
    department: 'Mechanical Engineering Department',
  },
  {
    program: 'Diploma in Mechanical Engineering',
    department: 'Mechanical Engineering Department',
  },
  {
    program: 'Diploma in Electrical Engineering Technology',
    department: 'Electrical Engineering Department',
  },
  {
    program: 'Diploma in Electrical Engineering',
    department: 'Electrical Engineering Department',
  },
  {
    program: 'Diploma in Office Management Technology',
    department: 'Office Management Technology Department',
  },
  {
    program: 'Diploma in Information Technology',
    department: 'Information Technology Department',
  },
];

export const getCatalogPrograms = () => diplomaProgramCatalog.map(item => item.program);

export const getCatalogDepartments = () => Array.from(new Set(diplomaProgramCatalog.map(item => item.department)));

export const getCatalogDepartmentsForProgram = (program: string) =>
  diplomaProgramCatalog
    .filter(item => item.program === program)
    .map(item => item.department);
