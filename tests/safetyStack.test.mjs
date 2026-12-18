import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../lib/dose.ts';
import { PATIENT } from '../lib/patient.ts';
import { settingCarbRatio } from '../lib/doseSetting.ts';
import { buildSafetyRows, doseText, suggestLowerDose } from '../lib/safetyStack.ts';

test('doseText uses singular unit at 0.5 and 1', () => {
  assert.equal(doseText(0.5), '0.5 unit');
  assert.equal(doseText(1), '1.0 unit');
  assert.equal(doseText(2.5), '2.5 units');
});

test('low glucose banner uses private-style copy and danger severity', () => {
  const result = calculate('62', '50', settingCarbRatio('school'));
  const rows = buildSafetyRows({ result, dose: null, doseSetting: 'school', carbRatio: 55 });
  assert.equal(rows[0]?.kind, 'lowGlucose');
  assert.equal(rows[0]?.severity, 'danger');
  assert.equal(rows[0]?.title.text, 'Glucose is low (62)');
  assert.match(rows[0]?.detail?.text || '', /at or below 70/);
  assert.ok(!rows.some((r) => r.kind === 'lantus' || r.kind === 'lantusDuplicate'));
});

test('high glucose and high carbs use caution tray copy', () => {
  const result = calculate('425', '120', settingCarbRatio('school'));
  const rows = buildSafetyRows({
    result,
    dose: 3.5,
    doseSetting: 'gym',
    carbRatio: PATIENT.schoolCarbRatio,
  });
  const kinds = rows.map((r) => r.kind);
  assert.ok(kinds.includes('highGlucose'));
  assert.ok(kinds.includes('highCarbs'));
  const high = rows.find((r) => r.kind === 'highGlucose');
  assert.equal(high?.title.text, `Glucose is over ${PATIENT.highGlucoseMgDl}`);
  assert.equal(high?.action?.kind, 'editGlucose');
  const carbs = rows.find((r) => r.kind === 'highCarbs');
  assert.equal(carbs?.title.text, "That's a lot of carbs");
  assert.equal(carbs?.bar.short, 'Lots of carbs');
});

test('over-max banner uses unit maximum copy', () => {
  const result = calculate('285', '275', settingCarbRatio('school'));
  assert.equal(result.exceedsMaxDose, true);
  const rows = buildSafetyRows({
    result,
    dose: null,
    doseSetting: 'school',
    carbRatio: PATIENT.schoolCarbRatio,
  });
  const max = rows.find((r) => r.kind === 'max');
  assert.ok(max);
  assert.equal(max?.severity, 'caution');
  assert.match(max?.title.text || '', /Over the 5 Unit Maximum/);
});

test('suggestLowerDose steps down without changing estimate.ts contract', () => {
  // 2U at 150 mg/dL with 0g → estimate well below 70; 0.5U keeps it above the gate.
  const suggestion = suggestLowerDose({
    glucose: 150,
    carbs: 0,
    doseUnits: 2,
    carbRatio: PATIENT.schoolCarbRatio,
  });
  assert.equal(suggestion, 0.5);
});
