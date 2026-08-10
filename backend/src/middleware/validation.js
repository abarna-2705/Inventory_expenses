const { body, param, query, validationResult } = require('express-validator');
const { formatValidationErrors } = require('./errorHandler');

const commonValidations = {
  id: param('id')
    .isInt({ min: 1 })
    .withMessage('ID must be a positive integer'),

  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 1000 })
      .withMessage('Limit must be between 1 and 1000'),
    query('sortBy')
      .optional()
      .isString()
      .withMessage('Sort by must be a string'),
    query('sortOrder')
      .optional()
      .isIn(['ASC', 'DESC'])
      .withMessage('Sort order must be ASC or DESC')
  ],

  search: query('search')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search term must be 1-100 characters'),

  dateRange: [
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('Start date must be a valid date'),
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('End date must be a valid date')
  ]
};

const userValidations = {
  register: [
    body('username')
      .isLength({ min: 3, max: 50 })
      .withMessage('Username must be 3-50 characters')
      .isAlphanumeric()
      .withMessage('Username must contain only letters and numbers'),
    body('email')
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters long')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
    body('firstName')
      .isLength({ min: 1, max: 50 })
      .withMessage('First name must be 1-50 characters')
      .trim(),
    body('lastName')
      .isLength({ min: 1, max: 50 })
      .withMessage('Last name must be 1-50 characters')
      .trim(),
    body('role')
      .optional()
      .isIn(['CEO', 'ADMIN', 'MANAGER', 'STAFF', 'FINANCE', 'FINANCE_HEAD'])
      .withMessage('Role must be admin, manager, staff, or viewer'),
    body('modulePermission')
      .optional()
      .isIn(['INVENTORY', 'EXPENSES', 'BOTH'])
      .withMessage('Module permission must be INVENTORY, EXPENSES, or BOTH'),
    body('department')
      .custom((value, { req }) => {
        const role = req.body.role;

        // If CEO → department must NOT exist
        if (role === 'CEO') {
          return true;
        }

        // If not CEO → department required
        if (!value || value.trim().length === 0) {
          throw new Error('Department is required');
        }

        if (value.length < 1 || value.length > 100) {
          throw new Error('Department must be 1-100 characters');
        }

        return true;
      }),
    body('phone')
      .optional()
      .matches(/^[+]?[1-9]\d{0,15}$/)
      .withMessage('Please provide a valid phone number')
  ],

  login: [
    body('username')
      .isLength({ min: 3, max: 50 })
      .withMessage('Please provide a valid username or email')
      .custom((value) => {
        // Allow username format (alphanumeric with underscores, periods, dashes)
        const usernameRegex = /^[A-Za-z0-9_.-]+$/;
        // Allow email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (usernameRegex.test(value) || emailRegex.test(value)) {
          return true;
        }
        throw new Error('Please provide a valid username or email address');
      })
      .trim(),
    body('password')
      .notEmpty()
      .withMessage('Password is required')
  ],

  updateProfile: [
    body('email')
      .optional()
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('firstName')
      .optional()
      .isLength({ min: 1, max: 50 })
      .withMessage('First name must be 1-50 characters')
      .trim(),
    body('lastName')
      .optional()
      .isLength({ min: 1, max: 50 })
      .withMessage('Last name must be 1-50 characters')
      .trim(),
    body('department')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Department must be 1-100 characters'),
    body('phone')
      .optional()
      .matches(/^[+]?[1-9]\d{0,15}$/)
      .withMessage('Please provide a valid phone number'),
    body('profileImage')
      .optional({ nullable: true })
      .custom((value) => {
        if (value === null || value === undefined) {
          return true;
        }

        if (typeof value !== 'string') {
          throw new Error('Profile image must be a base64 encoded string.');
        }

        const trimmed = value.trim();

        if (trimmed.length === 0) {
          return true;
        }

        if (!/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(trimmed)) {
          throw new Error('Profile image must be a base64 encoded PNG, JPG, GIF, or WEBP image.');
        }

        const base64Data = trimmed.split(',')[1] || '';
        const cleanedLength = base64Data.replace(/=+$/, '').length;
        const sizeInBytes = Math.floor((cleanedLength * 3) / 4);

        if (sizeInBytes > 256 * 1024) {
          throw new Error('Profile image must be smaller than 256KB.');
        }

        return true;
      }),
    body('role')
      .optional()
      .isIn(['CEO', 'ADMIN', 'MANAGER', 'STAFF'])
      .withMessage('Role must be CEO, admin, manager, or staff'),
    body('isActive')
      .optional()
      .isBoolean()
      .withMessage('isActive must be a boolean')
      .toBoolean(),
    body('modulePermission')
      .optional()
      .isIn(['INVENTORY', 'EXPENSES', 'BOTH'])
      .withMessage('Module permission must be INVENTORY, EXPENSES, or BOTH')
  ],

  changePassword: [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters long')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('New password must contain at least one lowercase letter, one uppercase letter, and one number')
  ]
};

