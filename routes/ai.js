// backend/routes/ai.js
import express from 'express';
import fetch from 'node-fetch';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Rate limiting: 10 requests per minute per user (very important!)
const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: {
    success: false,
    message: 'Too many AI requests. Please try again in a minute.'
  },
  keyGenerator: (req) => req.user?._id?.toString() || req.ip
});

// Validation + sanitization
const askValidator = [
  body('message')
    .trim()
    .notEmpty().withMessage('Message is required')
    .isLength({ min: 2, max: 2000 }).withMessage('Message must be 2–2000 characters')
    .escape(), // Basic XSS protection
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * @route   POST /api/ai/ask
 * @desc    Ask Gemini AI (protected, rate-limited)
 * @access  Private
 */
router.post(
  '/ask',
  protect,                    // must be logged in
  aiRateLimiter,              // prevent abuse
  askValidator,               // input validation
  async (req, res) => {
    try {
      const { message } = req.body;

      // Optional: Add system prompt / context
      const systemPrompt = `
You are a helpful assistant for Trustra Capital FX users.
Answer professionally, concisely, and safely.
Do NOT give financial advice, investment recommendations, or promises of returns.
Redirect sensitive questions to official support.
Current date: ${new Date().toISOString().split('T')[0]}
      `.trim();

      const fullPrompt = `${systemPrompt}\n\nUser: ${message}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000), // 15s timeout
          body: JSON.stringify({
            contents: [{ parts: [{ text: fullPrompt }] }],
            generationConfig: {
              temperature: 0.7,
              topK: 40,
              topP: 0.95,
              maxOutputTokens: 1024,
            },
            safetySettings: [
              { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
              { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
              { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
              { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
            ]
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || `Gemini API error: ${response.status}`);
      }

      const data = await response.json();

      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 
        'Sorry, I could not generate a response. Please try again.';

      res.json({
        success: true,
        reply,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('[AI Ask Error]:', error);

      const status = error.message.includes('rate limit') ? 429 : 500;

      res.status(status).json({
        success: false,
        message: 'Failed to get AI response. Please try again later.',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

export default router;
