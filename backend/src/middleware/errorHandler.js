const logger = require('../utils/logger');

const errorHandler = (err, req, res, _next) => {
  // Use structured logger instead of console for production
  logger.error('Error occurred', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    user: req.user?.id || 'Anonymous',
    timestamp: new Date().toISOString()
  });

  let error = { ...err };
  error.message = err.message;

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    const message = 'Resource not found';
    error = { message, statusCode: 404 };
  }

  // Sequelize validation error
  if (err.name === 'SequelizeValidationError') {
    const message = err.errors.map(val => val.message).join(', ');
    error = { message, statusCode: 400 };
  }

  // Sequelize unique constraint error
  if (err.name === 'SequelizeUniqueConstraintError') {
    const message = 'Duplicate field value entered';
    error = { message, statusCode: 400 };
  }

  // Sequelize foreign key constraint error
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    const message = 'Invalid reference - related record not found';
    error = { message, statusCode: 400 };
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token';
    error = { message, statusCode: 401 };
  }

  if (err.name === 'TokenExpiredError') {
    const message = 'Token expired';
    error = { message, statusCode: 401 };
  }

  // File upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    const message = 'File too large';
    error = { message, statusCode: 400 };
  }

  if (err.code === 'LIMIT_FILE_COUNT') {
    const message = 'Too many files';
    error = { message, statusCode: 400 };
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    const message = 'Unexpected file field';
    error = { message, statusCode: 400 };
  }

  // Rate limiting errors
  if (err.name === 'RateLimitError') {
    const message = 'Too many requests, please try again later';
    error = { message, statusCode: 429 };
  }

  // Database connection errors
  if (err.name === 'SequelizeConnectionError') {
    const message = 'Database connection error';
    error = { message, statusCode: 500 };
  }

  if (err.name === 'SequelizeTimeoutError') {
    const message = 'Database query timeout';
    error = { message, statusCode: 500 };
  }

  // Permission errors
  if (err.name === 'PermissionError') {
    const message = 'Insufficient permissions';
    error = { message, statusCode: 403 };
  }

  // Custom business logic errors
  if (err.name === 'InsufficientStockError') {
    const message = 'Insufficient stock for this operation';
    error = { message, statusCode: 400 };
  }

  if (err.name === 'InvalidWorkflowError') {
    const message = 'Invalid workflow state transition';
    error = { message, statusCode: 400 };
  }

  // Default error response
  const statusCode = error.statusCode || err.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  // Additional error details for development
  const errorResponse = {
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && {
      error: err.name,
      stack: err.stack,
      details: err.errors || null
    })
  };

  res.status(statusCode).json(errorResponse);
};

const notFound = (req, res, next) => {
  const error = new Error(`Route not found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

// Async error handler wrapper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Validation error formatter
const formatValidationErrors = (errors) => {
  return errors.array().map(error => {
    const field = error.param || error.path || error.field || 'unknown';

    return {
      field,
      message: error.msg,
      value: error.value
    };
  });
};

// Custom error classes
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message = 'Validation Error') {
    super(message, 400);
    this.name = 'ValidationError';
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized access') {
    super(message, 401);
    this.name = 'UnauthorizedError';
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden access') {
    super(message, 403);
    this.name = 'ForbiddenError';
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, 409);
    this.name = 'ConflictError';
  }
}

class InsufficientStockError extends AppError {
  constructor(message = 'Insufficient stock') {
    super(message, 400);
    this.name = 'InsufficientStockError';
  }
}

class InvalidWorkflowError extends AppError {
  constructor(message = 'Invalid workflow transition') {
    super(message, 400);
    this.name = 'InvalidWorkflowError';
  }
}

module.exports = {
  errorHandler,
  notFound,
  asyncHandler,
  formatValidationErrors,
  AppError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  InsufficientStockError,
  InvalidWorkflowError
};