const supplierValidations = {
  create: [
    body('name')
      .isLength({ min: 1, max: 200 })
      .withMessage('Supplier name must be 1-200 characters')
      .trim(),
    body('category')
      .isLength({ min: 1, max: 100 })
      .withMessage('Category must be 1-100 characters')
      .trim(),
    body('department')
      .if(body('isPoSupplier').custom(val => val !== true && val !== 'true'))
      .isLength({ min: 1, max: 100 })
      .withMessage('Department must be 1-100 characters')
      .trim()
      .optional({ checkFalsy: true }),
    body('contactPerson')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Contact person must be 1-100 characters')
      .trim(),
    body('email')
      .if(body('isPoSupplier').custom(val => val !== true && val !== 'true'))
      .optional({ checkFalsy: true })
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('phone')
      .if(body('isPoSupplier').custom(val => val !== true && val !== 'true'))
      .optional({ checkFalsy: true })
      .bail()
      .matches(/^(?:\+?\d{1,3})?[0-9]{7,15}$/)
      .withMessage('Please provide a valid contact number'),
    body('location')
      .if(body('isPoSupplier').custom(val => val !== true && val !== 'true'))
      .isLength({ min: 1, max: 150 })
      .withMessage('Location must be 1-150 characters')
      .trim()
      .optional({ checkFalsy: true }),
    body('gstNumber')
      .optional()
      .matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/)
      .withMessage('Please provide a valid GST number'),
    body('panNumber')
      .optional()
      .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)
      .withMessage('Please provide a valid PAN number'),
    body('pincode')
      .optional()
      .matches(/^[1-9][0-9]{5}$/)
      .withMessage('Please provide a valid pincode'),
    body('creditLimit')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Credit limit must be a positive number')
  ],

  update: [
    body('name')
      .optional()
      .isLength({ min: 1, max: 200 })
      .withMessage('Supplier name must be 1-200 characters')
      .trim(),
    body('category')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Category must be 1-100 characters')
      .trim(),
    body('department')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Department must be 1-100 characters')
      .trim(),
    body('contactPerson')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Contact person must be 1-100 characters')
      .trim(),
    body('email')
      .optional()
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('phone')
      .optional()
      .matches(/^(?:\+?\d{1,3})?[0-9]{7,15}$/)
      .withMessage('Please provide a valid contact number'),
    body('location')
      .optional()
      .isLength({ min: 1, max: 150 })
      .withMessage('Location must be 1-150 characters')
      .trim(),
    body('gstNumber')
      .optional()
      .matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/)
      .withMessage('Please provide a valid GST number'),
    body('panNumber')
      .optional()
      .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)
      .withMessage('Please provide a valid PAN number'),
    body('pincode')
      .optional()
      .matches(/^[1-9][0-9]{5}$/)
      .withMessage('Please provide a valid pincode'),
    body('creditLimit')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Credit limit must be a positive number'),
    body('rating')
      .optional()
      .isFloat({ min: 0, max: 5 })
      .withMessage('Rating must be between 0 and 5')
  ]
};

