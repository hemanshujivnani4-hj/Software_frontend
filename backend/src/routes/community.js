import { requireAuth, requireRole } from '../auth.js';
import { HttpError, isNonEmptyString, parsePositiveInt, readJsonBody, sendJson } from '../http.js';

const PRIORITIES = new Set(['info', 'important', 'urgent']);

export function registerCommunityRoutes(router, { db, config }) {
  // Public day-by-day fest schedule
  router.add('GET', '/api/schedule', async (req, res) => {
    const rows = db
      .prepare(
        `SELECT
          e.*,
          COUNT(r.id) AS registered_count,
          MAX(0, e.capacity - COUNT(r.id)) AS seats_left
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        WHERE e.status != 'draft'
        GROUP BY e.id
        ORDER BY e.day_number ASC, e.start_time ASC, e.id ASC`
      )
      .all();

    const dayMap = new Map();
    const events = rows.map((row) => {
      const ev = {
        ...row,
        is_team_event: Boolean(row.is_team_event),
        registered_count: Number(row.registered_count || 0),
        seats_left: Number(row.seats_left || 0),
      };
      if (!dayMap.has(ev.day_number)) {
        dayMap.set(ev.day_number, {
          day_number: ev.day_number,
          date_label: ev.date_label,
          events: [],
        });
      }
      dayMap.get(ev.day_number).events.push(ev);
      return ev;
    });

    sendJson(res, 200, {
      days: Array.from(dayMap.values()),
      events,
    });
  });

  // Announcements
  router.add('GET', '/api/announcements', async (req, res) => {
    const rows = db
      .prepare(
        `SELECT
          a.*,
          u.name AS author_name,
          u.role AS author_role
        FROM announcements a
        LEFT JOIN users u ON u.id = a.author_id
        ORDER BY
          CASE a.priority WHEN 'urgent' THEN 0 WHEN 'important' THEN 1 ELSE 2 END ASC,
          a.created_at DESC,
          a.id DESC`
      )
      .all();

    sendJson(res, 200, { announcements: rows });
  });

  router.add('POST', '/api/announcements', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const body = await readJsonBody(req);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const priority =
      typeof body.priority === 'string' ? body.priority.trim().toLowerCase() : 'info';

    if (!isNonEmptyString(title) || !isNonEmptyString(message)) {
      throw new HttpError(400, 'Announcement title and message are required.');
    }
    if (!PRIORITIES.has(priority)) {
      throw new HttpError(400, 'Priority must be one of: info, important, urgent.');
    }

    const resInsert = db
      .prepare(
        `INSERT INTO announcements (title, message, priority, author_id)
         VALUES (?, ?, ?, ?)`
      )
      .run(title, message, priority, user.id);

    const created = db
      .prepare(
        `SELECT a.*, u.name AS author_name, u.role AS author_role
         FROM announcements a
         LEFT JOIN users u ON u.id = a.author_id
         WHERE a.id = ?`
      )
      .get(resInsert.lastInsertRowid);

    sendJson(res, 201, { announcement: created });
  });

  router.add('DELETE', '/api/announcements/:id', async (req, res, { params }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const id = parsePositiveInt(params.id, 'announcement id');
    const result = db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Announcement not found.');
    }

    sendJson(res, 200, { deleted: true, id });
  });

  // Results / Leaderboard
  router.add('GET', '/api/results', async (req, res, { query }) => {
    const clauses = [];
    const params = [];

    const eventIdParam = query.get('event_id');
    if (eventIdParam && eventIdParam !== 'all') {
      clauses.push('res.event_id = ?');
      params.push(parsePositiveInt(eventIdParam, 'event_id'));
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT
          res.*,
          e.title AS event_title,
          e.category AS event_category,
          e.day_number AS event_day_number,
          e.date_label AS event_date_label,
          e.prize_pool AS event_prize_pool,
          u.name AS publisher_name
        FROM results res
        JOIN events e ON e.id = res.event_id
        LEFT JOIN users u ON u.id = res.published_by
        ${whereSql}
        ORDER BY e.day_number ASC, res.event_id ASC, res.position ASC`
      )
      .all(...params);

    const groupedMap = new Map();
    for (const row of rows) {
      if (!groupedMap.has(row.event_id)) {
        groupedMap.set(row.event_id, {
          event_id: row.event_id,
          event_title: row.event_title,
          event_category: row.event_category,
          event_date_label: row.event_date_label,
          event_prize_pool: row.event_prize_pool,
          podium: [],
        });
      }
      groupedMap.get(row.event_id).podium.push(row);
    }

    sendJson(res, 200, {
      results: rows,
      grouped: Array.from(groupedMap.values()),
    });
  });

  router.add('POST', '/api/results', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const body = await readJsonBody(req);
    const eventId = parsePositiveInt(body.event_id, 'event_id');
    const position = Number(body.position);
    const participantOrTeam =
      typeof body.participant_or_team === 'string' ? body.participant_or_team.trim() : '';
    const college = typeof body.college === 'string' ? body.college.trim() : '';
    const score = typeof body.score === 'string' ? body.score.trim() : '';
    const prizeNote = typeof body.prize_note === 'string' ? body.prize_note.trim() : '';

    if (![1, 2, 3].includes(position)) {
      throw new HttpError(400, 'position must be 1, 2, or 3.');
    }
    if (!isNonEmptyString(participantOrTeam)) {
      throw new HttpError(400, 'participant_or_team is required.');
    }

    const event = db.prepare('SELECT id FROM events WHERE id = ?').get(eventId);
    if (!event) {
      throw new HttpError(404, 'Event not found.');
    }

    const existingPos = db
      .prepare('SELECT id FROM results WHERE event_id = ? AND position = ?')
      .get(eventId, position);
    if (existingPos) {
      throw new HttpError(
        409,
        `Position #${position} is already published for this event. Remove it first to replace.`
      );
    }

    const resInsert = db
      .prepare(
        `INSERT INTO results (event_id, position, participant_or_team, college, score, prize_note, published_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(eventId, position, participantOrTeam, college, score, prizeNote, user.id);

    const created = db
      .prepare(
        `SELECT
          res.*,
          e.title AS event_title,
          e.category AS event_category,
          e.day_number AS event_day_number,
          e.date_label AS event_date_label,
          e.prize_pool AS event_prize_pool,
          u.name AS publisher_name
        FROM results res
        JOIN events e ON e.id = res.event_id
        LEFT JOIN users u ON u.id = res.published_by
        WHERE res.id = ?`
      )
      .get(resInsert.lastInsertRowid);

    sendJson(res, 201, { result: created });
  });

  router.add('DELETE', '/api/results/:id', async (req, res, { params }) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const id = parsePositiveInt(params.id, 'result id');
    const result = db.prepare('DELETE FROM results WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Result not found.');
    }

    sendJson(res, 200, { deleted: true, id });
  });

  // Public overview summary
  router.add('GET', '/api/overview', async (req, res) => {
    const eventStats = db
      .prepare(
        `SELECT
          COUNT(*) AS total_events,
          SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_events,
          COALESCE(MAX(day_number), 0) AS total_days
        FROM events
        WHERE status != 'draft'`
      )
      .get();

    const regStats = db
      .prepare('SELECT COUNT(*) AS total_registrations FROM registrations')
      .get();

    const announcementCount = db
      .prepare('SELECT COUNT(*) AS total_announcements FROM announcements')
      .get();

    const resultEvents = db
      .prepare('SELECT COUNT(DISTINCT event_id) AS events_with_results FROM results')
      .get();

    const categories = db
      .prepare(
        `SELECT category, COUNT(*) AS count
         FROM events
         WHERE status != 'draft'
         GROUP BY category
         ORDER BY count DESC`
      )
      .all();

    sendJson(res, 200, {
      total_events: Number(eventStats.total_events || 0),
      open_events: Number(eventStats.open_events || 0),
      total_days: Number(eventStats.total_days || 0),
      total_registrations: Number(regStats.total_registrations || 0),
      total_announcements: Number(announcementCount.total_announcements || 0),
      events_with_results: Number(resultEvents.events_with_results || 0),
      categories,
    });
  });

  // Organizer / Admin analytics
  router.add('GET', '/api/stats', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    requireRole(user, ['organizer', 'admin']);

    const eventCounts = db
      .prepare(
        `SELECT
          COUNT(*) AS total_events,
          SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_events,
          SUM(capacity) AS total_capacity
        FROM events`
      )
      .get();

    const regCounts = db
      .prepare(
        `SELECT
          COUNT(*) AS total_registrations,
          SUM(CASE WHEN r.checked_in = 1 THEN 1 ELSE 0 END) AS checked_in_count,
          COALESCE(SUM(CASE WHEN r.payment_status = 'confirmed' THEN e.fee ELSE 0 END), 0) AS confirmed_revenue
        FROM registrations r
        JOIN events e ON e.id = r.event_id`
      )
      .get();

    const totalRegs = Number(regCounts.total_registrations || 0);
    const checkedInCount = Number(regCounts.checked_in_count || 0);
    const checkInRate = totalRegs > 0 ? Math.round((checkedInCount / totalRegs) * 1000) / 10 : 0;

    const byCategory = db
      .prepare(
        `SELECT
          e.category,
          COUNT(DISTINCT e.id) AS events_count,
          COUNT(r.id) AS registrations_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        GROUP BY e.category
        ORDER BY registrations_count DESC`
      )
      .all();

    const byDay = db
      .prepare(
        `SELECT
          e.day_number,
          e.date_label,
          COUNT(DISTINCT e.id) AS events_count,
          COUNT(r.id) AS registrations_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        GROUP BY e.day_number, e.date_label
        ORDER BY e.day_number ASC`
      )
      .all();

    const topEvents = db
      .prepare(
        `SELECT
          e.id,
          e.title,
          e.category,
          e.capacity,
          COUNT(r.id) AS registered_count,
          SUM(CASE WHEN r.checked_in = 1 THEN 1 ELSE 0 END) AS checked_in_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        GROUP BY e.id
        ORDER BY registered_count DESC, e.id ASC
        LIMIT 5`
      )
      .all();

    sendJson(res, 200, {
      total_events: Number(eventCounts.total_events || 0),
      open_events: Number(eventCounts.open_events || 0),
      total_capacity: Number(eventCounts.total_capacity || 0),
      total_registrations: totalRegs,
      checked_in_count: checkedInCount,
      check_in_rate: checkInRate,
      confirmed_revenue: Number(regCounts.confirmed_revenue || 0),
      by_category: byCategory,
      by_day: byDay,
      top_events: topEvents,
    });
  });
}
