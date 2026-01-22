// backend/middleware/rateLimiter.js
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import Redis from 'ioredis';

// ── Optional: Use Redis for better distributed rate limiting ───────────────
// Comment out or remove if you're not using Redis yet (single instance is fine for MVP)
let redisClient;
if (process.env.REDIS_URL) {
  redisClient = new Redis(process.env.REDIS_URL);
  redisClient.on('error', (err) => console.error('Redis error in rate limiter:', err));
}

/**
 * Creates a reusable rate limiter with common defaults
 */
const createLimiter = (options) => {
  const config = {
    standardHeaders: true,          // Return RateLimit-* headers
    legacyHeaders: false,           // Disable deprecated X-RateLimit-*
    validate: { trustProxy: false }, // Important on Render/Fly/etc
    ...options,
  };

  // Use Redis store in production if available
  if (redisClient) {
    config.store = new RedisStore({
      client: redisClient,
      prefix: 'rl:'
    });
  }

  return rateLimit(config);
};

export const rateLimiter = {
  // ── Registration ─────────────────────────────────────────────────────────
  authRegister: createLimiter({
    windowMs: 60 * 60 * 1000,       // 1 hour
    max: 5,                         // Very strict – prevents spam accounts
    message: {
      success: false,
      message: 'Too many registration attempts from this IP. Try again in 1 hour.',
      code: 'RATE_LIMIT_REGISTER'
    },
    skipSuccessfulRequests: false   // Count even successful registrations
  }),

  // ── Login ────────────────────────────────────────────────────────────────
  authLogin: createLimiter({
    windowMs: 15 * 60 * 1000,       // 15 minutes
    max: 10,                        // Reasonable for typos + forgotten password
    message: {
      success: false,
      message: 'Too many login attempts. Please try again in 15 minutes.',
      code: 'RATE_LIMIT_LOGIN'
    },
    skipFailedRequests: false       // Count failed attempts (default)
  }),

  // ── Password reset / forgot password ─────────────────────────────────────
  authReset: createLimiter({
    windowMs: 60 * 60 * 1000,       // 1 hour
    max: 3,                         // Very strict – prevents email bombing
    message: {
      success: false,
      message: 'Too many password reset requests. Try again in 1 hour.',
      code: 'RATE_LIMIT_RESET'
    }
  }),

  // ── General API protection (can be applied globally or per-route) ────────
  apiGeneral: createLimiter({
    windowMs: 60 * 1000,            // 1 minute
    max: 60,                        // ~1 request per second
    message: {
      success: false,
      message: 'Rate limit exceeded. Slow down please.',
      code: 'RATE_LIMIT_API'
    },
    // Only apply to non-authenticated routes if needed
    skip: (req) => !!req.user
  }),

  // ── Very strict for admin routes ─────────────────────────────────────────
  adminStrict: createLimiter({
    windowMs: 15 * 60 * 1000,       // 15 minutes
    max: 30,
    message: {
      success: false,
      message: 'Admin rate limit exceeded. Try again later.',
      code: 'RATE_LIMIT_ADMIN'
    }
  })
};

// Optional: Export a factory for custom limits
export const createCustomLimiter = (windowMs, max, customMessage) =>
  createLimiter({
    windowMs,
    max,
    message: {
      success: false,
      message: customMessage || 'Too many requests. Try again later.',
      code: 'RATE_LIMIT_CUSTOM'
    }
  });
