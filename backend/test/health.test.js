import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('health responde OK', async () => {
  const server = await startTestServer();
  try {
    const res = await fetch(`${server.url}/api/health`);
    assert.equal(res.status, 200);
  } finally {
    await server.stop();
  }
});
