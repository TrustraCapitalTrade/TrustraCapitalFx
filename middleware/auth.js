// middleware/auth.js
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

<<<<<<< HEAD
/**
 * Authenticate JWT token and attach user to request
 * - Verifies token signature & expiry
 * - Checks user existence and account status
 * - Excludes password from user object
 */
export const authenticate = async (req, res, next) => {
  try {
    // 1. Extract token
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];

    // 2. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Find user (exclude password)
    const user = await User.findById(decoded.id).select('-password -resetToken -resetTokenExpiry');

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // 4. Check account status
    if (user.status !== 'active') {
      return res.status(403).json({
        error: 'Account access restricted',
        status: user.status
      });
    }

    // 5. Attach user & role to request
    req.user = user;
    req.userId = user._id;     // convenience
    req.isAdmin = user.role === 'admin';

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    console.error('Auth middleware error:', err);
    return res.status(500).json({ error: 'Authentication error' });
  }
};

/**
 * Optional: middleware to require admin role
 */
export const requireAdmin = (req, res, next) => {
  if (!req.isAdmin) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};
=======
export const verifyAdmin = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'No token provided' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || !user.isAdmin) return res.status(403).json({ success: false, message: 'Admin access required' });

    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
};
>>>>>>> 5be563b (Initial frontend commit: React/Vite app with auth, dashboard, and Render backend integration)
