import { before, after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-for-hs256-signing';
// Make the suite independent of a real key in server/.env.
process.env.DEEPSEEK_API_KEY = '';

let mem;
let app;

const strongPassword = 'Str0ng!pass';
const user = { name: 'Test User', email: 'test@example.com', password: strongPassword };

before(async () => {
  mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri('noteflow_test');
  const { connectDB } = await import('../config/db.js');
  await connectDB();
  const { createApp } = await import('../app.js');
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  await mem?.stop();
});

async function signup(overrides = {}) {
  const agent = request.agent(app);
  const payload = { ...user, ...overrides };
  const res = await agent.post('/api/auth/signup').send(payload);
  return { agent, res };
}

describe('health', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.ai, false); // no DEEPSEEK_API_KEY in tests
  });
});

describe('auth', () => {
  test('rejects a weak password', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...user, password: 'short' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Validation failed');
  });

  test('rejects an invalid name', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...user, name: 'X' });
    assert.equal(res.status, 400);
  });

  test('signs up, sets an httpOnly cookie and returns the user', async () => {
    const { res } = await signup();
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, user.email);
    assert.ok(res.body.user.id);
    assert.equal(res.body.user.password, undefined);
    const cookie = res.headers['set-cookie']?.[0] || '';
    assert.match(cookie, /token=/);
    assert.match(cookie, /HttpOnly/i);
  });

  test('rejects a duplicate email', async () => {
    const res = await request(app).post('/api/auth/signup').send(user);
    assert.equal(res.status, 409);
  });

  test('GET /me works with the session cookie and fails without it', async () => {
    const { agent } = await signup({ email: 'me@example.com' });
    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'me@example.com');

    const anon = await request(app).get('/api/auth/me');
    assert.equal(anon.status, 401);
  });

  test('GET /session always returns 200 (null when anonymous)', async () => {
    const anon = await request(app).get('/api/auth/session');
    assert.equal(anon.status, 200);
    assert.equal(anon.body.user, null);

    const { agent } = await signup({ email: 'session@example.com' });
    const authed = await agent.get('/api/auth/session');
    assert.equal(authed.status, 200);
    assert.equal(authed.body.user.email, 'session@example.com');
  });

  test('rejects a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'Wr0ng!pass' });
    assert.equal(res.status, 401);
  });

  test('logs in with valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: strongPassword });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, user.email);
  });

  test('logout clears the cookie', async () => {
    const { agent } = await signup({ email: 'logout@example.com' });
    assert.equal((await agent.post('/api/auth/logout')).status, 200);
    assert.equal((await agent.get('/api/auth/me')).status, 401);
  });
});

