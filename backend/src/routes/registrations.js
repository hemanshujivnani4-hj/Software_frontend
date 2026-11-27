import crypto from 'node:crypto';
import { requireAuth, requireRole } from '../auth.js';
import { HttpError, isNonEmptyString, parsePositiveInt, readJsonBody, sendJson } from '../http.js';

const PASS_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generatePassCode(db) {
  for (let attempt = 0; attempt < 15; attempt++) {
    let suffix = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      suffix += PASS_ALPHABET[bytes[i] % PASS_ALPHABET.length];
    }
    const code = `CTFMS-${suffix}`;
    const exists = db.prepare('SELECT 1 FROM registrations WHERE pass_code = ?').get(code);
    if (!exists) return code;
  }
  throw new HttpError(500, 'Failed to generate unique pass code.');
}

const REG_SELECT = `
  SELECT
    r.*,
    e.title AS event_title,
    e.category AS event_category,
    e.day_number AS event_day_number,
    e.date_label AS event_date_label,
    e.start_time AS event_start_time,
    e.end_time AS event_end_time,
    e.venue AS event_venue,
    e.is_team_event AS event_is_team_event,
    e.fee AS event_fee,
    e.status AS event_status,
    u.name AS user_name,
    u.email AS user_email,
    u.college AS user_college,
    u.department AS user_department,
    u.phone AS user_phone
  FROM registrations r
  JOIN events e ON e.id = r.event_id
  JOIN users u ON u.id = r.user_id
`;

function formatRegistration(row) {
  if (!row) return null;
  let teamMembers = [];
  try {
    teamMembers = JSON.parse(row.team_members_json || '[]');
    if (!Array.isArray(teamMembers)) teamMembers = [];
  } catch {
    teamMembers = [];
  }
  return {
    ...row,
    checked_in: Boolean(row.checked_in),
    event_is_team_event: Boolean(row.event_is_team_event),
    team_members: teamMembers,
  };
}

