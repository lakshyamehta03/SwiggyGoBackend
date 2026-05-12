import { SignJWT, jwtVerify } from 'jose';
import { config } from '../../config/env.js';

class JWTService {
  constructor() {
    this.secret = new TextEncoder().encode(config.jwtSecret);
    this.issuer = 'swiggy-go-backend';
    this.audience = 'swiggy-go-mobile';
  }

  /**
   * Signs a new JWT for a given user ID.
   * @param {string} userId - The deterministic user ID.
   * @returns {Promise<string>} - The signed JWT.
   */
  async sign(userId) {
    return new SignJWT({ userId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .setExpirationTime('30d')
      .sign(this.secret);
  }

  /**
   * Verifies a JWT and returns the payload.
   * @param {string} token - The JWT to verify.
   * @returns {Promise<object>} - The decoded payload.
   */
  async verify(token) {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: this.issuer,
        audience: this.audience,
      });
      return payload;
    } catch (error) {
      console.error('[JWTService] Verification failed:', error.message);
      return null;
    }
  }
}

export const jwtService = new JWTService();
