import brianShafferRaw from './brian-shaffer-2006.json';
import dbCooperRaw from './db-cooper-1971.json';
import flannanRaw from './flannan-isles-1900.json';
import { CaseDefinition } from '../engine/types';

export const BUILTIN_CASES: CaseDefinition[] = [
  brianShafferRaw as unknown as CaseDefinition,
  dbCooperRaw as unknown as CaseDefinition,
  flannanRaw as unknown as CaseDefinition,
];

export function validateCaseJson(raw: unknown): CaseDefinition {
  if (!raw || typeof raw !== 'object') {
    throw new Error('El archivo JSON del caso no es un objeto válido.');
  }
  const c = raw as Partial<CaseDefinition>;
  if (!c.id || !c.title || !Array.isArray(c.beats) || c.beats.length === 0) {
    throw new Error('El caso debe incluir id, title y al menos un beat.');
  }
  if (!c.board || !Array.isArray(c.items) || !Array.isArray(c.events)) {
    throw new Error('El caso debe definir board, items y events.');
  }
  return c as CaseDefinition;
}