const supplierAuthValidations = {
  register: [
    body('name')
      .isLength({ min: 1, max: 200 })
      .withMessage('Supplier name must be 1-200 characters')
      .trim(),
    body('ownerName')
      .isLength({ min: 1, max: 500 })
      .withMessage('Owner name is required')
      .trim(),
    body('category')
      .notEmpty()
      .withMessage('Category is required'),
    body('department')
      .optional({ checkFalsy: true }),
    body('email')
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('phone')
      .notEmpty()
      .withMessage('Contact number is required')
      .bail()
      .matches(/^(?:[+]?[1-9]\d{0,15}|(?:\+?\d{1,3})?[0-9]{7,15})$/)
      .withMessage('Please provide a valid contact number'),
    body('location')
      .optional({ checkFalsy: true })
      .isLength({ max: 150 })
      .withMessage('Location must be at most 150 characters')
      .trim(),
    body('alternateContactPerson')
      .optional()
      .trim(),
    body('temporaryPhone')
      .optional()
      .trim(),
    body('gstNumber')
      .optional({ checkFalsy: true })
      .matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/)
      .withMessage('Please provide a valid GST number'),
    body('panNumber')
      .optional({ checkFalsy: true })
      .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)
      .withMessage('Please provide a valid PAN number'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters long')
  ],
  login: [
    body('name')
      .optional()
      .trim(),
    body('email')
      .optional()
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('password')
      .notEmpty()
      .withMessage('Password is required')
  ],
  updateProfile: [
    body('name')
      .optional()
      .isLength({ min: 1, max: 200 })
      .withMessage('Company name must be 1-200 characters')
      .trim(),
    body('category')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Category must be 1-100 characters')
      .trim(),
    body('contactPerson')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Contact person must be 1-100 characters')
      .trim(),
    body('department')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Department must be 1-100 characters'),
    body('email')
      .optional()
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail({
        gmail_remove_dots: false,
        gmail_remove_subaddress: false,
        all_lowercase: true   // keep lowercasing, just don't mangle the local part
      }),
    body('phone')
      .optional()
      .matches(/^(?:[+]?[1-9]\d{0,15}|(?:\+?\d{1,3})?[0-9]{7,15})$/)
      .withMessage('Please provide a valid phone number'),
    body('location')
      .optional()
      .isLength({ min: 1, max: 150 })
      .withMessage('Location must be 1-150 characters')
      .trim(),
    body('address')
      .optional()
      .isString()
      .trim(),
    body('city')
      .optional()
      .isString()
      .trim(),
    body('state')
      .optional()
      .isString()
      .trim(),
    body('pincode')
      .optional()
      .matches(/^[1-9][0-9]{5}$/)
      .withMessage('Please provide a valid 6-digit pincode'),
    body('country')
      .optional()
      .isString()
      .trim(),
    body('gstNumber')
      .optional()
      .matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/)
      .withMessage('Please provide a valid GST number'),
    body('panNumber')
      .optional()
      .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)
      .withMessage('Please provide a valid PAN number'),
    body('paymentTerms')
      .optional()
      .isString()
      .trim(),
    body('creditLimit')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Credit limit must be a positive number'),
    body('isActive')
      .optional()
      .isBoolean()
      .withMessage('isActive must be a boolean')
      .toBoolean()
  ],
};

