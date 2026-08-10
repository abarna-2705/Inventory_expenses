/**
 * Constants used across the application
 * Centralized for easy maintenance and consistency
 */

// Department options
export const DEPARTMENTS = [
  'Administration',
  'Finance',
  'Human Resources',
  'IT',
  'Technical Operation',
  'Marketing',
  'Sales',
  'Support',
];

// Priority levels
export const PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'];

// Purchase request statuses
export const PR_STATUSES = {
  DRAFT: 'draft',
  PENDING: 'pending',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  QUOTE_PENDING: 'quote_pending',
  QUOTE_SUBMITTED: 'quote_submitted',
  QUOTE_APPROVED: 'quote_approved',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

// Purchase order statuses
export const PO_STATUSES = {
  DRAFT: 'draft',
  PENDING: 'pending',
  APPROVED: 'approved',
  IN_PROGRESS: 'in_progress',
  DELIVERED: 'delivered',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

// User roles
export const USER_ROLES = {
  STAFF: 'staff',
  MANAGER: 'manager',
  ADMIN: 'admin',
};

// Workflow steps
export const WORKFLOW_STEPS = [
  'Request Created',
  'Manager Review',
  'Finance Approval',
  'Procurement',
  'Delivery',
];

// File upload constraints
export const FILE_UPLOAD = {
  MAX_SIZE_MB: 10,
  ALLOWED_TYPES: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png',
  ],
  ALLOWED_EXTENSIONS: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png'],
};

// Voice note constraints
export const VOICE_NOTE = {
  MAX_NOTES_PER_REQUEST: 5,
  MAX_DURATION_MS: 120000, // 2 minutes
};

// Pagination defaults
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 10,
  PAGE_SIZE_OPTIONS: [10, 25, 50, 100],
};

// API endpoints base
export const API_BASE_URL = process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com';

// Date formats
export const DATE_FORMATS = {
  DISPLAY: 'DD/MM/YYYY',
  DISPLAY_WITH_TIME: 'DD/MM/YYYY HH:mm',
  API: 'YYYY-MM-DD',
  API_WITH_TIME: 'YYYY-MM-DD HH:mm:ss',
};

// Chart colors
export const CHART_COLORS = [
  '#667eea',
  '#764ba2',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#14b8a6',
];

// Storage keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'token',
  USER_DATA: 'userData',
  THEME_MODE: 'themeMode',
};
