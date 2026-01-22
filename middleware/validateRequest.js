// backend/middleware/validateRequest.js
import { ZodError } from 'zod';

/**
 * Generic request validation middleware using Zod
 * - Validates body, query, params (or any combination)
 * - Transforms and sanitizes data (Zod's .parse() power)
 * - Returns structured, frontend-friendly errors
 * - Safe against malformed requests
 */
export const validateRequest = (schemaConfig) => {
  return (req, res, next) => {
    try {
      // 1. Normalize schema config – allow both simple schema and object
      const schemas = {
        body: schemaConfig?.body || schemaConfig,
        query: schemaConfig?.query,
        params: schemaConfig?.params,
      };

      // 2. Validate & transform each part if schema exists
      if (schemas.body) {
        req.body = schemas.body.parse(req.body || {});
      }

      if (schemas.query) {
        req.query = schemas.query.parse(req.query || {});
      }

      if (schemas.params) {
        req.params = schemas.params.parse(req.params || {});
      }

      // Optional: You can also validate headers, cookies, etc. if needed
      // if (schemas.headers) req.headers = schemas.headers.parse(req.headers);

      next();
    } catch (error) {
      // 3. Handle Zod validation errors
      if (error instanceof ZodError) {
        const formattedErrors = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
          // Optional: include more details for frontend devs
          code: err.code,
          // received: err.received, // uncomment if helpful
        }));

        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: formattedErrors,
          // Optional: add trace ID for debugging in production
          // traceId: req.traceId || 'N/A',
        });
      }

      // 4. Unexpected errors (schema misconfiguration, etc.)
      console.error('[Validation Middleware] Unexpected error:', error);

      return res.status(500).json({
        success: false,
        message: 'Internal validation error',
        ...(process.env.NODE_ENV !== 'production' && { error: error.message }),
      });
    }
  };
};

// Optional: Export convenience wrappers for common use cases
export const validateBody = (schema) => validateRequest({ body: schema });
export const validateParams = (schema) => validateRequest({ params: schema });
export const validateQuery = (schema) => validateRequest({ query: schema });

// Example usage in routes:
// router.post('/register', validateBody(registerSchema), registerUser);
// router.get('/users/:id', validateParams(userIdSchema), getUserById);
