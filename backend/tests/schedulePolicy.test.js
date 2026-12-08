import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldRunWorkflow, scheduleInterval } from '../schedulePolicy.js';
const workflow = { nodes: [{ type: 'trigger', subtype: 'schedule', config: { interval: 'Every 5 minutes' } }] };
test('due workflow runs, recent local enqueue does not', () => {
  assert.equal(shouldRunWorkflow(workflow, 0, 600000), true);
  assert.equal(shouldRunWorkflow(workflow, 599999, 600000), false);
});
test('invalid or missing schedule is not run', () => {
  assert.equal(shouldRunWorkflow({}, 0, 600000), false);
  assert.equal(shouldRunWorkflow({ nodes: [{ type: 'trigger', subtype: 'schedule', config: { interval: 'invalid' } }] }, 0, 600000), false);
});
test('persisted last run suppresses execution', () => {
  assert.equal(shouldRunWorkflow({ ...workflow, last_run_at: new Date(500000).toISOString() }, 0, 600000), false);
});

test('schedule interval is normalized for database claims', () => {
  assert.equal(scheduleInterval(workflow), 300000);
  assert.equal(scheduleInterval({ nodes: [{ data: { type: 'trigger', subtype: 'schedule', config: { interval: 'Weekly' } } }] }), 604800000);
  assert.equal(scheduleInterval({ nodes: [] }), null);
});
