import { jwtService } from '../services/auth/jwt.service.js';
import { sessionService } from '../services/auth/session.service.js';

/**
 * Middleware to protect routes and inject Swiggy tokens.
 * Verifies the backend JWT and retrieves the associated Swiggy access token.
 */
export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.split(' ')[1];
  
  try {
    const payload = await jwtService.verify(token);
    if (!payload || !payload.userId) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    const swiggyTokenData = await sessionService.getUserTokens(payload.userId);
    if (!swiggyTokenData || !swiggyTokenData.accessToken) {
      return res.status(401).json({ error: 'Swiggy authentication required', code: 'SWIGGY_AUTH_REQUIRED' });
    }

    // Attach to request for use in controllers/services
    req.user = {
      id: payload.userId,
      swiggyToken: swiggyTokenData.accessToken
    };

    next();
  } catch (error) {
    console.error('[AuthMiddleware] Error:', error.message);
    res.status(500).json({ error: 'Authentication processing error' });
  }
};
