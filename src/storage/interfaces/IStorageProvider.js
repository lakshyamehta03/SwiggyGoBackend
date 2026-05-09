/**
 * IStorageProvider
 * 
 * Abstract base class for storage providers. 
 * Ensures consistent interface across Memory, Redis, and Database providers.
 */
export class IStorageProvider {
  /**
   * Initialize the storage connection/resources.
   */
  async connect() {
    throw new Error('connect() not implemented');
  }

  /**
   * Close the storage connection.
   */
  async disconnect() {
    throw new Error('disconnect() not implemented');
  }

  /**
   * Get a value by key from a namespace.
   * @param {string} namespace - e.g., 'sessions', 'tokens'
   * @param {string} key
   */
  async get(namespace, key) {
    throw new Error('get() not implemented');
  }

  /**
   * Set a value by key in a namespace.
   * @param {string} namespace
   * @param {string} key
   * @param {any} value
   * @param {number} ttl - Time to live in seconds (optional)
   */
  async set(namespace, key, value, ttl) {
    throw new Error('set() not implemented');
  }

  /**
   * Delete a key from a namespace.
   */
  async delete(namespace, key) {
    throw new Error('delete() not implemented');
  }

  /**
   * Find a value in a namespace based on a predicate.
   * Note: For Redis/DB, this would be implemented differently for performance.
   */
  async find(namespace, predicate) {
    throw new Error('find() not implemented');
  }
}
