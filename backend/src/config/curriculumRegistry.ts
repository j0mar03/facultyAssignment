import { DMET_CURRICULUM_COURSES, DMET_PROGRAM, type DmetCourseSeedItem } from './dmetCurriculum';
import { DEET_CURRICULUM_COURSES, DEET_PROGRAM } from './deetCurriculum';
import { DIT_CURRICULUM_COURSES, DIT_PROGRAM } from './ditCurriculum';
import { DOMT_CURRICULUM_COURSES, DOMT_PROGRAM } from './domtCurriculum';
import { DCPET_CURRICULUM_COURSES, DCPET_CURRICULUM_PROGRAM } from './dcpetCurriculum';

export type CurriculumProgramKey = 'DMET' | 'DEET' | 'DIT' | 'DOMT' | 'DCPET';

export const CURRICULUM_BY_PROGRAM: Record<
  CurriculumProgramKey,
  { program: string; courses: DmetCourseSeedItem[] }
> = {
  DMET: { program: DMET_PROGRAM, courses: DMET_CURRICULUM_COURSES },
  DEET: { program: DEET_PROGRAM, courses: DEET_CURRICULUM_COURSES },
  DIT: { program: DIT_PROGRAM, courses: DIT_CURRICULUM_COURSES },
  DOMT: { program: DOMT_PROGRAM, courses: DOMT_CURRICULUM_COURSES },
  DCPET: { program: DCPET_CURRICULUM_PROGRAM, courses: DCPET_CURRICULUM_COURSES },
};

/**
 * Extracts canonical curriculum program key and year level (1-3) from a section code
 * such as "DIT 2-1", "DMET 1-2", "DEMET 3-1", "DCPET 2-2".
 */
export function parseSectionProgramAndYear(sectionCode: string): {
  programKey: CurriculumProgramKey | null;
  yearLevel: 1 | 2 | 3 | null;
} {
  const upper = (sectionCode || '').trim().toUpperCase();
  if (!upper) return { programKey: null, yearLevel: null };

  let programKey: CurriculumProgramKey | null = null;
  if (/^(DMET|DEMET)\b/.test(upper)) programKey = 'DMET';
  else if (/^DEET\b/.test(upper)) programKey = 'DEET';
  else if (/^DIT\b/.test(upper)) programKey = 'DIT';
  else if (/^DOMT\b/.test(upper)) programKey = 'DOMT';
  else if (/^DCPET\b/.test(upper)) programKey = 'DCPET';

  const yearMatch = upper.match(/\b([1-3])\s*-\s*\d+/);
  const yearLevel = yearMatch ? (Number(yearMatch[1]) as 1 | 2 | 3) : null;

  return { programKey, yearLevel };
}
