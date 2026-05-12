import { generatePKCE as generatePKCERaw } from '../../lib/pkce.js';

class PKCEService {
  /**
   * Generates a new PKCE challenge and verifier pair.
   * @returns {{ codeVerifier: string, codeChallenge: string }}
   */
  generatePair() {
    return generatePKCERaw();
  }
}

export const pkceService = new PKCEService();
