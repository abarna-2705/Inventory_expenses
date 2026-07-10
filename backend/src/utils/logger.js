/**
 * Logger utility for consistent logging across the application
 * Production-ready logging with different levels
 */

const isDevelopment = process.env.NODE_ENV === 'development';

const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
};

const currentLogLevel = LOG_LEVELS[process.env.LOG_LEVEL?.toUpperCase()] ?? 
  (isDevelopment ? LOG_LEVELS.DEBUG : LOG_LEVELS.INFO);

/**
 * Format log message with timestamp
 */
const formatMessage = (level, message, meta = {}) => {
  const timestamp = new Date().toISOString();
  const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] [${level}] ${message}${metaStr}`;
};

/**
 * Logger object with different log levels
 */
const logger = {
  /**
   * Log error messages (always logged)
   */
  error: (message, errorOrMeta = null, meta = {}) => {
    if (currentLogLevel >= LOG_LEVELS.ERROR) {
      let errorDetails = meta;
      if (errorOrMeta instanceof Error) {
        errorDetails = {
          message: errorOrMeta.message,
          stack: isDevelopment ? errorOrMeta.stack : undefined,
          ...meta
        };
      } else if (errorOrMeta && typeof errorOrMeta === 'object') {
        errorDetails = errorOrMeta;
      }
      
      console.error(formatMessage('ERROR', message, errorDetails));
    }
  },

  /**
   * Log warning messages
   */
  warn: (message, meta = {}) => {
    if (currentLogLevel >= LOG_LEVELS.WARN) {
      console.warn(formatMessage('WARN', message, meta));
    }
  },

  /**
   * Log info messages (default level)
   */
  info: (message, meta = {}) => {
    if (currentLogLevel >= LOG_LEVELS.INFO) {
      console.log(formatMessage('INFO', message, meta));
    }
  },

  /**
   * Log debug messages (only in development)
   */
  debug: (message, meta = {}) => {
    if (currentLogLevel >= LOG_LEVELS.DEBUG && isDevelopment) {
      console.log(formatMessage('DEBUG', message, meta));
    }
  },

  /**
   * Log HTTP requests
   */
  http: (method, path, statusCode, duration = null) => {
    if (isDevelopment) {
      const meta = { method, path, statusCode };
      if (duration) meta.duration = `${duration}ms`;
      logger.debug('HTTP Request', meta);
    }
  },

  /**
   * Log database queries (only in development)
   */
  query: (query, duration = null) => {
    if (isDevelopment && process.env.LOG_QUERIES === 'true') {
      const meta = { query: query.substring(0, 200) };
      if (duration) meta.duration = `${duration}ms`;
      logger.debug('Database Query', meta);
    }
  },
};

module.exports = logger;
