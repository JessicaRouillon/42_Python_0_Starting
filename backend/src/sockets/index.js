import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';

// The Socket.io server instance — exported so other parts of the app
// (e.g. controllers) can emit events directly to specific users.
let io;

/**
 * Initialize Socket.io on the HTTP server.
 * Called once in index.js right after the HTTP server is created.
 *
 * @param {import('http').Server} httpServer
 */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost',
      credentials: true,
    },
  });

  // ----------------------------------------------------------------
  // Authentication middleware for Socket.io
  //
  // Every socket connection must provide a valid JWT in the handshake.
  // The frontend sends it like this:
  //   const socket = io({ auth: { token: 'Bearer xxx' } });
  //
  // If the token is missing or invalid, the connection is rejected
  // before any event handler runs.
  // ----------------------------------------------------------------
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = payload.sub; // attach userId to the socket for later use
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  // ----------------------------------------------------------------
  // Connection handler
  // Runs every time a user opens the app and connects their socket.
  // ----------------------------------------------------------------
  io.on('connection', async (socket) => {
    const userId = socket.userId;

    // Each user joins their own private room named after their ID.
    // This lets us send events to a specific user from anywhere in the app:
    //   io.to(`user:${userId}`).emit('notification:new', data);
    socket.join(`user:${userId}`);

    // Mark the user as online in the database.
    await query('UPDATE users SET is_online = TRUE WHERE id = $1', [userId]);

    // Broadcast to everyone that this user is now online.
    io.emit('user:online', { userId });

    // --------------------------------------------------------------
    // Event: message:send
    // Emitted by the frontend when a user sends a chat message.
    // --------------------------------------------------------------
    socket.on('message:send', async ({ receiverId, content }) => {
      if (!content?.trim()) {
        return;
      }

      // Only allow messaging between matched users (mutual likes).
      // This query checks that both users have liked each other.
      const match = await query(
        `SELECT 1 FROM likes l1
         JOIN likes l2
           ON l1.liker_id = l2.liked_id
          AND l1.liked_id = l2.liker_id
         WHERE l1.liker_id = $1 AND l1.liked_id = $2`,
        [userId, receiverId]
      );

      if (match.rowCount === 0) {
        return socket.emit('error', { message: 'You can only message matched users' });
      }

      // Save the message in the database.
      const result = await query(
        `INSERT INTO messages (sender_id, receiver_id, content)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [userId, receiverId, content.trim()]
      );

      const message = result.rows[0];

      // Send the message to the receiver's private room.
      io.to(`user:${receiverId}`).emit('message:receive', message);

      // Confirm to the sender that the message was delivered.
      socket.emit('message:sent', message);

      // Create a notification for the receiver.
      await createNotification(receiverId, userId, 'message');
    });

    // --------------------------------------------------------------
    // Event: disconnect
    // Runs automatically when the user closes the tab or loses connection.
    // --------------------------------------------------------------
    socket.on('disconnect', async () => {
      await query(
        'UPDATE users SET is_online = FALSE, last_seen_at = NOW() WHERE id = $1',
        [userId]
      );

      // Broadcast to everyone that this user is now offline.
      io.emit('user:offline', { userId, lastSeen: new Date() });
    });
  });

  return io;
}

/**
 * Create a notification in the database and emit it in real time
 * to the recipient's private socket room.
 *
 * Called from controllers when events happen (like, profile view, etc.)
 *
 * @param {string} userId      - The user who receives the notification.
 * @param {string} fromUserId  - The user who triggered the event.
 * @param {string} type        - One of: 'like' | 'unlike' | 'match' | 'profile_view' | 'message'
 */
export async function createNotification(userId, fromUserId, type) {
  const result = await query(
    `INSERT INTO notifications (user_id, from_user_id, type)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [userId, fromUserId, type]
  );

  const notification = result.rows[0];

  // Emit to the recipient if they are currently connected.
  if (io) {
    io.to(`user:${userId}`).emit('notification:new', notification);
  }

  return notification;
}

export { io };
