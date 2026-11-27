import { requireAuth, requireRole } from '../auth.js';
import { HttpError, isNonEmptyString, parsePositiveInt, readJsonBody, sendJson } from '../http.js';

const VALID_STATUSES = new Set(['open', 'closed', 'completed', 'draft']);

const EVENT_SELECT = `
  SELECT
    e.*,
    COUNT(r.id) AS registered_count,
    MAX(0, e.capacity - COUNT(r.id)) AS seats_left
  FROM events e
  LEFT JOIN registrations r ON r.event_id = e.id
`;

function formatEvent(row) {
  if (!row) return null;
  return {
    ...row,
    is_team_event: Boolean(row.is_team_event),
    registered_count: Number(row.registered_count || 0),
    seats_left: Number(row.seats_left || 0),
  };
}

function validateEventPayload(body, existing = null) {
  const title = body.title !== undefined ? String(body.title).trim() : existing?.title;
  const category = body.category !== undefined ? String(body.category).trim() : existing?.category;
  const description =
    body.description !== undefined ? String(body.description).trim() : existing?.description;
  const rules = body.rules !== undefined ? String(body.rules).trim() : existing?.rules ?? '';
  const day_number =
    body.day_number !== undefined ? Number(body.day_number) : existing?.day_number;
  const date_label =
    body.date_label !== undefined ? String(body.date_label).trim() : existing?.date_label;
  const start_time =
    body.start_time !== undefined ? String(body.start_time).trim() : existing?.start_time;
  const end_time = body.end_time !== undefined ? String(body.end_time).trim() : existing?.end_time;
  const venue = body.venue !== undefined ? String(body.venue).trim() : existing?.venue;

  const is_team_event =
    body.is_team_event !== undefined
      ? body.is_team_event ? 1 : 0
      : existing?.is_team_event
        ? 1
        : 0;

  let min_team_size =
    body.min_team_size !== undefined
      ? Number(body.min_team_size)
      : existing?.min_team_size ?? 1;
  let max_team_size =
    body.max_team_size !== undefined
      ? Number(body.max_team_size)
      : existing?.max_team_size ?? 1;

  if (!is_team_event) {
    min_team_size = 1;
    max_team_size = 1;
  }

  const capacity = body.capacity !== undefined ? Number(body.capacity) : existing?.capacity;
  const fee = body.fee !== undefined ? Number(body.fee) : existing?.fee ?? 0;
  const prize_pool =
    body.prize_pool !== undefined ? String(body.prize_pool).trim() : existing?.prize_pool ?? '';
  const coordinator_name =
    body.coordinator_name !== undefined
      ? String(body.coordinator_name).trim()
      : existing?.coordinator_name ?? '';
  const coordinator_contact =
    body.coordinator_contact !== undefined
      ? String(body.coordinator_contact).trim()
      : existing?.coordinator_contact ?? '';
  const status =
    body.status !== undefined ? String(body.status).trim().toLowerCase() : existing?.status ?? 'open';

  if (
    !isNonEmptyString(title) ||
    !isNonEmptyString(category) ||
    !isNonEmptyString(description) ||
    !isNonEmptyString(date_label) ||
    !isNonEmptyString(start_time) ||
    !isNonEmptyString(end_time) ||
    !isNonEmptyString(venue)
  ) {
    throw new HttpError(
      400,
      'Required fields: title, category, description, date_label, start_time, end_time, venue.'
    );
  }

  if (!Number.isInteger(day_number) || day_number < 1) {
    throw new HttpError(400, 'day_number must be an integer >= 1.');
  }
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new HttpError(400, 'capacity must be an integer >= 1.');
  }
  if (!Number.isInteger(fee) || fee < 0) {
    throw new HttpError(400, 'fee must be a non-negative integer.');
  }
  if (
    !Number.isInteger(min_team_size) ||
    min_team_size < 1 ||
    !Number.isInteger(max_team_size) ||
    max_team_size < min_team_size
  ) {
    throw new HttpError(400, 'Team size bounds must satisfy 1 <= min_team_size <= max_team_size.');
  }
  if (!VALID_STATUSES.has(status)) {
    throw new HttpError(400, 'status must be one of: open, closed, completed, draft.');
  }

  return {
    title,
    category,
    description,
    rules,
    day_number,
    date_label,
    start_time,
    end_time,
    venue,
    is_team_event,
    min_team_size,
    max_team_size,
    capacity,
    fee,
    prize_pool,
    coordinator_name,
    coordinator_contact,
    status,
  };
}

