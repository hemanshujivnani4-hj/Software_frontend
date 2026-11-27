import fs from 'node:fs';
import path from 'node:path';
import { FRONTEND_DIR } from './config.js';
import { HttpError, sendJson } from './http.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerEventRoutes } from './routes/events.js';
import { registerRegistrationRoutes } from './routes/registrations.js';
import { registerCommunityRoutes } from './routes/community.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handler) {
    const keys = [];
    const regexStr = pattern
      .split('/')
      .map((segment) => {
        if (segment.startsWith(':')) {
          keys.push(segment.slice(1));
          return '([^/]+)';
        }
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('/');

    this.routes.push({
      method: method.toUpperCase(),
      regex: new RegExp(`^${regexStr}$`),
      keys,
      handler,
    });
  }

  match(method, pathname) {
    const upper = method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== upper) continue;
      const m = pathname.match(route.regex);
      if (!m) continue;
      const params = {};
      route.keys.forEach((key, idx) => {
        params[key] = decodeURIComponent(m[idx + 1]);
      });
      return { handler: route.handler, params };
    }
    return null;
  }
}

function serveStatic(pathname, res) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(FRONTEND_DIR, safePath));

  if (!resolved.startsWith(FRONTEND_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback for client routes
    if (!path.extname(safePath)) {
      filePath = path.join(FRONTEND_DIR, 'index.html');
    } else {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const content = fs.readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': content.length,
  });
  res.end(content);
}

/**
 * Create the Node HTTP request handler for CTFMS API + frontend static assets.
 */
export function createApp({ db, config }) {
  const router = new Router();

  router.add('GET', '/api/health', async (req, res) => {
    sendJson(res, 200, { ok: true, service: 'CTFMS' });
  });

  registerAuthRoutes(router, { db, config });
  registerEventRoutes(router, { db, config });
  registerRegistrationRoutes(router, { db, config });
  registerCommunityRoutes(router, { db, config });

  return async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (pathname.startsWith('/api/')) {
      const matched = router.match(req.method, pathname);
      if (!matched) {
        sendJson(res, 404, { error: `API endpoint not found: ${req.method} ${pathname}` });
        return;
      }

      try {
        await matched.handler(req, res, {
          params: matched.params,
          query: url.searchParams,
        });
      } catch (err) {
        if (err instanceof HttpError) {
          const payload = { error: err.message };
          if (err.details !== undefined) {
            Object.assign(payload, err.details);
          }
          sendJson(res, err.status, payload);
        } else {
          console.error('Unhandled API error:', err);
          sendJson(res, 500, { error: 'Internal server error.' });
        }
      }
      return;
    }

    serveStatic(pathname, res);
  };
}
