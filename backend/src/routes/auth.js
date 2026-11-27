import {
  createToken,
  hashPassword,
  requireAuth,
  sanitizeUser,
  verifyPassword,
} from '../auth.js';
import { HttpError, isNonEmptyString, readJsonBody, sendJson } from '../http.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function registerAuthRoutes(router, { db, config }) {
  router.add('POST', '/api/auth/register', async (req, res) => {
    const body = await readJsonBody(req);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const college = typeof body.college === 'string' ? body.college.trim() : '';
    const department = typeof body.department === 'string' ? body.department.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

    if (!isNonEmptyString(name) || name.length < 2) {
      throw new HttpError(400, 'Full name must be at least 2 characters.');
    }
    if (!EMAIL_RE.test(email)) {
      throw new HttpError(400, 'Please provide a valid email address.');
    }
    if (password.length < 6) {
      throw new HttpError(400, 'Password must be at least 6 characters.');
    }

    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = hashPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, college, department, phone)
         VALUES (?, ?, ?, 'student', ?, ?, ?)`
      )
      .run(name, email, passwordHash, college, department, phone);

    const user = db
      .prepare(
        'SELECT id, name, email, role, college, department, phone, created_at FROM users WHERE id = ?'
      )
      .get(result.lastInsertRowid);

    const token = createToken(user, config.tokenSecret, config.tokenTtlSeconds);
    sendJson(res, 201, { user, token });
  });

  router.add('POST', '/api/auth/login', async (req, res) => {
    const body = await readJsonBody(req);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      throw new HttpError(400, 'Email and password are required.');
    }

    const userRow = db
      .prepare(
        'SELECT id, name, email, password_hash, role, college, department, phone, created_at FROM users WHERE lower(email) = ?'
      )
      .get(email);

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const user = sanitizeUser(userRow);
    const token = createToken(user, config.tokenSecret, config.tokenTtlSeconds);
    sendJson(res, 200, { user, token });
  });

  router.add('GET', '/api/auth/me', async (req, res) => {
    const user = requireAuth(req, db, config.tokenSecret);
    sendJson(res, 200, { user });
  });
}