export function registerEventRoutes(router, { db, config }) {
  router.add('GET', '/api/events', async (req, res, { query }) => {
    const clauses = [];
    const params = [];

    const category = query.get('category');
    if (category && category.toLowerCase() !== 'all') {
      clauses.push('lower(e.category) = ?');
      params.push(category.trim().toLowerCase());
    }

    const day = query.get('day');
    if (day && day.toLowerCase() !== 'all') {
      const dayNum = Number(day);
      if (!Number.isInteger(dayNum) || dayNum < 1) {
        throw new HttpError(400, 'Invalid day filter.');
      }
      clauses.push('e.day_number = ?');
      params.push(dayNum);
    }

    const status = query.get('status');
    if (status && status.toLowerCase() !== 'all') {
      clauses.push('lower(e.status) = ?');
      params.push(status.trim().toLowerCase());
    }

    const search = query.get('search');
    if (search && search.trim()) {
      const pattern = `%${search.trim().toLowerCase()}%`;
      clauses.push(
        '(lower(e.title) LIKE ? OR lower(e.description) LIKE ? OR lower(e.venue) LIKE ? OR lower(e.category) LIKE ?)'
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `${EVENT_SELECT} ${whereSql} GROUP BY e.id ORDER BY e.day_number ASC, e.start_time ASC, e.id ASC`
      )
      .all(...params);

    const categoryRows = db
      .prepare('SELECT DISTINCT category FROM events ORDER BY category ASC')
      .all();

    sendJson(res, 200, {
      events: rows.map(formatEvent),
      categories: categoryRows.map((c) => c.category),
    });
  });

  router.add('GET', '/api/events/:id', async (req, res, { params }) => {
    const id = parsePositiveInt(params.id, 'event id');
    const row = db
      .prepare(`${EVENT_SELECT} WHERE e.id = ? GROUP BY e.id`)
      .get(id);

    if (!row) {
      throw new HttpError(404, 'Event not found.');
    }

    sendJson(res, 200, { event: formatEvent(row) });
  });

  router.add('POST', '/api/events', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const body = await readJsonBody(req);
    const data = validateEventPayload(body);

    const result = db
      .prepare(
        `INSERT INTO events (
          title, category, description, rules, day_number, date_label,
          start_time, end_time, venue, is_team_event, min_team_size, max_team_size,
          capacity, fee, prize_pool, coordinator_name, coordinator_contact, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.title,
        data.category,
        data.description,
        data.rules,
        data.day_number,
        data.date_label,
        data.start_time,
        data.end_time,
        data.venue,
        data.is_team_event,
        data.min_team_size,
        data.max_team_size,
        data.capacity,
        data.fee,
        data.prize_pool,
        data.coordinator_name || user.name,
        data.coordinator_contact || user.phone || '',
        data.status,
        user.id
      );

    const created = db
      .prepare(`${EVENT_SELECT} WHERE e.id = ? GROUP BY e.id`)
      .get(result.lastInsertRowid);

    sendJson(res, 201, { event: formatEvent(created) });
  });

  router.add('PUT', '/api/events/:id', async (req, res, { params }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const id = parsePositiveInt(params.id, 'event id');
    const existing = db
      .prepare(`${EVENT_SELECT} WHERE e.id = ? GROUP BY e.id`)
      .get(id);

    if (!existing) {
      throw new HttpError(404, 'Event not found.');
    }

    const body = await readJsonBody(req);
    const data = validateEventPayload(body, existing);

    if (data.capacity < Number(existing.registered_count || 0)) {
      throw new HttpError(
        400,
        `Capacity (${data.capacity}) cannot be lower than current registrations (${existing.registered_count}).`
      );
    }

    db.prepare(
      `UPDATE events SET
        title = ?, category = ?, description = ?, rules = ?, day_number = ?, date_label = ?,
        start_time = ?, end_time = ?, venue = ?, is_team_event = ?, min_team_size = ?,
        max_team_size = ?, capacity = ?, fee = ?, prize_pool = ?, coordinator_name = ?,
        coordinator_contact = ?, status = ?
      WHERE id = ?`
    ).run(
      data.title,
      data.category,
      data.description,
      data.rules,
      data.day_number,
      data.date_label,
      data.start_time,
      data.end_time,
      data.venue,
      data.is_team_event,
      data.min_team_size,
      data.max_team_size,
      data.capacity,
      data.fee,
      data.prize_pool,
      data.coordinator_name,
      data.coordinator_contact,
      data.status,
      id
    );

    const updated = db
      .prepare(`${EVENT_SELECT} WHERE e.id = ? GROUP BY e.id`)
      .get(id);

    sendJson(res, 200, { event: formatEvent(updated) });
  });

  router.add('DELETE', '/api/events/:id', async (req, res, { params }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const id = parsePositiveInt(params.id, 'event id');
    const result = db.prepare('DELETE FROM events WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Event not found.');
    }

    sendJson(res, 200, { deleted: true, id });
  });
}
