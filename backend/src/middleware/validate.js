import { validationResult } from 'express-validator';

/**
 * Reads the validation results collected by express-validator rules
 * defined in the route file, and returns a 422 if any rule failed.
 *
 * Always place this middleware AFTER the validation rules and BEFORE
 * the controller in a route definition:
 *
 *   router.post('/register',
 *     body('email').isEmail(),   // 1. define rules
 *     body('password').isLength({ min: 8 }),
 *     validate,                  // 2. check results  ← this file
 *     authController.register    // 3. run controller only if valid
 *   );
 */
export function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: {
        message: 'Validation failed',
        details: errors.array(),
      },
    });
  }
  next();
}
