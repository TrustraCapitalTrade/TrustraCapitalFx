// backend/utils/email.js
import nodemailer from 'nodemailer';

/**
 * Global transporter (singleton pattern - created once)
 */
let transporter = null;

/**
 * Initializes and returns the Nodemailer transporter
 * Verifies connection on first call (async)
 * @returns {Promise<nodemailer.Transporter>}
 */
async function getTransporter() {
  if (transporter) return transporter;

  // Required env variables
  const required = ['EMAIL_HOST', 'EMAIL_USER', 'EMAIL_PASS'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required email configuration: ${missing.join(', ')}. ` +
      'Please set them in environment variables.'
    );
  }

  const port = parseInt(process.env.EMAIL_PORT || '587', 10);
  const secure = port === 465 || process.env.EMAIL_SECURE === 'true';

  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure,                      // true for 465 (SSL), false for 587 (STARTTLS)
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    // Production optimizations
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: 10000,    // 10s timeout
    greetingTimeout: 5000,
    socketTimeout: 10000,
    tls: {
      rejectUnauthorized: process.env.NODE_ENV === 'production', // Enforce valid certs in prod
    },
    // Debugging (only in dev)
    logger: process.env.NODE_ENV === 'development',
    debug: process.env.NODE_ENV === 'development',
  });

  // Verify connection (async - non-blocking for startup)
  try {
    await transporter.verify();
    console.log('Email transporter ready and verified');
  } catch (err) {
    console.error('Email transporter verification failed:', err.message);
    // Don't throw here - let the app start and fail on first real send
    // (better UX than crashing on boot)
  }

  return transporter;
}

/**
 * Send an email using the configured transporter
 * @param {Object} options
 * @param {string|string[]} options.to - Recipient(s) (comma-separated or array)
 * @param {string} options.subject - Email subject
 * @param {string} [options.text] - Plain text version
 * @param {string} [options.html] - HTML version
 * @param {string} [options.from] - Custom From address/name
 * @param {string|string[]} [options.cc] - Carbon copy
 * @param {string|string[]} [options.bcc] - Blind carbon copy
 * @param {Array} [options.attachments] - Nodemailer attachment objects
 * @returns {Promise<Object>} Nodemailer send info
 */
export const sendEmail = async ({
  to,
  subject,
  text,
  html,
  from,
  cc,
  bcc,
  attachments = [],
}) => {
  try {
    const mailTransporter = await getTransporter();

    const mailOptions = {
      from: from || `"Trustra Capital Fx" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text: text || 'Please view this email in an HTML-capable client',
      html,
      cc,
      bcc,
      attachments,
    };

    const info = await mailTransporter.sendMail(mailOptions);

    console.log(`Email sent successfully to ${Array.isArray(to) ? to.join(', ') : to}`);
    console.log(`Message ID: ${info.messageId}`);

    return info;
  } catch (err) {
    console.error('Email sending failed:', {
      to,
      subject,
      error: err.message,
      code: err.code,
      response: err.response,
    });

    throw new Error('Failed to send email');
  }
};

/**
 * Creates a verification email template
 * @param {string} username - User's name
 * @param {string} verificationUrl - Full verification link
 * @returns {{ subject: string, text: string, html: string }}
 */
export const createVerificationEmail = (username, verificationUrl) => {
  const subject = 'Verify Your Trustra Capital Fx Account';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Welcome, ${username}!</h2>
      <p>Thank you for joining Trustra Capital Fx.</p>
      <p>Please verify your email address by clicking the button below:</p>
      <a href="${verificationUrl}" 
         style="display: inline-block; padding: 12px 24px; background: #0066cc; color: white; text-decoration: none; border-radius: 4px; font-weight: bold;">
        Verify My Email
      </a>
      <p style="margin-top: 20px;">This link expires in 24 hours.</p>
      <p>If you didn't create an account with us, please ignore this email.</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="font-size: 12px; color: #666;">
        Trustra Capital Fx • Secure Trading Platform • ${new Date().getFullYear()}
      </p>
    </div>
  `;

  const text = `
Welcome, ${username}!

Thank you for joining Trustra Capital Fx.

Please verify your email by visiting this link:
${verificationUrl}

This link expires in 24 hours.

If you didn't request this, please ignore this email.

Best regards,
Trustra Capital Fx Team
`;

  return { subject, text, html };
};
