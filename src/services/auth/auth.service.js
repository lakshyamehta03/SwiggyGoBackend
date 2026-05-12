import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config/env.js';
import { pkceService } from './pkce.service.js';
import { jwtService } from './jwt.service.js';
import { swiggyTokenService } from './swiggy-token.service.js';
import { sessionService } from './session.service.js';

class AuthService {
  /**
   * Starts the OAuth flow.
   * @returns {Promise<object>} - authorizeUrl and sessionId.
   */
  async startFlow() {
    const { codeVerifier, codeChallenge } = pkceService.generatePair();
    const state = uuidv4();
    const sessionId = uuidv4();

    await sessionService.createSession(sessionId, {
      sessionId,
      codeVerifier,
      state
    });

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

  /**
   * Handles the OAuth callback.
   * @param {string} code - Auth code from Swiggy.
   * @param {string} state - CSRF state.
   */
  async handleCallback(code, state) {
    const session = await sessionService.findSessionByState(state);
    if (!session) {
      throw new Error('Invalid state or session expired');
    }

    try {
      // 1. Exchange code for Swiggy tokens & extract deterministic userId
      const { accessToken, userId, expiresIn } = await swiggyTokenService.exchangeCode(
        code, 
        session.codeVerifier
      );

      // 2. Store Swiggy tokens
      await sessionService.saveUserTokens(userId, {
        accessToken,
        expiresAt: Date.now() + (expiresIn * 1000)
      });

      // 3. Create Backend Session Token (JWT)
      const backendToken = await jwtService.sign(userId);

      // 4. Update session status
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
   * Proxies for legacy compatibility or internal use
   */
  async verifyJWT(token) {
    return jwtService.verify(token);
  }

  async createJWT(userId) {
    return jwtService.sign(userId);
  }

  async getStatus(sessionId) {
    return sessionService.getSession(sessionId);
  }
}

export const authService = new AuthService();
