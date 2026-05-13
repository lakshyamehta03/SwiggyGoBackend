import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config/env.js';
import { generatePKCE } from '../../lib/pkce.js';
import { jwtService } from './jwt.service.js';
import { swiggyTokenService } from './swiggy-token.service.js';
import { sessionService } from './session.service.js';
import { storage } from '../../storage/index.js';

class AuthService {
  async startFlow() {
    const { codeVerifier, codeChallenge } = generatePKCE();
    const state = uuidv4();
    const sessionId = uuidv4();

    await sessionService.createSession(sessionId, { sessionId, codeVerifier, state });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: config.swiggy.clientId,
      redirect_uri: config.swiggy.redirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
      scope: config.swiggy.scopes
    });

    return {
      authorizeUrl: `${config.swiggy.authBaseUrl}/authorize?${params.toString()}`,
      sessionId
    };
  }

  async handleCallback(code, state) {
    const session = await storage.findSessionByState(state);
    if (!session) throw new Error('Invalid state or session expired');

    try {
      const { accessToken, userId, expiresIn } = await swiggyTokenService.exchangeCode(
        code,
        session.codeVerifier
      );

      await storage.setToken(userId, {
        accessToken,
        expiresAt: Date.now() + (expiresIn * 1000)
      });

      const backendToken = await jwtService.sign(userId);

      await sessionService.updateSession(session.sessionId, {
        status: 'AUTHENTICATED',
        userId,
        backendToken
      });

      return { userId, backendToken };
    } catch (error) {
      console.error('[AuthService] Callback handling failed:', error.message);

      await sessionService.updateSession(session.sessionId, {
        status: 'FAILED',
        error: error.message
      });

      throw error;
    }
  }

  /**
   * Verifies a backend JWT and resolves the associated Swiggy token.
   * Returns { user } on success, or { user: null, code } on auth failure.
   */
  async authenticateRequest(token) {
    const payload = await jwtService.verify(token);
    if (!payload?.userId) return { user: null, code: 'INVALID_TOKEN' };

    const tokenData = await storage.getToken(payload.userId);
    if (!tokenData?.accessToken) return { user: null, code: 'SWIGGY_AUTH_REQUIRED' };

    return { user: { id: payload.userId, swiggyToken: tokenData.accessToken } };
  }

  async getStatus(sessionId) {
    return storage.getSession(sessionId);
  }
}

export const authService = new AuthService();
