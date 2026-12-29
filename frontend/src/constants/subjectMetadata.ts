import { Subject } from '../types';

export interface SubjectCatalogDefaults {
  questions: number;
  marks: number;
  papers: number;
}

/**
 * Reconciled dataset totals measured from frontend/public/dataset*.json.
 * Used as consistent initial fallback counts across Portal, Navbar, and Command Palette
 * before lazy-loaded subject JSON files are fetched.
 */
export const SUBJECT_CATALOG_DEFAULTS: Record<Subject, SubjectCatalogDefaults> = {
  chemistry: {
    questions: 5722,
    marks: 10047,
    papers: 140,
  },
  physics: {
    questions: 4136,
    marks: 10228,
    papers: 140,
  },
  mathematics: {
    questions: 1269,
    marks: 10650,
    papers: 142,
  },
};
