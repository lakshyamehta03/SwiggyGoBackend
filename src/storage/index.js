import { MemoryProvider } from './providers/MemoryProvider.js';

/**
 * StorageFactory
 * 
 * Central registry for storage providers. 
 * Facilitates swapping Memory for Redis/DynamoDB via environment variables.
 */
class StorageFactory {
  constructor() {
    this.provider = this._initializeProvider();
  }

  _initializeProvider() {
    const type = process.env.STORAGE_TYPE || 'memory';

    switch (type.toLowerCase()) {
      case 'memory':
        return new MemoryProvider();
      // Future implementations:
      // case 'redis': return new RedisProvider(process.env.REDIS_URL);
      // case 'dynamo': return new DynamoProvider(process.env.AWS_REGION);
      default:
        console.warn(`Unknown storage type "${type}", falling back to memory.`);
        return new MemoryProvider();
    }
  }

  /**
   * Application-specific API for Sessions and Tokens.
   * This abstracts the generic 'get/set' into meaningful domain methods.
   */
  async getSession(sessionId) {
    return this.provider.get('sessions', sessionId);
  }

  async setSession(sessionId, data, ttl = 3600) {
    return this.provider.set('sessions', sessionId, data, ttl);
  }

  async findSessionByState(state) {
    return this.provider.find('sessions', (s) => s.state === state);
  }

  async deleteSession(sessionId) {
    return this.provider.delete('sessions', sessionId);
  }

  async getToken(userId) {
    return this.provider.get('tokens', userId);
  }

  async setToken(userId, data) {
    return this.provider.set('tokens', userId, data);
  }
}

// Single instance to be used across the app
export const storage = new StorageFactory();
export default storage;
