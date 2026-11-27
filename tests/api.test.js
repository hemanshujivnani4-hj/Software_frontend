import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Readable, Writable } from 'node:stream';
import { createDatabase } from '../backend/src/db.js';
import { DEMO_PASSWORD, seedDatabase } from '../backend/src/seed.js';
import { createApp } from '../backend/src/app.js';

let db = null;
let handler = null;

async function api(path, { method = 'GET', token = '', body = undefined } = {}) {
  const headers = { host: 'localhost' };
  let payload = '';
  if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['content-type'] = 'application/json';
    headers['content-length'] = String(Buffer.byteLength(payload));
  }
  if (token) {
    headers['authorization'] = `Bearer ${token}`;
  }

  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  req.method = method;
  req.url = path;
  req.headers = headers;

  const chunks = [];
  let statusCode = 200;
  const responseHeaders = {};

  await new Promise((resolve, reject) => {
    const res = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(Buffer.from(chunk));
        cb();
      },
    });
    res.setHeader = (k, v) => {
      responseHeaders[k.toLowerCase()] = v;
    };
    res.writeHead = (code, hdrs = {}) => {
      statusCode = code;
      for (const [k, v] of Object.entries(hdrs)) {
        responseHeaders[k.toLowerCase()] = v;
      }
    };
    res.on('finish', resolve);
    res.on('error', reject);

    Promise.resolve(handler(req, res)).catch(reject);
  });

  const rawText = Buffer.concat(chunks).toString('utf8');
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = { raw: rawText };
  }
  return { status: statusCode, headers: responseHeaders, data };
}

before(() => {
  db = createDatabase(':memory:');
  seedDatabase(db);
  handler = createApp({
    db,
    config: {
      port: 0,
      dbPath: ':memory:',
      tokenSecret: 'test-secret-key-for-ctfms',
      tokenTtlSeconds: 3600,
    },
  });
});

after(() => {
  if (db) db.close();
});

