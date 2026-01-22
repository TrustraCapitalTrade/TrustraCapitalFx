// middleware/authAdmin.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function authAdmin(req, res, next) {
  // 1. Get token from Authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      success: false,
      message: 'Authentication token is missing or invalid format. Use Bearer token.' 
    });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ 
      success: false,
      message: 'No token provided' 
    });
  }

  try {
    // 2. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Find user and check admin role
    const user = await User.findById(decoded.id)
      .select('_id role email')           // only fetch what we need
      .lean();                            // faster, no Mongoose document overhead

    if (!user) {
      return res.status(401).json({ 
        success: false,
        message: 'User not found' 
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({ 
        success: false,
        message: 'Admin access required' 
      });
    }

    // 4. Attach useful admin data to request
    req.admin = {
      id: user._id,
      email: user.email,
      role: user.role
    };

    // 5. Proceed to next middleware/route
    next();

  } catch (err) {
    console.error('Admin auth error:', {
      error: err.message,
      token: token.substring(0, 10) + '...' // partial for security
    });

    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false,
        message: 'Token has expired' 
      });
    }

    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        success: false,
        message: 'Invalid token' 
      });
    }

    return res.status(401).json({ 
      success: false,
      message: 'Authentication failed' 
    });
  }
};