const itemValidations = {
  create: [
    body('itemCode')
      .isLength({ min: 1, max: 50 })
      .withMessage('Item code must be 1-50 characters')
      .trim(),
    body('name')
      .isLength({ min: 1, max: 200 })
      .withMessage('Item name must be 1-200 characters')
      .trim(),
    body('categoryId')
      .isInt({ min: 1 })
      .withMessage('Category ID must be a positive integer'),
    body('unitId')
      .isInt({ min: 1 })
      .withMessage('Unit ID must be a positive integer'),
    body('minimumStock')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Minimum stock must be a positive number'),
    body('reorderLevel')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Reorder level must be a positive number'),
    body('maximumStock')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Maximum stock must be a positive number'),
    body('unitPrice')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Unit price must be a positive number')
  ],

  update: [
    body('name')
      .optional()
      .isLength({ min: 1, max: 200 })
      .withMessage('Item name must be 1-200 characters')
      .trim(),
    body('categoryId')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Category ID must be a positive integer'),
    body('unitId')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Unit ID must be a positive integer'),
    body('minimumStock')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Minimum stock must be a positive number'),
    body('reorderLevel')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Reorder level must be a positive number'),
    body('maximumStock')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Maximum stock must be a positive number'),
    body('unitPrice')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Unit price must be a positive number')
  ]
};

const purchaseRequestValidations = {
  create: [
    body('department')
      .isLength({ min: 1, max: 100 })
      .withMessage('Department must be 1-100 characters')
      .trim(),
    body('departmentId')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Department ID must be a positive integer'),
    body('priority')
      .optional()
      .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
      .withMessage('Priority must be LOW, MEDIUM, HIGH, or URGENT'),
    body('justification')
      .optional()
      .isLength({ max: 1000 })
      .withMessage('Justification must not exceed 1000 characters'),
    body('requiredDate')
      .optional()
      .isISO8601()
      .withMessage('Required date must be a valid date'),
    body('approverIds')
      .optional()
      .customSanitizer(value => {
        if (typeof value === 'string') {
          try { return JSON.parse(value); } catch (e) { return value; }
        }
        return value;
      })
      .isArray({ max: 10 })
      .withMessage('Approver list must be an array with at most 10 entries'),
    body('approverIds.*')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Each approver must be a valid user identifier'),
    body('items')
      .customSanitizer(value => {
        if (typeof value === 'string') {
          try { return JSON.parse(value); } catch (e) { return value; }
        }
        return value;
      })
      .isArray({ min: 1 })
      .withMessage('At least one item is required'),
    body('items.*.itemDescription')
      .isLength({ min: 1, max: 500 })
      .withMessage('Item description must be 1-500 characters'),
    body('items.*.quantity')
      .isFloat({ min: 0.01 })
      .withMessage('Quantity must be greater than 0'),
    body('items.*.unitPrice')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Unit price must be a positive number'),
    body('voiceNotes')
      .optional()
      .customSanitizer(value => {
        if (typeof value === 'string') {
          try { return JSON.parse(value); } catch (e) { return value; }
        }
        return value;
      })
      .isArray({ max: 5 })
      .withMessage('Voice notes must be provided as an array with at most 5 entries'),
    body('voiceNotes.*.audioContent')
      .optional()
      .isString()
      .withMessage('Audio content must be a base64 encoded string'),
    body('voiceNotes.*.audioMimeType')
      .optional()
      .isString()
      .isLength({ min: 3, max: 100 })
      .withMessage('Audio mime type is invalid'),
    body('voiceNotes.*.audioDuration')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Audio duration must be a positive number'),
    body('voiceNotes.*.transcript')
      .optional()
      .isLength({ max: 5000 })
      .withMessage('Transcript must not exceed 5000 characters')
  ],

  update: [
    body('department')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Department must be 1-100 characters')
      .trim(),
    body('departmentId')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Department ID must be a positive integer'),
    body('priority')
      .optional()
      .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
      .withMessage('Priority must be LOW, MEDIUM, HIGH, or URGENT'),
    body('justification')
      .optional()
      .isLength({ max: 1000 })
      .withMessage('Justification must not exceed 1000 characters'),
    body('requiredDate')
      .optional()
      .isISO8601()
      .withMessage('Required date must be a valid date'),
    body('approverIds')
      .optional()
      .isArray({ max: 10 })
      .withMessage('Approver list must be an array with at most 10 entries'),
    body('approverIds.*')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Each approver must be a valid user identifier'),
    body('items')
      .optional()
      .isArray({ min: 1 })
      .withMessage('At least one item is required'),
    body('items.*.itemDescription')
      .optional()
      .isLength({ min: 1, max: 500 })
      .withMessage('Item description must be 1-500 characters'),
    body('items.*.quantity')
      .optional()
      .isFloat({ min: 0.01 })
      .withMessage('Quantity must be greater than 0'),
    body('items.*.unitPrice')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Unit price must be a positive number'),
    body('voiceNotes')
      .optional()
      .isArray({ max: 5 })
      .withMessage('Voice notes must be provided as an array with at most 5 entries'),
    body('voiceNotes.*.audioContent')
      .optional()
      .isString()
      .withMessage('Audio content must be a base64 encoded string'),
    body('voiceNotes.*.audioMimeType')
      .optional()
      .isString()
      .isLength({ min: 3, max: 100 })
      .withMessage('Audio mime type is invalid'),
    body('voiceNotes.*.audioDuration')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Audio duration must be a positive number'),
    body('voiceNotes.*.transcript')
      .optional()
      .isLength({ max: 5000 })
      .withMessage('Transcript must not exceed 5000 characters')
  ]
};

