/**
 * Home / School / Gym setting math on top of public calculate().
 * Public carb ratio, ISF, target, and rounding stay locked in patient.ts / dose.ts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../lib/dose.ts';
import { estimateGlucoseAfterDose } from '../lib/estimate.ts';
import { PATIENT } from '../lib/patient.ts';
import {
  DEFAULT_DOSE_SETTING,
  gymReductionSentence,
  settingCarbRatio,
  settingContext,
  settingDose,
} from '../lib/doseSetting.ts';

test('School is the default dose setting', () => {
  assert.equal(DEFAULT_DOSE_SETTING, 'school');
});

test('settingContext: Home keeps home ratio; School and Gym share school ratio', () => {
  assert.equal(settingContext('home'), 'home');
  assert.equal(settingContext('school'), 'school');
  assert.equal(settingContext('gym'), 'school');
  assert.equal(settingCarbRatio('home'), PATIENT.carbRatio);
  assert.equal(settingCarbRatio('school'), PATIENT.schoolCarbRatio);
  assert.equal(settingCarbRatio('gym'), PATIENT.schoolCarbRatio);
});

test('School (default path): 110 g at 285 mg/dL with 1:55 → 3.0 units', () => {
  const r = calculate('285', '110', settingCarbRatio('school'));
  const s = settingDose(r, 'school');
  assert.equal(r.food, 2);
  assert.equal(r.correction, 1);
  assert.equal(r.rounding?.rounded, 3);
  assert.equal(s?.dose, 3);
  assert.equal(s?.baseDose, 3);
  assert.equal(s?.exceedsMaxDose, false);
});

test('Home: 70 g at 285 mg/dL with 1:35 → 3.0 units (unchanged public numbers)', () => {
  const r = calculate('285', '70', settingCarbRatio('home'));
  const s = settingDose(r, 'home');
  assert.equal(r.food, 2);
  assert.equal(r.correction, 1);
  assert.equal(r.rounding?.rounded, 3);
  assert.equal(s?.dose, 3);
  assert.equal(s?.baseDose, 3);
});

test('Gym: School dose minus 0.5 units', () => {
  const school = calculate('285', '110', settingCarbRatio('school'));
  const gym = settingDose(school, 'gym');
  assert.equal(school.rounding?.rounded, 3);
  assert.equal(gym?.baseDose, 3);
  assert.equal(gym?.dose, 2.5);
  assert.equal(gym?.carbRatio, PATIENT.schoolCarbRatio);
  assert.match(gymReductionSentence(gym), /Gym takes 0\.5 unit off the 3\.0 unit School dose, leaving 2\.5 units/);
});

test('Gym floors at 0 when School dose is 0', () => {
  const school = calculate('150', '0', settingCarbRatio('school'));
  const gym = settingDose(school, 'gym');
  assert.equal(school.rounding?.rounded, 0);
  assert.equal(gym?.dose, 0);
  assert.equal(gym?.baseDose, 0);
});

test('Gym floors at 0 when School dose is 0.5', () => {
  // 27.5 g / 55 = 0.5 food at target → rounded 0.5; gym → 0
  const school = calculate('150', '27.5', settingCarbRatio('school'));
  assert.equal(school.rounding?.rounded, 0.5);
  const gym = settingDose(school, 'gym');
  assert.equal(gym?.dose, 0);
  assert.equal(gym?.baseDose, 0.5);
});

test('Gym can bring an over-max School dose under the locked maximum', () => {
  // 247.5 g / 55 = 4.5 food; +1 correction at 285 → 5.5 rounded, over max 5
  const school = calculate('285', '247.5', settingCarbRatio('school'));
  assert.equal(school.rounding?.rounded, 5.5);
  assert.equal(school.exceedsMaxDose, true);
  const gym = settingDose(school, 'gym');
  assert.equal(gym?.baseDose, 5.5);
  assert.equal(gym?.dose, 5);
  assert.equal(gym?.exceedsMaxDose, false);

  // 275 g / 55 = 5 food; +1 correction → 6.0; gym → 5.5 still over max
  const stillOver = calculate('285', '275', settingCarbRatio('school'));
  assert.equal(stillOver.rounding?.rounded, 6);
  const gymOver = settingDose(stillOver, 'gym');
  assert.equal(gymOver?.dose, 5.5);
  assert.equal(gymOver?.exceedsMaxDose, true);
});

test('public over/under estimate math is unchanged (estimate.ts contract)', () => {
  // Same cases as estimate.test.mjs — Gym must not alter this function.
  const correctionOnly = estimateGlucoseAfterDose({ glucose: 235, carbs: 0, doseUnits: 1 });
  assert.equal(correctionOnly.complete, true);
  assert.equal(correctionOnly.estimatedGlucose, 100);
  assert.equal(correctionOnly.carbRise, 0);
  assert.equal(correctionOnly.insulinDrop, 135);

  const matched = estimateGlucoseAfterDose({ glucose: 150, carbs: 70, doseUnits: 2 });
  assert.equal(matched.estimatedGlucose, 150);

  // Gym only changes the doseUnits passed in; the estimator formula is identical.
  const schoolDose = 3;
  const gymDose = schoolDose - PATIENT.gymReductionUnits;
  const withSchool = estimateGlucoseAfterDose({
    glucose: 285,
    carbs: 110,
    doseUnits: schoolDose,
    carbRatio: PATIENT.schoolCarbRatio,
  });
  const withGym = estimateGlucoseAfterDose({
    glucose: 285,
    carbs: 110,
    doseUnits: gymDose,
    carbRatio: PATIENT.schoolCarbRatio,
  });
  assert.equal(withSchool.carbRise, withGym.carbRise);
  assert.equal(withGym.insulinDrop, gymDose * PATIENT.isf);
  assert.equal(
    withGym.estimatedGlucose,
    285 + withGym.carbRise - gymDose * PATIENT.isf,
  );
});

test('calculate() over/under correction math is untouched by dose settings', () => {
  // Below target: correction suppressed
  const below = calculate('100', '55', PATIENT.schoolCarbRatio);
  assert.equal(below.belowTarget, true);
  assert.equal(below.correction, null);
  assert.equal(below.food, 1);
  assert.equal(settingDose(below, 'gym')?.dose, 0.5);

  // At target: correction 0
  const at = calculate('150', '55', PATIENT.schoolCarbRatio);
  assert.equal(at.correction, 0);
  assert.equal(at.rounding?.rounded, 1);
  assert.equal(settingDose(at, 'gym')?.dose, 0.5);

  // Above target: public ISF 135 and target 150
  const above = calculate('285', '55', PATIENT.schoolCarbRatio);
  assert.equal(above.correction, 1);
  assert.equal(above.food, 1);
  assert.equal(above.rounding?.rounded, 2);
  assert.equal(settingDose(above, 'school')?.dose, 2);
  assert.equal(settingDose(above, 'gym')?.dose, 1.5);
});

test('settingDose returns null for low glucose and empty inputs', () => {
  assert.equal(settingDose(calculate('62', '55', PATIENT.schoolCarbRatio), 'gym'), null);
  assert.equal(settingDose(calculate('', '', PATIENT.schoolCarbRatio), 'school'), null);
});
