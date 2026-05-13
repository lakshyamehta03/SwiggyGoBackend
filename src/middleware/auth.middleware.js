import { authService } from '../services/auth/auth.service.js';

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const result = await authService.authenticateRequest(token);

    if (!result.user) {
      return res.status(401).json(
        result.code === 'SWIGGY_AUTH_REQUIRED'
          ? { error: 'Swiggy authentication required', code: 'SWIGGY_AUTH_REQUIRED' }
          : { error: 'Invalid or expired session' }
      );
    }

    req.user = result.user;
    next();
  } catch (error) {
    console.error('[AuthMiddleware] Error:', error.message);
    res.status(500).json({ error: 'Authentication processing error' });
  }
};
