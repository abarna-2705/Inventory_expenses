/**
 * Performance Monitoring Utility
 * Tracks and logs performance metrics for optimization
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = new Map();
    this.enabled = process.env.NODE_ENV === 'development';
  }

  /**
   * Start timing an operation
   * @param {string} label - Label for the operation
   * @returns {string} Unique ID for this timing
   */
  start(label) {
    if (!this.enabled) return null;
    
    const id = `${label}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.metrics.set(id, {
      label,
      startTime: performance.now(),
      startMemory: process.memoryUsage().heapUsed
    });
    
    return id;
  }

  /**
   * End timing and log results
   * @param {string} id - The timing ID from start()
   * @param {Object} additionalData - Additional data to log
   */
  end(id, additionalData = {}) {
    if (!this.enabled || !id) return;
    
    const metric = this.metrics.get(id);
    if (!metric) return;

    const endTime = performance.now();
    const endMemory = process.memoryUsage().heapUsed;
    const duration = endTime - metric.startTime;
    const memoryDelta = endMemory - metric.startMemory;

    const result = {
      label: metric.label,
      duration: `${duration.toFixed(2)}ms`,
      memoryChange: this.formatBytes(memoryDelta),
      ...additionalData
    };

    console.log('⚡ Performance Metric:', result);
    
    this.metrics.delete(id);
    return result;
  }

  /**
   * Measure execution time of a function
   * @param {string} label - Label for the operation
   * @param {Function} fn - Function to measure
   * @returns {Promise} Result of the function
   */
  async measure(label, fn) {
    if (!this.enabled) return fn();
    
    const id = this.start(label);
    try {
      const result = await fn();
      this.end(id, { status: 'success' });
      return result;
    } catch (error) {
      this.end(id, { status: 'error', error: error.message });
      throw error;
    }
  }

  /**
   * Format bytes to human-readable format
   * @param {number} bytes - Number of bytes
   * @returns {string} Formatted string
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
    const sign = bytes < 0 ? '-' : '+';
    
    return `${sign}${parseFloat((Math.abs(bytes) / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }

  /**
   * Get current memory usage
   * @returns {Object} Memory usage info
   */
  getMemoryUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: this.formatBytes(usage.heapUsed),
      heapTotal: this.formatBytes(usage.heapTotal),
      external: this.formatBytes(usage.external),
      rss: this.formatBytes(usage.rss)
    };
  }

  /**
   * Log current memory usage
   */
  logMemoryUsage(label = 'Memory Usage') {
    if (!this.enabled) return;
    console.log(`📊 ${label}:`, this.getMemoryUsage());
  }

  /**
   * Track database query performance
   * @param {string} queryName - Name of the query
   * @param {Function} queryFn - Query function to execute
   * @returns {Promise} Query result
   */
  async trackQuery(queryName, queryFn) {
    return this.measure(`DB Query: ${queryName}`, queryFn);
  }

  /**
   * Track API endpoint performance
   * @param {string} endpoint - API endpoint path
   * @param {Function} handlerFn - Request handler function
   * @returns {Promise} Handler result
   */
  async trackEndpoint(endpoint, handlerFn) {
    return this.measure(`API: ${endpoint}`, handlerFn);
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.metrics.clear();
  }

  /**
   * Enable/disable monitoring
   * @param {boolean} enabled - Whether to enable monitoring
   */
  setEnabled(enabled) {
    this.enabled = enabled;
  }
}

// Create singleton instance
const monitor = new PerformanceMonitor();

module.exports = monitor;
