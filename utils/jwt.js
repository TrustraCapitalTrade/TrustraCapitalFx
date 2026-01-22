// backend/utils/jwt.js
import jwt from 'jsonwebtoken';

/**
 * Centralized JWT secret retrieval with strict validation
 * @throws {Error} If secret is missing or insecure
 */
function getSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set. Cannot authenticate users.');
  }

  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error(
      'JWT_SECRET is invalid or too weak. It must be a string of at least 32 characters.'
    );
  }

  // Optional: Enforce stronger secret (good entropy check)
  // const hasGoodEntropy = /[a-zA-Z]/.test(secret) && /[0-9]/.test(secret) && /[^a-zA-Z0-9]/.test(secret);
  // if (!hasGoodEntropy) {
  //   throw new Error('JWT_SECRET should contain letters, numbers, and special characters.');
  // }

  return secret;
}

/**
 * Signs a JWT token for a user
 * @param {string} userId - User's ID (usually MongoDB _id as string)
 * @param {Object} [options={}] - Additional jwt.sign options
 * @returns {string} Signed JWT token
 * @throws {Error} If signing fails
 */
export const signToken = (userId, options = {}) => {
  const defaultOptions = {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    algorithm: 'HS256', // Explicitly set (default, but good for clarity)
  };

  const payload = {
    id: userId,
    // Only add more claims if truly necessary (minimal payload = better security)
    // iat: Date.now() / 1000, // Issued at (automatically added by jwt)
  };

  try {
    return jwt.sign(payload, getSecret(), {
      ...defaultOptions,
      ...options,
    });
  } catch (err) {
    console.error('[JWT] Signing failed:', err.message);
    throw new Error('Failed to generate authentication token');
  }
};

/**
 * Verifies and decodes a JWT token
 * @param {string} token - JWT token (with or without "Bearer " prefix)
 * @returns {Object} Decoded payload
 * @throws {Error} Specific JWT errors or generic failure
 */
export const verifyToken = (token) => {
  // Handle "Bearer " prefix if present (common from Authorization header)
  const cleanToken = token.replace(/^Bearer\s+/i, '');

  try {
    return jwt.verify(cleanToken, getSecret());
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new Error('Token has expired');
    }
    if (err instanceof jwt.JsonWebTokenError) {
      throw new Error('Invalid token signature');
    }
    if (err instanceof jwt.NotBeforeError) {
      throw new Error('Token not yet valid');
    }
    console.error('[JWT] Verification failed:', err.message);
    throw new Error('Token verification failed');
  }
};

/**
 * Generates both access and refresh tokens (common secure pattern)
 * @param {string} userId
 * @returns {{ accessToken: string, refreshToken: string }}
 */
export const generateAuthTokens = (userId) => {
  const accessToken = signToken(userId, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m', // Short-lived access token
  });

  const refreshToken = signToken(userId, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d', // Long-lived refresh token
  });

  return { accessToken, refreshToken };
};
