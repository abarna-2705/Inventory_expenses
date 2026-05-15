/**
 * Color utility functions for consistent styling
 */

/**
 * Get color for status badges
 * @param {string} status - The status value
 * @returns {string} MUI color name
 */
export const getStatusColor = (status) => {
  switch ((status || '').toLowerCase()) {
    case 'pending':
      return 'warning';
    case 'submitted':
      return 'info';
    case 'approved':
      return 'success';
    case 'rejected':
    case 'cancelled':
      return 'error';
    case 'quote_pending':
      return 'warning';
    case 'quote_submitted':
      return 'info';
    case 'quote_approved':
      return 'success';
    case 'converted':
    case 'completed':
      return 'success';
    case 'in_progress':
      return 'info';
    case 'draft':
      return 'default';
    default:
      return 'default';
  }
};

/**
 * Get color for priority badges
 * @param {string} priority - The priority value
 * @returns {string} MUI color name
 */
export const getPriorityColor = (priority) => {
  switch ((priority || '').toLowerCase()) {
    case 'high':
    case 'urgent':
      return 'error';
    case 'medium':
      return 'warning';
    case 'low':
      return 'info';
    default:
      return 'default';
  }
};

/**
 * Get icon color based on value comparison
 * @param {number} value - Current value
 * @param {number} threshold - Threshold value
 * @returns {string} Color string
 */
export const getThresholdColor = (value, threshold) => {
  if (value >= threshold) return 'success.main';
  if (value >= threshold * 0.5) return 'warning.main';
  return 'error.main';
};

/**
 * Generate gradient background
 * @param {string} color1 - Start color
 * @param {string} color2 - End color
 * @param {number} angle - Gradient angle in degrees
 * @returns {string} CSS gradient string
 */
export const generateGradient = (color1, color2, angle = 135) => {
  return `linear-gradient(${angle}deg, ${color1} 0%, ${color2} 100%)`;
};
