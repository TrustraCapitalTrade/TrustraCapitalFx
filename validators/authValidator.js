// backend/validators/authValidator.js
import { body, validationResult } from 'express-validator';

/**
 * Standardized validation error handler
 * Returns clean, structured 400 response for frontend
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path,          // v7+ standard (was 'param' in v6)
        message: err.msg,
        // Optional: add more detail if needed
        // value: err.value,
        // location: err.location
      })),
    });
  }
  next();
};

/* ──────────────────────────────────────────────
   Registration Validator – Strict & Secure
   ────────────────────────────────────────────── */
export const registerValidator = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please enter a valid email address')
    .normalizeEmail({ 
      gmail_remove_dots: false,     // Preserve Gmail aliases (john.doe@gmail.com)
      gmail_remove_subaddress: false // Optional: remove +tags if you prefer
    })
    .isLength({ max: 100 }).withMessage('Email too long'),

  body('password')
    .trim()
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/\d/).withMessage('Must contain at least one number')
    .matches(/[A-Z]/).withMessage('Must contain at least one uppercase letter')
    .matches(/[!@#$%^&*(),.?":{}|<>]/).withMessage('Must contain at least one special character')
    .not().matches(/\s/).withMessage('Password cannot contain spaces'),

  // Optional: username if you collect it
  // body('username')
  //   .trim()
  //   .optional()
  //   .isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters')
  //   .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only contain letters, numbers, and underscores'),

  handleValidationErrors,
];

/* ──────────────────────────────────────────────
   Login Validator – Lenient but still safe
   ────────────────────────────────────────────── */
export const loginValidator = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),

  body('password')
    .trim()
    .notEmpty().withMessage('Password is required'),

  handleValidationErrors,
];

/* ──────────────────────────────────────────────
   Optional: Password Reset / Forgot Password
   ────────────────────────────────────────────── */
export const forgotPasswordValidator = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),

  handleValidationErrors,
];

export const resetPasswordValidator = [
  body('token')
    .trim()
    .notEmpty().withMessage('Reset token is required'),

  body('newPassword')
    .trim()
    .notEmpty().withMessage('New password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/\d/).withMessage('Must contain at least one number')
    .matches(/[A-Z]/).withMessage('Must contain at least one uppercase letter')
    .matches(/[!@#$%^&*(),.?":{}|<>]/).withMessage('Must contain at least one special character'),

  handleValidationErrors,
];
