import test from 'node:test';
import assert from 'node:assert/strict';
import { requireUser, ownsJob } from '../access.js';

function response() {
  return { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}

test('missing bearer token is rejected without contacting auth', async () => {
  const res = response();
  await requireUser({ getUser() { assert.fail('unexpected auth call'); } })({ headers: {} }, res, () => assert.fail('unexpected next'));
  assert.equal(res.code, 401);
});

test('invalid token is rejected', async () => {
  const res = response();
  await requireUser({ getUser: async () => ({ error: new Error('invalid') }) })({ headers: { authorization: 'Bearer invalid' } }, res, () => assert.fail('unexpected next'));
  assert.equal(res.code, 401);
});

test('valid token sets authenticated user', async () => {
  const req = { headers: { authorization: 'Bearer valid' } };
  let called = false;
  await requireUser({ getUser: async token => { assert.equal(token, 'valid'); return { data: { user: { id: 'alice' } } }; } })(req, response(), () => { called = true; });
  assert.equal(req.userId, 'alice');
  assert.equal(called, true);
});

test('job ownership applies to queued and completed jobs', () => {
  for (const job of [{ workflow: { user_id: 'alice' } }, { userId: 'alice' }]) {
    assert.equal(ownsJob(job, 'alice'), true);
    assert.equal(ownsJob(job, 'bob'), false);
    assert.equal(ownsJob(job, undefined), false);
  }
  assert.equal(ownsJob(undefined, 'alice'), false);
});