export function registerRegistrationRoutes(router, { db, config }) {
  router.add('GET', '/api/registrations/my', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    const rows = db
      .prepare(
        `${REG_SELECT} WHERE r.user_id = ? ORDER BY e.day_number ASC, e.start_time ASC, r.created_at DESC`
      )
      .all(user.id);

    sendJson(res, 200, { registrations: rows.map(formatRegistration) });
  });

  router.add('GET', '/api/registrations', async (req, res, { query }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const clauses = [];
    const params = [];

    const eventIdParam = query.get('event_id');
    if (eventIdParam && eventIdParam !== 'all') {
      clauses.push('r.event_id = ?');
      params.push(parsePositiveInt(eventIdParam, 'event_id'));
    }

    const checkedInParam = query.get('checked_in');
    if (checkedInParam === '1' || checkedInParam === 'true') {
      clauses.push('r.checked_in = 1');
    } else if (checkedInParam === '0' || checkedInParam === 'false') {
      clauses.push('r.checked_in = 0');
    }

    const search = query.get('search');
    if (search && search.trim()) {
      const pattern = `%${search.trim().toLowerCase()}%`;
      clauses.push(
        '(lower(r.pass_code) LIKE ? OR lower(r.team_name) LIKE ? OR lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(e.title) LIKE ?)'
      );
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`${REG_SELECT} ${whereSql} ORDER BY r.created_at DESC, r.id DESC`)
      .all(...params);

    sendJson(res, 200, { registrations: rows.map(formatRegistration) });
  });

  router.add('POST', '/api/registrations', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    const body = await readJsonBody(req);

    const eventId = parsePositiveInt(body.event_id, 'event_id');

    db.exec('BEGIN IMMEDIATE');
    try {
      const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
      if (!event) {
        throw new HttpError(404, 'Event not found.');
      }

      if (event.status !== 'open') {
        throw new HttpError(400, `Registrations are not open for "${event.title}" (status: ${event.status}).`);
      }

      const duplicate = db
        .prepare('SELECT id FROM registrations WHERE event_id = ? AND user_id = ?')
        .get(eventId, user.id);
      if (duplicate) {
        throw new HttpError(409, 'You are already registered for this event.');
      }

      const countRow = db
        .prepare('SELECT COUNT(*) AS count FROM registrations WHERE event_id = ?')
        .get(eventId);
      if (countRow.count >= event.capacity) {
        throw new HttpError(409, 'This event has reached maximum capacity.');
      }

      let teamName = '';
      let teamMembers = [];

      if (event.is_team_event) {
        teamName = typeof body.team_name === 'string' ? body.team_name.trim() : '';
        if (!isNonEmptyString(teamName)) {
          throw new HttpError(400, 'Team name is required for team events.');
        }

        const rawMembers = Array.isArray(body.team_members) ? body.team_members : [];
        teamMembers = rawMembers
          .map((m) => (typeof m === 'string' ? m.trim() : ''))
          .filter(Boolean);

        if (
          teamMembers.length < event.min_team_size ||
          teamMembers.length > event.max_team_size
        ) {
          throw new HttpError(
            400,
            `Team size must be between ${event.min_team_size} and ${event.max_team_size} members (received ${teamMembers.length}).`
          );
        }
      }

      const passCode = generatePassCode(db);
      const paymentStatus = event.fee === 0 ? 'waived' : 'confirmed';

      const result = db
        .prepare(
          `INSERT INTO registrations (
            event_id, user_id, pass_code, team_name, team_members_json, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          eventId,
          user.id,
          passCode,
          teamName,
          JSON.stringify(teamMembers),
          paymentStatus
        );

      db.exec('COMMIT');

      const created = db
        .prepare(`${REG_SELECT} WHERE r.id = ?`)
        .get(result.lastInsertRowid);

      sendJson(res, 201, { registration: formatRegistration(created) });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  router.add('POST', '/api/registrations/checkin-by-code', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const body = await readJsonBody(req);
    const passCode = typeof body.pass_code === 'string' ? body.pass_code.trim().toUpperCase() : '';
    if (!isNonEmptyString(passCode)) {
      throw new HttpError(400, 'Pass code is required.');
    }

    const row = db
      .prepare(`${REG_SELECT} WHERE upper(r.pass_code) = ?`)
      .get(passCode);

    if (!row) {
      throw new HttpError(404, `No registration found for pass code "${passCode}".`);
    }

    if (row.checked_in) {
      throw new HttpError(409, `Pass ${row.pass_code} is already checked in.`, {
        registration: formatRegistration(row),
      });
    }

    db.prepare(
      `UPDATE registrations SET checked_in = 1, checked_in_at = datetime('now') WHERE id = ?`
    ).run(row.id);

    const updated = db.prepare(`${REG_SELECT} WHERE r.id = ?`).get(row.id);
    sendJson(res, 200, {
      message: `Checked in ${updated.user_name} for ${updated.event_title}.`,
      registration: formatRegistration(updated),
    });
  });

  router.add('PATCH', '/api/registrations/:id/checkin', async (req, res, { params }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const id = parsePositiveInt(params.id, 'registration id');
    const existing = db.prepare('SELECT id, checked_in FROM registrations WHERE id = ?').get(id);
    if (!existing) {
      throw new HttpError(404, 'Registration not found.');
    }

    const body = await readJsonBody(req);
    const nextState =
      typeof body.checked_in === 'boolean' ? (body.checked_in ? 1 : 0) : existing.checked_in ? 0 : 1;

    db.prepare(
      `UPDATE registrations
       SET checked_in = ?, checked_in_at = CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END
       WHERE id = ?`
    ).run(nextState, nextState, id);

    const updated = db.prepare(`${REG_SELECT} WHERE r.id = ?`).get(id);
    sendJson(res, 200, { registration: formatRegistration(updated) });
  });

  router.add('DELETE', '/api/registrations/:id', async (req, res, { params }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    const id = parsePositiveInt(params.id, 'registration id');

    const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(id);
    if (!reg) {
      throw new HttpError(404, 'Registration not found.');
    }

    const isPrivileged = user.role === 'organizer' || user.role === 'admin';
    if (!isPrivileged && reg.user_id !== user.id) {
      throw new HttpError(403, 'You can only cancel your own registrations.');
    }
    if (!isPrivileged && reg.checked_in) {
      throw new HttpError(400, 'Checked-in passes cannot be cancelled by participants.');
    }

    db.prepare('DELETE FROM registrations WHERE id = ?').run(id);
    sendJson(res, 200, { deleted: true, id });
  });
}
