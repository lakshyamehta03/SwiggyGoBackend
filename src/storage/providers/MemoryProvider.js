import { IStorageProvider } from '../interfaces/IStorageProvider.js';

/**
 * MemoryProvider
 * 
 * Production-ready in-memory storage with TTL support.
 */
export class MemoryProvider extends IStorageProvider {
  constructor() {
    super();
    this.store = new Map(); // Map<namespace, Map<key, { value, expiresAt }>>
  }

  async connect() {
    // No-op for memory
    return Promise.resolve();
  }

  async disconnect() {
    this.store.clear();
    return Promise.resolve();
  }

  _getNamespace(namespace) {
    if (!this.store.has(namespace)) {
      this.store.set(namespace, new Map());
    }
    return this.store.get(namespace);
  }

  async get(namespace, key) {
    const ns = this._getNamespace(namespace);
    const item = ns.get(key);

    if (!item) return null;

    if (item.expiresAt && Date.now() > item.expiresAt) {
      ns.delete(key);
      return null;
    }

    return item.value;
  }

  async set(namespace, key, value, ttl) {
    const ns = this._getNamespace(namespace);
    const expiresAt = ttl ? Date.now() + ttl * 1000 : null;

    ns.set(key, { value, expiresAt });
  }

  async delete(namespace, key) {
    const ns = this._getNamespace(namespace);
    ns.delete(key);
  }

  async findSessionByState(state) {
    const ns = this._getNamespace('sessions');
    for (const [, item] of ns.entries()) {
      if (item.expiresAt && Date.now() > item.expiresAt) continue;
      if (item.value?.state === state) return item.value;
    }
    return null;
  }
}
