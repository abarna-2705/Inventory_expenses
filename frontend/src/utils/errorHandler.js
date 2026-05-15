/**
 * Centralized Error Handler Utility
 * Provides consistent error handling and logging across the application
 */

// Error severity levels
export const ErrorSeverity = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

/**
 * Log error with context (only in development)
 * @param {string} context - Where the error occurred
 * @param {Error|string} error - The error object or message
 * @param {string} severity - Error severity level
 */
export const logError = (context, error, severity = ErrorSeverity.MEDIUM) => {
  if (process.env.NODE_ENV === 'development') {
    const timestamp = new Date().toISOString();
    const errorMessage = error?.message || error;
    const errorStack = error?.stack || '';
    
    console.group(`[${severity.toUpperCase()}] Error in ${context}`);
    console.error('Time:', timestamp);
    console.error('Message:', errorMessage);
    if (errorStack) console.error('Stack:', errorStack);
    console.groupEnd();
  }

  // In production, you could send to error tracking service
  // e.g., Sentry, LogRocket, etc.
  if (process.env.NODE_ENV === 'production' && severity === ErrorSeverity.CRITICAL) {
    // sendToErrorTrackingService({ context, error, severity, timestamp: new Date() });
  }
};

/**
 * Extract user-friendly error message from API error
 * @param {Error} error - The error object from API call
 * @returns {string} User-friendly error message
 */
export const getErrorMessage = (error) => {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.message) {
    return error.message;
  }
  return 'An unexpected error occurred. Please try again.';
};

/**
 * Handle API errors with toast notifications
 * @param {Error} error - The error object
 * @param {string} context - Context where error occurred
 * @param {Function} showToast - Toast notification function
 * @param {string} defaultMessage - Default message if error parsing fails
 */
export const handleAPIError = (error, context, showToast, defaultMessage) => {
  const message = getErrorMessage(error) || defaultMessage;
  logError(context, error, ErrorSeverity.MEDIUM);
  
  if (showToast) {
    showToast(message, 'error');
  }
  
  return message;
};

/**
 * Async error wrapper for better error handling in async functions
 * @param {Function} fn - Async function to wrap
 * @param {string} context - Context for error logging
 * @returns {Function} Wrapped function with error handling
 */
export const withErrorHandler = (fn, context) => {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      logError(context, error);
      throw error;
    }
  };
};

/**
 * Validates form data and returns errors
 * @param {Object} data - Form data to validate
 * @param {Object} rules - Validation rules
 * @returns {Object} Validation errors
 */
export const validateForm = (data, rules) => {
  const errors = {};
  
  Object.keys(rules).forEach(field => {
    const value = data[field];
    const rule = rules[field];
    
    if (rule.required && (!value || value.toString().trim() === '')) {
      errors[field] = rule.message || `${field} is required`;
    }
    
    if (rule.minLength && value && value.length < rule.minLength) {
      errors[field] = rule.message || `${field} must be at least ${rule.minLength} characters`;
    }
    
    if (rule.maxLength && value && value.length > rule.maxLength) {
      errors[field] = rule.message || `${field} must not exceed ${rule.maxLength} characters`;
    }
    
    if (rule.pattern && value && !rule.pattern.test(value)) {
      errors[field] = rule.message || `${field} format is invalid`;
    }
    
    if (rule.custom && value) {
      const customError = rule.custom(value, data);
      if (customError) {
        errors[field] = customError;
      }
    }
  });
  
  return errors;
};

export default {
  logError,
  getErrorMessage,
  handleAPIError,
  withErrorHandler,
  validateForm,
  ErrorSeverity
};
