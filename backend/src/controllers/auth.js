import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/email.js';

const BCRYPT_ROUNDS = 12;

/**
 * Generate a signed JWT for a given user ID.
 * The token contains the user's ID in the 'sub' (subject) field.
 * It is signed with JWT_SECRET so it cannot be forged.
 */
function generateToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

// POST /api/auth/register
export async function register(req, res, next) {
  try {
    const { username, email, first_name, last_name, password } = req.body;

    // Check that username and email are not already taken.
    const exists = await query(
      'SELECT id FROM users WHERE username = $1 OR email = $2',
      [username, email]
    );
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: { message: 'Username or email already taken' } });
    }

    // Hash the password — never store plain text passwords.
    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Generate a unique token for email verification.
    const verify_token = uuidv4();

    const result = await query(
      `INSERT INTO users (username, email, first_name, last_name, password_hash, verify_token)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, username, email`,
      [username, email, first_name, last_name, password_hash, verify_token]
    );

    const user = result.rows[0];

    // Send the verification email — user cannot log in until they click the link.
    await sendVerificationEmail(email, verify_token);

    res.status(201).json({
      message: 'Registration successful. Please check your email to verify your account.',
      user: { id: user.id, username: user.username },
    });
  } catch (err) {
    next(err); // passes the error to errorHandler
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  try {
    const { username, password } = req.body;

    const result = await query(
      'SELECT id, username, email, password_hash, is_verified FROM users WHERE username = $1',
      [username]
    );

    const user = result.rows[0];

    // We use the same error message whether the username doesn't exist or the
    // password is wrong — this prevents attackers from guessing valid usernames.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: { message: 'Invalid credentials' } });
    }

    if (!user.is_verified) {
      return res.status(403).json({ error: { message: 'Please verify your email first' } });
    }

    // Mark the user as online.
    await query(
      'UPDATE users SET is_online = TRUE, last_seen_at = NOW() WHERE id = $1',
      [user.id]
    );

    const token = generateToken(user.id);

    res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/verify/:token
export async function verifyEmail(req, res, next) {
  try {
    const { token } = req.params;

    const result = await query(
      `UPDATE users SET is_verified = TRUE, verify_token = NULL
       WHERE verify_token = $1
       RETURNING id`,
      [token]
    );

    if (result.rowCount === 0) {
      return res.status(400).json({ error: { message: 'Invalid or expired verification link' } });
    }

    res.json({ message: 'Email verified successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/forgot-password
export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;

    const result = await query('SELECT id FROM users WHERE email = $1', [email]);

    // Always respond with the same message whether the email exists or not.
    // This prevents attackers from discovering which emails are registered.
    if (result.rows.length > 0) {
      const reset_token = uuidv4();
      const expires = new Date(Date.now() + 60 * 60 * 1000); // expires in 1 hour

      await query(
        'UPDATE users SET reset_token = $1, reset_token_expires_at = $2 WHERE id = $3',
        [reset_token, expires, result.rows[0].id]
      );

      await sendPasswordResetEmail(email, reset_token);
    }

    res.json({ message: 'If this email exists, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/reset-password
export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;

    // Check that the token exists and has not expired.
    const result = await query(
      `SELECT id FROM users
       WHERE reset_token = $1 AND reset_token_expires_at > NOW()`,
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: { message: 'Invalid or expired reset token' } });
    }

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Save the new password and clear the reset token so it cannot be reused.
    await query(
      `UPDATE users
       SET password_hash = $1, reset_token = NULL, reset_token_expires_at = NULL
       WHERE id = $2`,
      [password_hash, result.rows[0].id]
    );

    res.json({ message: 'Password reset successfully.' });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/logout
export async function logout(req, res, next) {
  try {
    // The token is optional on logout — the user may already have an expired token.
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        await query(
          'UPDATE users SET is_online = FALSE, last_seen_at = NOW() WHERE id = $1',
          [payload.sub]
        );
      } catch {
        // Token is invalid or expired — that's fine, we still log them out.
      }
    }

    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}
