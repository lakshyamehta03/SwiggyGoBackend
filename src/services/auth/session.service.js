import { storage as store } from '../../storage/index.js';

class SessionService {
  async createSession(sessionId, data) {
    await store.setSession(sessionId, {
      ...data,
      status: 'PENDING',
      createdAt: Date.now(),
    });
  }

  async updateSession(sessionId, data) {
    const session = await store.getSession(sessionId);
    if (!session) throw new Error('Session not found');

    await store.setSession(sessionId, {
      ...session,
      ...data,
      updatedAt: Date.now(),
    });
  }
}

export const sessionService = new SessionService();