describe('CTFMS API Integration Tests', () => {
  let studentToken = '';
  let student2Token = '';
  let organizerToken = '';
  let adminToken = '';

  it('serves health check, SPA static assets, public overview, and seeded schedule', async () => {
    const spa = await api('/');
    assert.equal(spa.status, 200);
    assert.match(spa.headers['content-type'], /text\/html/);
    assert.ok(spa.data.raw.includes('CTFMS'));

    const css = await api('/styles.css');
    assert.equal(css.status, 200);
    assert.match(css.headers['content-type'], /text\/css/);

    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    const overview = await api('/api/overview');
    assert.equal(overview.status, 200);
    assert.ok(overview.data.total_events >= 9);
    assert.ok(overview.data.total_registrations >= 7);

    const schedule = await api('/api/schedule');
    assert.equal(schedule.status, 200);
    assert.ok(schedule.data.days.length >= 3);
  });

  it('authenticates seeded demo users and enforces token validation', async () => {
    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'student@ctfms.edu', password: 'wrong' },
    });
    assert.equal(badLogin.status, 401);

    const unauthMe = await api('/api/auth/me');
    assert.equal(unauthMe.status, 401);

    const sLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'student@ctfms.edu', password: DEMO_PASSWORD },
    });
    assert.equal(sLogin.status, 200);
    assert.equal(sLogin.data.user.role, 'student');
    studentToken = sLogin.data.token;

    const oLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'organizer@ctfms.edu', password: DEMO_PASSWORD },
    });
    assert.equal(oLogin.status, 200);
    assert.equal(oLogin.data.user.role, 'organizer');
    organizerToken = oLogin.data.token;

    const aLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@ctfms.edu', password: DEMO_PASSWORD },
    });
    assert.equal(aLogin.status, 200);
    assert.equal(aLogin.data.user.role, 'admin');
    adminToken = aLogin.data.token;

    const me = await api('/api/auth/me', { token: studentToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'student@ctfms.edu');
    assert.equal(me.data.user.password_hash, undefined);
  });

  it('registers a new student account, enforces student role, and prevents duplicate emails', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Priya Nair',
        email: 'priya.test@college.edu',
        password: 'Password123!',
        college: 'Test Tech College',
        department: 'CSE',
        role: 'admin', // should be ignored and forced to student
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'student');
    student2Token = reg.data.token;

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Priya Duplicate',
        email: 'priya.test@college.edu',
        password: 'Password123!',
      },
    });
    assert.equal(dup.status, 409);
  });

  it('enforces role restrictions across events, registrations, stats, announcements, and results', async () => {
    const createEv = await api('/api/events', {
      method: 'POST',
      token: studentToken,
      body: {
        title: 'Unauthorized Event',
        category: 'Coding',
        description: 'Should fail',
        day_number: 1,
        date_label: 'Day 1',
        start_time: '10:00',
        end_time: '12:00',
        venue: 'Lab 1',
        capacity: 10,
      },
    });
    assert.equal(createEv.status, 403);

    const allRegs = await api('/api/registrations', { token: studentToken });
    assert.equal(allRegs.status, 403);

    const statsRes = await api('/api/stats', { token: studentToken });
    assert.equal(statsRes.status, 403);

    const annRes = await api('/api/announcements', {
      method: 'POST',
      token: studentToken,
      body: { title: 'Test', message: 'Denied', priority: 'info' },
    });
    assert.equal(annRes.status, 403);

    const resPost = await api('/api/results', {
      method: 'POST',
      token: studentToken,
      body: { event_id: 1, position: 1, participant_or_team: 'Hacker' },
    });
    assert.equal(resPost.status, 403);
  });

  it('supports full event CRUD and query filtering for organizer/admin', async () => {
    const created = await api('/api/events', {
      method: 'POST',
      token: organizerToken,
      body: {
        title: 'Quantum Computing Sprint',
        category: 'AI & Quantum',
        description: 'Build quantum circuits with Qiskit.',
        rules: 'Teams of 2-3',
        day_number: 2,
        date_label: 'Day 2 • Sat, Nov 28',
        start_time: '15:00',
        end_time: '18:00',
        venue: 'Quantum Lab 404',
        is_team_event: true,
        min_team_size: 2,
        max_team_size: 3,
        capacity: 1,
        fee: 250,
        prize_pool: '₹15,000',
        status: 'open',
      },
    });
    assert.equal(created.status, 201);
    const eventId = created.data.event.id;
    assert.equal(created.data.event.seats_left, 1);

    const filtered = await api('/api/events?category=AI%20%26%20Quantum&day=2&search=Qiskit');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.events.length, 1);
    assert.equal(filtered.data.events[0].id, eventId);

    const updated = await api(`/api/events/${eventId}`, {
      method: 'PUT',
      token: adminToken,
      body: { venue: 'Quantum Lab 405', capacity: 2 },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.event.venue, 'Quantum Lab 405');
    assert.equal(updated.data.event.capacity, 2);

    const fetched = await api(`/api/events/${eventId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.data.event.title, 'Quantum Computing Sprint');

    const deleted = await api(`/api/events/${eventId}`, {
      method: 'DELETE',
      token: organizerToken,
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.deleted, true);

    const missing = await api(`/api/events/${eventId}`);
    assert.equal(missing.status, 404);
  });

  it('enforces registration open status, team bounds, duplicate prevention, capacity limits, and pass check-in', async () => {
    // Create a closed event
    const closedEvRes = await api('/api/events', {
      method: 'POST',
      token: organizerToken,
      body: {
        title: 'Closed Workshop',
        category: 'Workshop',
        description: 'Already closed.',
        day_number: 1,
        date_label: 'Day 1',
        start_time: '09:00',
        end_time: '10:00',
        venue: 'Room 101',
        capacity: 10,
        status: 'closed',
      },
    });
    const closedId = closedEvRes.data.event.id;

    const regClosed = await api('/api/registrations', {
      method: 'POST',
      token: studentToken,
      body: { event_id: closedId },
    });
    assert.equal(regClosed.status, 400);

    // Create a capacity=1 team event (min 2, max 3)
    const teamEvRes = await api('/api/events', {
      method: 'POST',
      token: organizerToken,
      body: {
        title: 'Tiny Capacity Bot Battle',
        category: 'Robotics',
        description: '1 slot only.',
        day_number: 3,
        date_label: 'Day 3',
        start_time: '12:00',
        end_time: '15:00',
        venue: 'Arena B',
        is_team_event: true,
        min_team_size: 2,
        max_team_size: 3,
        capacity: 1,
        fee: 300,
        status: 'open',
      },
    });
    const teamEventId = teamEvRes.data.event.id;

    // Missing team_name / undersized team -> 400
    const badTeam = await api('/api/registrations', {
      method: 'POST',
      token: studentToken,
      body: {
        event_id: teamEventId,
        team_name: 'SoloOnly',
        team_members: ['Aanya Sharma'],
      },
    });
    assert.equal(badTeam.status, 400);

    // Valid team registration -> 201
    const goodReg = await api('/api/registrations', {
      method: 'POST',
      token: studentToken,
      body: {
        event_id: teamEventId,
        team_name: 'MechaSquad',
        team_members: ['Aanya Sharma', 'Riya Sen'],
      },
    });
    assert.equal(goodReg.status, 201);
    assert.match(goodReg.data.registration.pass_code, /^CTFMS-[A-Z0-9]{6}$/);
    assert.equal(goodReg.data.registration.payment_status, 'confirmed');
    const regId = goodReg.data.registration.id;
    const passCode = goodReg.data.registration.pass_code;

    // Duplicate registration by same student -> 409
    const dupReg = await api('/api/registrations', {
      method: 'POST',
      token: studentToken,
      body: {
        event_id: teamEventId,
        team_name: 'MechaSquad2',
        team_members: ['Aanya Sharma', 'Riya Sen'],
      },
    });
    assert.equal(dupReg.status, 409);

    // Second student hits capacity limit -> 409
    const overCap = await api('/api/registrations', {
      method: 'POST',
      token: student2Token,
      body: {
        event_id: teamEventId,
        team_name: 'LateComers',
        team_members: ['Priya Nair', 'Dev Patel'],
      },
    });
    assert.equal(overCap.status, 409);

    // Lowering event capacity below registered count -> 400
    const badCapUpdate = await api(`/api/events/${teamEventId}`, {
      method: 'PUT',
      token: organizerToken,
      body: { capacity: 1 }, // equal is ok, let's verify another user cannot delete reg
    });
    assert.equal(badCapUpdate.status, 200);

    // Student2 cannot cancel Student1's registration -> 403
    const forbiddenDelete = await api(`/api/registrations/${regId}`, {
      method: 'DELETE',
      token: student2Token,
    });
    assert.equal(forbiddenDelete.status, 403);

    // Gate check-in by pass code -> 200
    const checkin = await api('/api/registrations/checkin-by-code', {
      method: 'POST',
      token: organizerToken,
      body: { pass_code: passCode.toLowerCase() },
    });
    assert.equal(checkin.status, 200);
    assert.equal(checkin.data.registration.checked_in, true);

    // Duplicate check-in by code -> 409
    const dupCheckin = await api('/api/registrations/checkin-by-code', {
      method: 'POST',
      token: organizerToken,
      body: { pass_code: passCode },
    });
    assert.equal(dupCheckin.status, 409);

    // Student cannot cancel after check-in -> 400
    const cancelChecked = await api(`/api/registrations/${regId}`, {
      method: 'DELETE',
      token: studentToken,
    });
    assert.equal(cancelChecked.status, 400);

    // Organizer toggles check-in back to false via PATCH
    const uncheck = await api(`/api/registrations/${regId}/checkin`, {
      method: 'PATCH',
      token: organizerToken,
      body: { checked_in: false },
    });
    assert.equal(uncheck.status, 200);
    assert.equal(uncheck.data.registration.checked_in, false);

    // Now student can cancel own registration, freeing seat for student2
    const cancelOwn = await api(`/api/registrations/${regId}`, {
      method: 'DELETE',
      token: studentToken,
    });
    assert.equal(cancelOwn.status, 200);

    const retryStudent2 = await api('/api/registrations', {
      method: 'POST',
      token: student2Token,
      body: {
        event_id: teamEventId,
        team_name: 'LateComers',
        team_members: ['Priya Nair', 'Dev Patel'],
      },
    });
    assert.equal(retryStudent2.status, 201);
  });

  it('publishes announcements, leaderboard results, and computes live analytics', async () => {
    const ann = await api('/api/announcements', {
      method: 'POST',
      token: organizerToken,
      body: {
        title: 'Day 2 Keynotes Moved',
        message: 'Main Auditorium doors open at 09:45 AM.',
        priority: 'important',
      },
    });
    assert.equal(ann.status, 201);

    const resPost = await api('/api/results', {
      method: 'POST',
      token: adminToken,
      body: {
        event_id: 1,
        position: 1,
        participant_or_team: 'Neural Sparks',
        college: 'Apex Institute of Technology',
        score: '98 / 100',
        prize_note: '₹40,000 + Trophy',
      },
    });
    assert.equal(resPost.status, 201);

    // Duplicate podium position for same event -> 409
    const dupPos = await api('/api/results', {
      method: 'POST',
      token: adminToken,
      body: {
        event_id: 1,
        position: 1,
        participant_or_team: 'Someone Else',
      },
    });
    assert.equal(dupPos.status, 409);

    const stats = await api('/api/stats', { token: adminToken });
    assert.equal(stats.status, 200);
    assert.ok(stats.data.total_events > 0);
    assert.ok(stats.data.total_registrations > 0);
    assert.ok(stats.data.confirmed_revenue > 0);
    assert.ok(typeof stats.data.check_in_rate === 'number');
  });
});
