export interface ScopedUser {
  id: string;
  email: string;
  role: string;
  department?: string | null;
  managedDepartments?: string[] | null;
  managedPrograms?: string[] | null;
}

const normalizeLabel = (value?: string | null) =>
  (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const PROGRAM_ALIASES: Record<string, string[]> = {
  dcpet: ['DCPET', 'Diploma in Computer Engineering Technology', 'Diploma in Computer Engineering'],
  decet: ['DECET', 'Diploma in Electronics Engineering Technology', 'Diploma in Electronics Engineering'],
  dmet: ['DMET', 'DEMET', 'Diploma in Mechanical Engineering Technology', 'Diploma in Mechanical Engineering', 'Department in Mechanical Engineering Technology'],
  deet: ['DEET', 'Diploma in Electrical Engineering Technology', 'Diploma in Electrical Engineering'],
  domt: ['DOMT', 'Diploma in Office Management Technology'],
  dit: ['DIT', 'Diploma in Information Technology'],
};

const DEPARTMENT_ALIASES: Record<string, string[]> = {
  dceet: [
    'Department Of Computer And Electronics Engineering Technology',
    'Computer Engineering',
    'Computer Engineering Department',
    'Electronics Engineering Department',
    'Electronics Communication Engineer',
    'Electronics Communication Engineering',
    'DCPET',
    'DECET',
  ],
  domt: ['Office Management Technology Department', 'DOMT'],
  dit: ['Information Technology Department', 'DIT'],
  dmet: [
    'Mechanical Engineering Department',
    'Department in Mechanical Engineering Technology',
    'Department of Mechanical Engineering Technology',
    'DMET',
    'DEMET',
  ],
  deet: [
    'Electrical Engineering Department',
    'Department in Electrical Engineering Technology',
    'Department of Electrical Engineering Technology',
    'Diploma in Electrical Engineering Technology',
    'DEET',
  ],
};

const getCanonicalDepartment = (value?: string | null) => {
  if (!value) return '';
  const normalizedValue = normalizeLabel(value);
  for (const [canonical, aliases] of Object.entries(DEPARTMENT_ALIASES)) {
    if (
      normalizedValue === canonical ||
      aliases.some(alias => normalizeLabel(alias) === normalizedValue)
    ) {
      return canonical;
    }
  }
  return normalizedValue;
};

const getCanonicalProgram = (value?: string | null) => {
  if (!value) return '';
  const normalizedValue = normalizeLabel(value);
  const aliasEntries = Object.entries(PROGRAM_ALIASES);

  // Check for exact matches or acronym prefixes
  for (const [canonical, aliases] of aliasEntries) {
    const normalizedCanonical = canonical.toLowerCase();
    
    // Check if the value is the canonical acronym or starts with it followed by a space (e.g., "DCPET 1-1")
    if (normalizedValue === normalizedCanonical || normalizedValue.startsWith(normalizedCanonical + ' ')) {
      return canonical;
    }

    // Check aliases
    for (const alias of aliases) {
      const normalizedAlias = normalizeLabel(alias).replace(/\btechnology\b/g, '').trim();
      const currentNormalizedValue = normalizedValue.replace(/\btechnology\b/g, '').trim();
      
      if (normalizedAlias === currentNormalizedValue || currentNormalizedValue.startsWith(normalizedAlias + ' ')) {
        return canonical;
      }
      
      // Also check if the acronym (e.g. DCPET) is an alias and matches
      const normalizedAliasPure = normalizeLabel(alias);
      if (normalizedValue === normalizedAliasPure || normalizedValue.startsWith(normalizedAliasPure + ' ')) {
        return canonical;
      }
    }
  }

  return normalizedValue.replace(/\btechnology\b/g, '').trim();
};

export const getManagedDepartments = (user?: ScopedUser): string[] => {
  if (!user) return [];
  if (Array.isArray(user.managedDepartments) && user.managedDepartments.length > 0) {
    return user.managedDepartments;
  }
  if (user.role === 'Chair' && user.department) {
    return [user.department];
  }
  return [];
};

export const getManagedPrograms = (user?: ScopedUser): string[] => {
  if (!user) return [];
  return Array.isArray(user.managedPrograms) ? user.managedPrograms : [];
};

export const isScopedChair = (user?: ScopedUser): boolean =>
  !!user && user.role === 'Chair';

export const canAccessDepartment = (user: ScopedUser | undefined, department?: string | null): boolean => {
  if (!isScopedChair(user)) return true;
  if (!department) return false;
  const managedDepts = getManagedDepartments(user);
  const normalizedDept = normalizeLabel(department);
  const canonicalDept = getCanonicalDepartment(department);
  return managedDepts.some(dept => {
    if (normalizeLabel(dept) === normalizedDept) return true;
    return canonicalDept !== '' && getCanonicalDepartment(dept) === canonicalDept;
  });
};

export const canAccessProgram = (user: ScopedUser | undefined, program?: string | null): boolean => {
  if (!isScopedChair(user)) return true;
  if (!program) return false;
  const programs = getManagedPrograms(user);
  if (programs.length === 0) return false;
  const normalizedProgram = getCanonicalProgram(program);
  return programs.some(item => getCanonicalProgram(item) === normalizedProgram);
};

export const canAccessFaculty = (
  user: ScopedUser | undefined,
  faculty?: { department?: string | null; secondaryDepartments?: string[] | null } | null
): boolean => {
  if (!isScopedChair(user)) return true;
  if (!faculty) return false;
  if (canAccessDepartment(user, faculty.department)) return true;
  if (Array.isArray(faculty.secondaryDepartments)) {
    return faculty.secondaryDepartments.some(dept => canAccessDepartment(user, dept));
  }
  return false;
};