describe('notes', () => {
  let agent;
  let noteId;

  before(async () => {
    ({ agent } = await signup({ email: 'notes@example.com' }));
  });

  test('requires authentication', async () => {
    assert.equal((await request(app).get('/api/notes')).status, 401);
    assert.equal((await request(app).post('/api/notes').send({ title: 'abc', content: 'x' })).status, 401);
  });

  test('rejects invalid payloads', async () => {
    const res = await agent.post('/api/notes').send({ title: 'ab', content: '' });
    assert.equal(res.status, 400);
  });

  test('creates a note', async () => {
    const res = await agent.post('/api/notes').send({
      title: 'Buy groceries',
      content: 'Milk, eggs and bread',
      category: 'Shopping',
      tags: ['food', 'weekly'],
      colour: 'sky',
      dueDate: '2026-12-01',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.title, 'Buy groceries');
    assert.ok(res.body.owner);
    noteId = res.body._id;
  });

  test('dedupes tags', async () => {
    const res = await agent.post('/api/notes').send({
      title: 'Tag test',
      content: 'body',
      tags: ['aa', 'aa', 'bb', 'cc', 'dd'],
    });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.tags, ['aa', 'bb', 'cc', 'dd']);
  });

  test('lists active notes', async () => {
    const res = await agent.get('/api/notes');
    assert.equal(res.status, 200);
    assert.ok(res.body.some((n) => n._id === noteId));
  });

  test('returns counts', async () => {
    const res = await agent.get('/api/notes/counts');
    assert.equal(res.status, 200);
    assert.ok(res.body.total >= 2);
    assert.equal(typeof res.body.pinned, 'number');
  });

  test('searches by text', async () => {
    const res = await agent.get('/api/notes').query({ q: 'groceries' });
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0]._id, noteId);
  });

  test('gets a single note', async () => {
    const res = await agent.get(`/api/notes/${noteId}`);
    assert.equal(res.status, 200);
    assert.equal(res.body._id, noteId);
  });

  test('updates a note', async () => {
    const res = await agent.patch(`/api/notes/${noteId}`).send({ pinned: true, title: 'Buy groceries today' });
    assert.equal(res.status, 200);
    assert.equal(res.body.pinned, true);
    assert.equal(res.body.title, 'Buy groceries today');
  });

  test('filters by pinned', async () => {
    const res = await agent.get('/api/notes').query({ pin: 'pinned' });
    assert.equal(res.status, 200);
    assert.ok(res.body.every((n) => n.pinned));
  });

  test('soft-deletes, restores and purges', async () => {
    let res = await agent.delete(`/api/notes/${noteId}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.trashed, true);

    const trash = await agent.get('/api/notes').query({ view: 'trash' });
    assert.ok(trash.body.some((n) => n._id === noteId));

    res = await agent.post(`/api/notes/${noteId}/restore`);
    assert.equal(res.status, 200);
    assert.equal(res.body.trashed, false);

    res = await agent.delete(`/api/notes/${noteId}/purge`);
    assert.equal(res.status, 200);
    assert.equal((await agent.get(`/api/notes/${noteId}`)).status, 404);
  });

  test('empties the trash', async () => {
    const created = await agent.post('/api/notes').send({ title: 'Throw away', content: 'x' });
    await agent.delete(`/api/notes/${created.body._id}`);
    const res = await agent.post('/api/notes/empty-trash');
    assert.equal(res.status, 200);
    const trash = await agent.get('/api/notes').query({ view: 'trash' });
    assert.equal(trash.body.length, 0);
  });

  test('exports and imports (merge + replace)', async () => {
    const exported = await agent.get('/api/notes/export');
    assert.equal(exported.status, 200);
    assert.ok(exported.body.length >= 1);

    const before = exported.body.length;
    const merged = await agent.post('/api/notes/import').send({ notes: exported.body, mode: 'merge' });
    assert.equal(merged.status, 200);
    assert.equal(merged.body.imported, before);

    const replaced = await agent.post('/api/notes/import').send({ notes: [exported.body[0]], mode: 'replace' });
    assert.equal(replaced.status, 200);
    assert.equal((await agent.get('/api/notes')).body.length, 1);
  });

  test('keeps notes isolated between users', async () => {
    const { agent: other } = await signup({ email: 'other@example.com', name: 'Other User' });
    const mine = await agent.get('/api/notes');
    assert.ok(mine.body.length >= 1);
    const target = mine.body[0]._id;
    assert.equal((await other.get(`/api/notes/${target}`)).status, 404);
    assert.equal((await other.patch(`/api/notes/${target}`).send({ pinned: true })).status, 404);
    assert.equal((await other.delete(`/api/notes/${target}`)).status, 404);
  });
});

describe('planner', () => {
  let agent;

  before(async () => {
    ({ agent } = await signup({ email: 'planner@example.com' }));
  });

  test('creates, lists, updates and deletes a task', async () => {
    const created = await agent.post('/api/planner').send({ date: '2026-12-05', title: 'Write tests', start: '09:00', end: '10:00' });
    assert.equal(created.status, 201);
    assert.equal(created.body.title, 'Write tests');

    const listed = await agent.get('/api/planner').query({ from: '2026-12-05', to: '2026-12-05' });
    assert.equal(listed.status, 200);
    assert.equal(listed.body.length, 1);

    const updated = await agent.patch(`/api/planner/${created.body._id}`).send({ done: true });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.done, true);

    assert.equal((await agent.delete(`/api/planner/${created.body._id}`)).status, 200);
    assert.equal((await agent.get('/api/planner').query({ from: '2026-12-05', to: '2026-12-05' })).body.length, 0);
  });

  test('rejects invalid dates and times', async () => {
    assert.equal((await agent.post('/api/planner').send({ date: 'nope', title: 'x' })).status, 400);
    assert.equal((await agent.post('/api/planner').send({ date: '2026-12-05', title: 'x', start: '99:99' })).status, 400);
  });

  test('keeps tasks isolated between users', async () => {
    const created = await agent.post('/api/planner').send({ date: '2026-12-06', title: 'Private' });
    const { agent: other } = await signup({ email: 'planner2@example.com' });
    assert.equal((await other.patch(`/api/planner/${created.body._id}`).send({ done: true })).status, 404);
    assert.equal((await other.delete(`/api/planner/${created.body._id}`)).status, 404);
  });
});

describe('versions', () => {
  let agent;
  let noteId;

  before(async () => {
    ({ agent } = await signup({ email: 'versions@example.com' }));
    const note = await agent.post('/api/notes').send({ title: 'Original title', content: 'original body' });
    noteId = note.body._id;
  });

  test('snapshots the previous state on update and restores it', async () => {
    assert.equal((await agent.patch(`/api/notes/${noteId}`).send({ title: 'Changed title' })).status, 200);

    const versions = await agent.get(`/api/notes/${noteId}/versions`);
    assert.equal(versions.status, 200);
    assert.ok(versions.body.length >= 1);
    assert.equal(versions.body[0].title, 'Original title');

    const restored = await agent.post(`/api/notes/${noteId}/versions/${versions.body[0]._id}/restore`);
    assert.equal(restored.status, 200);
    assert.equal(restored.body.title, 'Original title');
  });

  test('404s for another user’s note', async () => {
    const { agent: other } = await signup({ email: 'versions2@example.com' });
    assert.equal((await other.get(`/api/notes/${noteId}/versions`)).status, 404);
  });
});

describe('settings', () => {
  let agent;

  before(async () => {
    ({ agent } = await signup({ email: 'settings@example.com' }));
  });

  test('returns defaults and updates preferences', async () => {
    const initial = await agent.get('/api/settings');
    assert.equal(initial.status, 200);
    assert.equal(initial.body.theme, 'dark');

    const updated = await agent.put('/api/settings').send({ theme: 'light', motion: 'reduced' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.theme, 'light');

    const reread = await agent.get('/api/settings');
    assert.equal(reread.body.motion, 'reduced');
  });

  test('rejects invalid values', async () => {
    assert.equal((await agent.put('/api/settings').send({ theme: 'neon' })).status, 400);
    assert.equal((await agent.put('/api/settings').send({})).status, 400);
  });
});

describe('attachments', () => {
  let agent;
  let noteId;

  before(async () => {
    ({ agent } = await signup({ email: 'files@example.com' }));
    const note = await agent.post('/api/notes').send({ title: 'With file', content: 'body' });
    noteId = note.body._id;
  });

  test('uploads, lists, downloads and deletes a file', async () => {
    const data = Buffer.from('hello attachment').toString('base64');
    const created = await agent.post(`/api/notes/${noteId}/attachments`).send({ name: 'hello.txt', type: 'text/plain', size: 16, data });
    assert.equal(created.status, 201);
    assert.equal(created.body.name, 'hello.txt');

    const list = await agent.get(`/api/notes/${noteId}/attachments`);
    assert.equal(list.body.length, 1);

    const file = await agent.get(`/api/attachments/${created.body._id}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    assert.equal(file.status, 200);
    assert.match(file.headers['content-type'], /text\/plain/);
    assert.equal(file.body.toString(), 'hello attachment');

    assert.equal((await agent.delete(`/api/attachments/${created.body._id}`)).status, 200);
    assert.equal((await agent.get(`/api/notes/${noteId}/attachments`)).body.length, 0);
  });

  test('rejects oversized uploads', async () => {
    const res = await agent.post(`/api/notes/${noteId}/attachments`).send({ name: 'big.bin', size: 5_000_000, data: 'aGVsbG8=' });
    assert.equal(res.status, 400);
  });
});