const voiceNoteValidations = {
  create: [
    param('id')
      .isInt({ min: 1 })
      .withMessage('Purchase request ID must be a positive integer'),
    body('audioContent')
      .isString()
      .withMessage('Audio content must be a base64 encoded string'),
    body('audioMimeType')
      .isString()
      .isLength({ min: 3, max: 100 })
      .withMessage('Audio mime type is invalid'),
    body('audioDuration')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Audio duration must be a positive number'),
    body('transcript')
      .optional()
      .isLength({ max: 5000 })
      .withMessage('Transcript must not exceed 5000 characters')
  ],
  retrieve: [
    param('id')
      .isInt({ min: 1 })
      .withMessage('Purchase request ID must be a positive integer'),
    param('noteId')
      .isInt({ min: 1 })
      .withMessage('Voice note ID must be a positive integer')
  ]
};

const departmentValidations = {
  create: [
    body('name')
      .isLength({ min: 2, max: 100 })
      .withMessage('Department name must be 2-100 characters')
      .trim(),
    body('code')
      .isLength({ min: 2, max: 20 })
      .withMessage('Department code must be 2-20 characters')
      .matches(/^[A-Za-z0-9_-]+$/)
      .withMessage('Department code can only include letters, numbers, hyphen and underscore')
      .trim(),
    body('description')
      .optional()
      .isLength({ max: 500 })
      .withMessage('Description must not exceed 500 characters'),
    body('isActive')
      .optional()
      .isBoolean()
      .withMessage('isActive must be a boolean')
  ],

  update: [
    body('name')
      .optional()
      .isLength({ min: 2, max: 100 })
      .withMessage('Department name must be 2-100 characters')
      .trim(),
    body('code')
      .optional()
      .isLength({ min: 2, max: 20 })
      .withMessage('Department code must be 2-20 characters')
      .matches(/^[A-Za-z0-9_-]+$/)
      .withMessage('Department code can only include letters, numbers, hyphen and underscore')
      .trim(),
    body('description')
      .optional()
      .isLength({ max: 500 })
      .withMessage('Description must not exceed 500 characters'),
    body('isActive')
      .optional()
      .isBoolean()
      .withMessage('isActive must be a boolean')
  ]
};

const checkValidationResult = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation errors occurred',
      errors: formatValidationErrors(errors)
    });
  }

  next();
};

const createExpenseValidation = {
  create: [
    body('title').trim().notEmpty().withMessage('Purpose of Trip is required'),
    body('startDate').isISO8601().withMessage('Valid start date is required'),
    body('endDate').isISO8601().withMessage('Valid end date is required'),
    body('category').optional().isIn(['travel', 'food', 'accommodation', 'other'])
  ]
}

module.exports = {
  commonValidations,
  userValidations,
  supplierValidations,
  itemValidations,
  purchaseRequestValidations,
  voiceNoteValidations,
  departmentValidations,
  supplierAuthValidations,
  checkValidationResult,
  createExpenseValidation
};
