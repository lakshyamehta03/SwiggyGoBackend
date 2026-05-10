import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../config/env.js';
import { storage as store } from '../storage/index.js';
import { generatePKCE } from '../lib/pkce.js';

const JWT_SECRET = new TextEncoder().encode(config.jwtSecret);

class AuthService {
  /**
   * Starts the OAuth flow by creating a session and returning the authorize URL.
   */
  async startFlow() {
    const { codeVerifier, codeChallenge } = generatePKCE();
    const state = uuidv4();
    const sessionId = uuidv4();

    // Store sessionId inside the data so it's returned by storage.find
    await store.setSession(sessionId, {
      sessionId,
      codeVerifier,
      state,
      status: 'PENDING',
      createdAt: Date.now()
    });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: config.swiggy.clientId,
      redirect_uri: config.swiggy.redirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state: state,
      scope: config.swiggy.scopes,
    });

    return {
      sessionId,
      authorizeUrl: `${config.swiggy.authBaseUrl}/authorize?${params.toString()}`
    };
  }

  /**
   * Handles the callback from Swiggy, exchanges the code for tokens,
   * and updates the session status.
   */
  async handleCallback(code, state) {
    const session = await store.findSessionByState(state);
    if (!session) {
      throw new Error('Invalid state or session expired');
    }

    try {
      console.log(`[AuthService] Exchanging code for session: ${session.sessionId}`);
      
      // 1. Exchange code for Swiggy tokens
      const response = await axios.post(`${config.swiggy.authBaseUrl}/token`, {
        grant_type: 'authorization_code',
        code: code,
        code_verifier: session.codeVerifier,
        client_id: config.swiggy.clientId,
        redirect_uri: config.swiggy.redirectUri,
      });

      const tokens = response.data;
      console.log("[AuthService] Tokens received from Swiggy");
      console.log("[DEBUG] Real Swiggy Access Token for Testing:", tokens.access_token);
      
      // 2. Identify user (Mock ID for now)
      const userId = `swiggy_${uuidv4().split('-')[0]}`; 

      // 3. Store Swiggy tokens securely
      await store.setToken(userId, {
        accessToken: tokens.access_token,
        tokenType: tokens.token_type, // Storing 'Bearer' or other types per contract
        refreshToken: tokens.refresh_token, // Added refresh token support
        expiresAt: Date.now() + (tokens.expires_in * 1000),
        scope: tokens.scope
      });

      // 4. Create Backend Session Token (JWT) for the mobile app
      const backendSessionToken = await this.createJWT(userId);

      // 5. Mark session as authenticated
      console.log(`[AuthService] Marking session ${session.sessionId} as AUTHENTICATED`);
      await store.setSession(session.sessionId, {
        ...session,
        status: 'AUTHENTICATED',
        userId,
        backendSessionToken
      });

      return { success: true };
    } catch (error) {
      const errorMsg = error.response?.data?.error_description || error.message;
      console.error(`[AuthService] Token exchange failed for ${session.sessionId}:`, errorMsg);
      
      await store.setSession(session.sessionId, {
        ...session,
        status: 'FAILED',
        error: errorMsg
      });
      
      throw new Error(`Authentication failed: ${errorMsg}`);
    }
  }

  /**
   * Checks the status of a specific auth session.
   */
  async getStatus(sessionId) {
    const session = await store.getSession(sessionId);
    if (!session) return null;

    if (session.status === 'AUTHENTICATED') {
      return {
        status: 'AUTHENTICATED',
        sessionToken: session.backendSessionToken
      };
    }

    return {
      status: session.status,
      error: session.error
    };
  }

  /**
   * Create a signed JWT for the backend application session.
   */
  async createJWT(userId) {
    return await new SignJWT({ userId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('30d') // User session: 30 days as per authenticate.md
      .sign(JWT_SECRET);
  }

  /**
   * Verify a backend session token.
   */
  async verifyJWT(token) {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      return payload;
    } catch (error) {
      return null;
    }
  }
}

export const authService = new AuthService();
