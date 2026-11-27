import http from 'node:http';
import { getConfig } from './config.js';
import { createDatabase } from './db.js';
import { seedDatabase } from './seed.js';
import { createApp } from './app.js';

export function startServer(customConfig = {}) {
  const config = { ...getConfig(), ...customConfig };
  const db = createDatabase(config.dbPath);
  seedDatabase(db);

  const handler = createApp({ db, config });
  const server = http.createServer(handler);

  return new Promise((resolve) => {
    server.listen(config.port, () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : config.port;
      resolve({ server, db, port, config });
    });
  });
}

// Start server when invoked directly
import { pathToFileURL } from 'node:url';
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  startServer()
    .then(({ port }) => {
      console.log(`CollegeTech Fest Management System (CTFMS) running at http://localhost:${port}`);
    })
    .catch((err) => {
      console.error('Failed to start CTFMS server:', err);
      process.exit(1);
    });
}
