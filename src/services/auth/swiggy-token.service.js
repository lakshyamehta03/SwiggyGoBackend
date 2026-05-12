import axios from 'axios';
import { decodeJwt } from 'jose';
import { config } from '../../config/env.js';

class SwiggyTokenService {
  constructor() {
    this.tokenUrl = `${config.swiggy.authBaseUrl}/token`;
  }

  /**
   * Exchanges an authorization code for Swiggy tokens.
   * @param {string} code - The authorization code.
   * @param {string} codeVerifier - The PKCE verifier.
   * @returns {Promise<object>} - The tokens and user info.
   */
  async exchangeCode(code, codeVerifier) {
    try {
      const response = await axios.post(this.tokenUrl, {
        grant_type: 'authorization_code',
        code,
        code_verifier: codeVerifier,
        client_id: config.swiggy.clientId,
        redirect_uri: config.swiggy.redirectUri,
      });

      const tokens = response.data;
      const payload = decodeJwt(tokens.access_token);
      
      return {
        accessToken: tokens.access_token,
        expiresIn: tokens.expires_in,
        scope: tokens.scope,
        userId: `swiggy_${payload.sub}`, // Deterministic user ID based on Swiggy sub
      };
    } catch (error) {
      const errorMsg = error.response?.data?.error_description || error.message;
      console.error('[SwiggyTokenService] Token exchange failed:', errorMsg);
      throw new Error(`Swiggy authentication failed: ${errorMsg}`);
    }
  }
}

export const swiggyTokenService = new SwiggyTokenService();
