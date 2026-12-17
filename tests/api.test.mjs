import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { plannerServer } from '../server.mjs';

test('read-only API shares the supplier scenario and rejects unknown inputs', async t => {
  const server = plannerServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(origin + '/api/forecast?scenario=supplier');
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.forecast, '2027-02-15');
  assert.equal(payload.recommended.id, 'buffer');
  assert.equal(payload.recommended.cost, 36000);
  assert.equal((await fetch(origin + '/api/forecast?scenario=invalid')).status, 400);
  assert.equal((await fetch(origin + '/api/forecast', { method: 'POST' })).status, 405);
});
