import { storage as store } from '../../storage/index.js';

class SessionService {
  /**
   * Creates a new authentication session.
   * @param {string} sessionId - Unique session ID.
   * @param {object} data - Initial session data.
   */
  async createSession(sessionId, data) {
    await store.setSession(sessionId, {
      ...data,
      status: 'PENDING',
      createdAt: Date.now(),
    });
  }

  /**
   * Retrieves an existing session.
   * @param {string} sessionId - Unique session ID.
   * @returns {Promise<object>} - The session data.
   */
  async getSession(sessionId) {
    return store.getSession(sessionId);
  }

  /**
   * Updates an existing session.
   * @param {string} sessionId - Unique session ID.
   * @param {object} data - Data to update.
   */
  async updateSession(sessionId, data) {
    const session = await this.getSession(sessionId);
    if (!session) throw new Error('Session not found');

    await store.setSession(sessionId, {
      ...session,
      ...data,
      updatedAt: Date.now(),
    });
  }

  /**
   * Finds a session by state.
   * @param {string} state - The CSRF state token.
   */
  async findSessionByState(state) {
    return store.findSessionByState(state);
  }

  /**
   * Stores Swiggy tokens for a user.
   * @param {string} userId - Deterministic user ID.
   * @param {object} tokens - Token data.
   */
  /**
   * Stores Swiggy tokens for a user.
   * @param {string} userId - Deterministic user ID.
   * @param {object} tokens - Token data.
   */
  async saveUserTokens(userId, tokens) {
    await store.setToken(userId, tokens);
  }

  /**
   * Retrieves Swiggy tokens for a user.
   * @param {string} userId - Deterministic user ID.
   * @returns {Promise<object>} - Token data.
   */
  async getUserTokens(userId) {
    return store.getToken(userId);
  }
}

export const sessionService = new SessionService();
