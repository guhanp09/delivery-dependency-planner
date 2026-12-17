import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plan, scenarios } from '../src/app/program.ts';
import { forecast, schedule, workingDate } from '../src/app/planner.ts';

const named = id => scenarios.find(scenario => scenario.id === id);

test('baseline reconciles the promised date and both predecessor branches', () => {
  const base = forecast(plan, named('baseline'));
  assert.equal(base.current.ready, 24);
  assert.equal(base.slip, 0);
  assert.equal(base.current.rows.find(row => row.id === 'power').slack, 1);
  assert.equal(workingDate(plan.start, base.current.ready, plan.holidays), '2027-02-08');
});

test('supplier delay slips the commitment and a qualified lot recovers it', () => {
  const result = forecast(plan, named('supplier'));
  assert.equal(result.slip, 5);
  assert.equal(result.recommended.id, 'buffer');
  assert.equal(result.recommended.cost, 36000);
  assert.equal(result.residual, 0);
  assert.equal(result.candidates.find(item => item.id === 'unknown-lot').reason, 'Qualification required');
});

test('facilities becomes the controlling path and expediting racks has no benefit', () => {
  const result = forecast(plan, named('facility'));
  assert.deepEqual(result.current.critical, ['power', 'install']);
  assert.equal(result.slip, 3);
  assert.equal(result.recommended.id, 'commission');
  assert.equal(result.candidates.find(item => item.id === 'air').daysRecovered, 0);
});

test('combined cure exceeds spend authority and partial recovery still needs escalation', () => {
  const result = forecast(plan, named('combined'));
  assert.equal(result.recommended.id, 'buffer');
  assert.equal(result.residual, 3);
  assert.equal(result.candidates.find(item => item.id === 'both').reason, 'Above delegated approval limit');
});

test('graph fails closed on cycles and missing references', () => {
  const node = (id, after) => ({ id, after, label: id, owner: 'Test', days: 1 });
  assert.throws(() => schedule([node('a', ['b']), node('b', ['a'])]), /Circular dependency/);
  assert.throws(() => schedule([node('a', ['b'])]), /Unknown dependency/);
  assert.throws(() => schedule([node('a', []), node('a', [])]), /unique/);
  assert.throws(() => schedule([node('a', [])], { b: 3 }), /Invalid duration/);
});

test('working-date arithmetic skips weekends and planned holidays', () => {
  assert.equal(workingDate('2027-01-22', 2, ['2027-01-26']), '2027-01-27');
  assert.throws(() => workingDate('2027-01-24', 1, []), /working day/);
  assert.throws(() => workingDate('2027-02-30', 1, []), /Invalid working calendar/);
});
