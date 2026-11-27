import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');
export const DEFAULT_DB_PATH = path.join(ROOT_DIR, 'backend', 'data', 'ctfms.sqlite');

export function getConfig() {
  return {
    port: Number(process.env.PORT || 3000),
    dbPath: process.env.DB_PATH || DEFAULT_DB_PATH,
    tokenSecret: process.env.TOKEN_SECRET || 'ctfms-dev-secret-change-in-production-2026',
    tokenTtlSeconds: Number(process.env.TOKEN_TTL_SECONDS || 60 * 60 * 24 * 7),
  };
}
