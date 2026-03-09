import 'dotenv/config';
import { createServer } from 'http';
import app from './app.js';
import { initSocket } from './sockets/index.js';
import { testConnection } from './db/pool.js';

const PORT = process.env.PORT || 3000;

// Create a raw HTTP server from the Express app so that
// Socket.io can attach to it alongside Express.
const httpServer = createServer(app);
initSocket(httpServer);

async function start() {
  // Verify the database is reachable before accepting traffic.
  await testConnection();
  httpServer.listen(PORT, () => {
    console.info(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV}]`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