describe('ai + assistant endpoints', () => {
  let agent;

  before(async () => {
    ({ agent } = await signup({ email: 'ai@example.com' }));
  });

  test('rejects malformed assistant payloads', async () => {
    const res = await agent.post('/api/assistant/complete').send({ messages: [] });
    assert.equal(res.status, 400);
  });

  test('assistant proxy reports a missing provider key without hanging', async () => {
    const res = await agent
      .post('/api/assistant/complete')
      .send({ messages: [{ role: 'user', content: 'hello' }] })
      .timeout(10_000);
    assert.equal(res.status, 503);
    assert.equal(res.body.error, 'AI is not configured');
  });

  test('ai routes report a missing provider key as JSON', async () => {
    const res = await agent
      .post('/api/ai/improve')
      .send({ content: 'some text' })
      .timeout(10_000);
    assert.equal(res.status, 503);
    assert.equal(res.body.error, 'AI is not configured');
  });

  test('ai routes map provider failures to 502', async () => {
    const key = process.env.DEEPSEEK_API_KEY;
    const base = process.env.DEEPSEEK_BASE_URL;
    process.env.DEEPSEEK_API_KEY = 'test-key';
    process.env.DEEPSEEK_BASE_URL = 'http://127.0.0.1:9';
    try {
      const res = await agent
        .post('/api/ai/improve')
        .send({ content: 'some text' })
        .timeout(10_000);
      assert.equal(res.status, 502);
      assert.equal(res.body.error, 'AI provider request failed');
    } finally {
      if (key === undefined) delete process.env.DEEPSEEK_API_KEY; else process.env.DEEPSEEK_API_KEY = key;
      if (base === undefined) delete process.env.DEEPSEEK_BASE_URL; else process.env.DEEPSEEK_BASE_URL = base;
    }
  });

  test('unknown API routes return JSON 404', async () => {
    const res = await agent.get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.match(res.body.error, /Not found/);
  });

  test('ai chat validates its body', async () => {
    const res = await agent.post('/api/ai/chat').send({ messages: 'nope' });
    assert.equal(res.status, 400);
  });

  test('ai note routes 404 for a missing note', async () => {
    const res = await agent.post('/api/ai/summarize').send({ noteId: new mongoose.Types.ObjectId().toString() });
    assert.equal(res.status, 404);
  });
});
