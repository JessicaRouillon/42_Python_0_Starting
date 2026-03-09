import nodemailer from 'nodemailer';

/**
 * Creates a nodemailer transporter using SMTP credentials from the .env file.
 * Called on each send rather than once at startup so that config changes
 * are picked up without restarting the server.
 */
function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

/**
 * Send an account verification email.
 * Called after a user registers — they cannot log in until they click this link.
 *
 * @param {string} email - The recipient's email address.
 * @param {string} token - The unique verification token stored in the DB.
 */
export async function sendVerificationEmail(email, token) {
  const url = `${process.env.FRONTEND_URL}/verify-email/${token}`;

  await createTransporter().sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: 'Verify your Matcha account',
    html: `
      <h2>Welcome to Matcha 🌸</h2>
      <p>Click the link below to verify your email address:</p>
      <a href="${url}">${url}</a>
      <p>This link expires in 24 hours.</p>
    `,
  });
}

/**
 * Send a password reset email.
 * The token expires in 1 hour (enforced in the DB via reset_token_expires_at).
 *
 * @param {string} email - The recipient's email address.
 * @param {string} token - The unique reset token stored in the DB.
 */
export async function sendPasswordResetEmail(email, token) {
  const url = `${process.env.FRONTEND_URL}/reset-password/${token}`;

  await createTransporter().sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: 'Reset your Matcha password',
    html: `
      <h2>Password Reset</h2>
      <p>Click the link below to reset your password:</p>
      <a href="${url}">${url}</a>
      <p>This link expires in 1 hour.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `,
  });
}
