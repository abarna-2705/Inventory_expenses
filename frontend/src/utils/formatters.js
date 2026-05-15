/**
 * Utility functions for formatting values across the application
 * Centralized to avoid code duplication and ensure consistency
 */

/**
 * Format number as Indian currency (INR)
 * @param {number|string} value - The value to format
 * @returns {string} Formatted currency string
 */
export const formatCurrency = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 'INR 0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numericValue);
};

/**
 * Format number with Indian number system
 * @param {number|string} value - The value to format
 * @returns {string} Formatted number string
 */
export const formatNumber = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return '0';
  }
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(numericValue);
};

/**
 * Format date to localized string
 * @param {string|Date} value - The date value to format
 * @param {boolean} includeTime - Whether to include time in the output
 * @returns {string} Formatted date string
 */
export const formatDate = (value, includeTime = false) => {
  if (!value) {
    return 'N/A';
  }
  
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Invalid Date';
  }
  
  const options = includeTime 
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' };
    
  return date.toLocaleString('en-IN', options);
};

/**
 * Format date specifically for HTML date inputs (YYYY-MM-DD)
 * Safely handles invalid dates by returning an empty string
 * @param {string|Date} value - The date value to format
 * @returns {string} Formatted date string (YYYY-MM-DD) or empty string
 */
export const formatDateForInput = (value) => {
  if (!value) {
    return '';
  }
  
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  
  try {
    return date.toISOString().split('T')[0];
  } catch (error) {
    return '';
  }
};

/**
 * Format date and time to localized string
 * @param {string|Date} value - The date value to format
 * @returns {string} Formatted date and time string
 */
export const formatDateTime = (value) => formatDate(value, true);

/**
 * Format percentage
 * @param {number|string} value - The value to format as percentage
 * @param {number} decimals - Number of decimal places (default: 1)
 * @returns {string} Formatted percentage string
 */
export const formatPercentage = (value, decimals = 1) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return '0%';
  }
  return `${numericValue.toFixed(decimals)}%`;
};

/**
 * Truncate text with ellipsis
 * @param {string} text - The text to truncate
 * @param {number} maxLength - Maximum length before truncation
 * @returns {string} Truncated text
 */
export const truncateText = (text, maxLength = 50) => {
  if (!text || text.length <= maxLength) {
    return text || '';
  }
  return `${text.substring(0, maxLength)}...`;
};

/**
 * Format status label (capitalize and replace underscores)
 * @param {string} status - The status string
 * @param {string} fallback - Fallback value if status is empty
 * @returns {string} Formatted status label
 */
export const formatStatusLabel = (status, fallback = 'Pending') => {
  if (!status) {
    return fallback;
  }
  
  return status
    .toString()
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/**
 * Format priority label
 * @param {string} priority - The priority string
 * @returns {string} Formatted priority label
 */
export const formatPriorityLabel = (priority) => {
  if (!priority) return 'Medium';
  const p = priority.toString().toLowerCase();
  return p.charAt(0).toUpperCase() + p.slice(1) + ' Priority';
};

/**
 * Capitalize first letter of each word
 * @param {string} text - The text to capitalize
 * @returns {string} Capitalized text
 */
export const toTitleCase = (text) => {
  if (!text) return '';
  
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/**
 * Normalize whitespace in a string
 * @param {string} text - The text to normalize
 * @returns {string} Normalized text
 */
export const normalizeWhitespace = (text) => {
  if (!text || typeof text !== 'string') {
    return '';
  }
  return text.replace(/\s+/g, ' ').trim();
};

/**
 * Get initials from a name
 * @param {string} name - The full name
 * @returns {string} Initials (max 2 characters)
 */
export const getInitials = (name) => {
  if (!name) return '??';
  
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

/**
 * Calculate percentage
 * @param {number} value - The value
 * @param {number} total - The total
 * @returns {number} Percentage value
 */
export const calculatePercentage = (value, total) => {
  if (!total || total === 0) return 0;
  return (value / total) * 100;
};

/**
 * Deep clone an object (simple implementation)
 * @param {*} obj - Object to clone
 * @returns {*} Cloned object
 */
export const deepClone = (obj) => {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  return JSON.parse(JSON.stringify(obj));
};

/**
 * Debounce function
 * @param {Function} func - Function to debounce
 * @param {number} wait - Wait time in milliseconds
 * @returns {Function} Debounced function
 */
export const debounce = (func, wait = 300) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};
