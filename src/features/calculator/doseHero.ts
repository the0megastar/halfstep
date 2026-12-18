export type DoseHero =
  | { kind: 'empty' }
  | { kind: 'overMax' }
  | { kind: 'noDose' }
  | { kind: 'dose'; dose: number };

/** What the Calculated Dose number shows. Over-max and no-dose use the dash. */
export function doseHero(input: {
  hasDose: boolean;
  overMax: boolean;
  noDose: boolean;
  shownDose: number | null;
}): DoseHero {
  if (!input.hasDose) return { kind: 'empty' };
  if (input.overMax) return { kind: 'overMax' };
  if (input.noDose) return { kind: 'noDose' };
  return input.shownDose === null ? { kind: 'empty' } : { kind: 'dose', dose: input.shownDose };
}
