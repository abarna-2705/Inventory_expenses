const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { initializeInventoryReferenceData } = require('./utils/bootstrap');
const logger = require('./utils/logger');
const { initCron } = require('./services/expiryNotificationService');
const { initProcurementCron } = require('./services/procurementReminderService');
require('./models'); // 👈 loads models + associations

const app = express();

app.use('/public', express.static(path.join(__dirname, '../public')));

// Configuration constants
const DEMO_MODE = process.env.DEMO_MODE === 'true';
const IS_DEV = process.env.NODE_ENV === 'development';
const PORT = process.env.PORT || 5000;

// Initialize database and routes lazily
let sequelize, errorHandler, notFound;
const routes = {};

// Lazy load routes on demand
const loadProductionDependencies = () => {
  if (!DEMO_MODE && Object.keys(routes).length === 0) {
    const database = require('./config/database');
    sequelize = database.sequelize;
    const errorMiddleware = require('./middleware/errorHandler');
    errorHandler = errorMiddleware.errorHandler;
    notFound = errorMiddleware.notFound;

    // Load all routes
    const routesList = [
      'authRoutes', 'userRoutes', 'supplierRoutes', 'inventoryRoutes',
      'procurementRoutes', 'invoiceRoutes', 'dashboardRoutes', 'reportRoutes', 'notificationRoutes',
      'notificationContactRoutes', 'departmentRoutes', 'locationRoutes', 'assetsRoutes', 'assetsTypeRoutes', 'purchaseOrderFieldRoutes', 'HoAssetsRoutes',
      'chatRoutes', 'supplierAuthRoutes', 'supplierDashboard', 'supplierNotificationRoutes','expenseRoutes','pettyCashRoutes','expensesDashboardRoutes',
      'poDesignRoutes', 'renewalPlanRoutes', 'serverPlanRoutes', 'parseBillRoutes','travelRequestRoutes','advRequestRoutes','accomdationReqRoutes',
      'approvalFlowSettingsRoutes','geminiRoutes','railwayLetterRoutes','fcmRoutes', 'expensePermissionRoutes'
    ];


    routesList.forEach(routeName => {
      const routePath = routeName.replace(/Routes$/, 'Routes');
      routes[routeName] = require(`./routes/${routePath}`);
    });
  }
};

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "img-src": ["'self'", "data:", "blob:", "https:", "http:"],
      "connect-src": [
        "'self'",
        "https://inventory.indianrailwayads.com",
        "https://api.inventory.indianrailwayads.com",
        "http://127.0.0.1:5012",
        "https:"
      ],
    },
  },
}));

// CORS Configuration
const corsConfig = (() => {
  const defaultOrigins = [
    process.env.FRONTEND_URL,
    process.env.CORS_ORIGIN,
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'https://api.inventory.indianrailwayads.com',
    'https://inventory.indianrailwayads.com/',
    'http://127.0.0.1:5012'
  ].filter(Boolean);

  const localhostPattern = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

  return {
    origin: (origin, callback) => {
      if (IS_DEV) {
        logger.debug('CORS request', { origin });
      }
      if (!origin) {
        return callback(null, true);
      }

      if (defaultOrigins.includes(origin) || localhostPattern.test(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  };
})();



app.use(cors(corsConfig));
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); 
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));
app.use('/uploads', express.static(path.join(__dirname, './uploads'), {
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));

// Serve static files from the frontend production build
const frontendBuildPath = path.join(__dirname, '../../frontend/build');
app.use(express.static(frontendBuildPath));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || 5000), // Increased for testing
  message: { success: false, message: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Body parsing middleware with compression
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(compression());

// Handle JSON parsing errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    logger.error('JSON parsing error', { error: err.message, url: req.url });
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON format in request body'
    });
  }
  if (err.type === 'entity.too.large') {
    logger.error('Request entity too large', { url: req.url });
    return res.status(413).json({
      success: false,
      message: 'Request body too large. Maximum size is 50MB.'
    });
  }
  next(err);
});

// Logging middleware
app.use(morgan(IS_DEV ? 'dev' : 'combined'));

// Demo mode demo data
const DEMO_DATA = {
  items: [
    {
      id: 1, name: 'Office Chair', sku: 'CHAIR-001', category: 'Furniture',
      quantity: 25, unit: 'pieces', minQuantity: 5, cost: 150.00, location: 'Warehouse A', status: 'active'
    },
    {
      id: 2, name: 'Laptop Dell XPS', sku: 'LAPTOP-002', category: 'Electronics',
      quantity: 10, unit: 'pieces', minQuantity: 3, cost: 1200.00, location: 'Warehouse B', status: 'active'
    },
    {
      id: 3, name: 'A4 Paper', sku: 'PAPER-003', category: 'Stationery',
      quantity: 500, unit: 'reams', minQuantity: 50, cost: 5.00, location: 'Warehouse A', status: 'active'
    }
  ],
  suppliers: [
    {
      id: 1, name: 'ABC Office Supplies', contactPerson: 'John Smith',
      email: 'john@abcoffice.com', phone: '555-0123', address: '123 Business St, City, State', status: 'active'
    },
    {
      id: 2, name: 'Tech Solutions Inc', contactPerson: 'Sarah Johnson',
      email: 'sarah@techsolutions.com', phone: '555-0456', address: '456 Tech Ave, City, State', status: 'active'
    }
  ],
  orders: [
    {
      id: 1, orderNumber: 'PO-2024-001', supplierId: 1, supplierName: 'ABC Office Supplies',
      totalAmount: 5000.00, status: 'pending', orderDate: new Date().toISOString(),
      expectedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 2, orderNumber: 'PO-2024-002', supplierId: 2, supplierName: 'Tech Solutions Inc',
      totalAmount: 12000.00, status: 'approved', orderDate: new Date().toISOString(),
      expectedDelivery: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    }
  ]
};

// API Routes
if (DEMO_MODE) {
  logger.info('Running in DEMO MODE');

  // Demo authentication with multiple users
  app.post('/api/auth/login', (req, res) => {
    const { username, email, password } = req.body;
    const identifier = (username || email || '').toLowerCase();

    // Define demo users
    const demoUsers = {
      'admin': { id: 1, name: 'Demo Admin', email: 'admin@company.com', role: 'ADMIN', password: 'admin123' },
      'admin@company.com': { id: 1, name: 'Demo Admin', email: 'admin@company.com', role: 'ADMIN', password: 'admin123' },
      'ceo': { id: 2, name: 'CEO', email: 'ceo@company.com', role: 'CEO', password: 'Ceo@12345' },
      'ceo@company.com': { id: 2, name: 'CEO', email: 'ceo@company.com', role: 'CEO', password: 'Ceo@12345' },
      'manager': { id: 3, name: 'Manager', email: 'manager@company.com', role: 'MANAGER', password: 'Manager@123' },
      'manager@company.com': { id: 3, name: 'Manager', email: 'manager@company.com', role: 'MANAGER', password: 'Manager@123' },
      'finance': { id: 4, name: 'Finance User', email: 'finance@company.com', role: 'FINANCE', password: 'Finance@123' },
      'finance@company.com': { id: 4, name: 'Finance User', email: 'finance@company.com', role: 'finance', password: 'Finance@123' },
    };

    const user = demoUsers[identifier];

    if (user && password === user.password) {
      return res.json({
        success: true,
        message: 'Login successful',
        data: {
          user: { id: user.id, name: user.name, email: user.email, role: user.role },
          token: 'demo_jwt_token'
        }
      });
    }
    res.status(401).json({ success: false, message: 'Invalid credentials' });
  });

  // Demo token verification
  app.get('/api/auth/verify-token', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader === 'Bearer demo_jwt_token') {
      return res.json({
        success: true,
        data: { user: { id: 1, name: 'Demo Admin', email: 'admin@company.com', role: 'ADMIN' } }
      });
    }
    res.status(401).json({ success: false, message: 'Invalid token' });
  });

  // Demo inventory routes
  app.get('/api/inventory/items', (req, res) => {
    res.json({ success: true, items: DEMO_DATA.items });
  });

  // Demo dashboard routes
  app.get('/api/dashboard/overview', (req, res) => {
    const overview = {
      totalItems: 1245,
      lowStockItems: 23,
      pendingOrders: 15,
      totalSuppliers: 45,
      monthlyPurchases: 89000.00,
      recentActivities: [
        { id: 1, type: 'stock_update', message: 'Stock updated for Office Chair', timestamp: new Date().toISOString() },
        { id: 2, type: 'new_order', message: 'New purchase order PO-2024-001 created', timestamp: new Date().toISOString() }
      ]
    };
    res.json({ success: true, data: overview });
  });

  // Demo suppliers routes
  app.get('/api/suppliers', (req, res) => {
    res.json({ success: true, suppliers: DEMO_DATA.suppliers });
  });

  // Demo procurement routes
  app.get('/api/procurement/orders', (req, res) => {
    res.json({ success: true, orders: DEMO_DATA.orders });
  });

  // Demo invoices routes
  app.get('/api/procurement/invoices', (req, res) => {
    res.json({
      success: true,
      message: 'Invoices retrieved successfully',
      data: [
        { id: 1, invoiceNumber: 'INV-2025-001', fileName: 'Invoice_Jan_2025.pdf', fileType: 'pdf', fileSize: 125000, status: 'approved', createdAt: new Date().toISOString(), description: JSON.stringify({ supplierName: 'Tech Solutions Inc', department: 'IT', purchasedBy: 'John Doe', approvedBy: 'Manager' }) },
        { id: 2, invoiceNumber: 'INV-2025-002', fileName: 'Invoice_Feb_2025.pdf', fileType: 'pdf', fileSize: 95000, status: 'pending', createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), description: JSON.stringify({ supplierName: 'Office Supplies Co', department: 'Procurement', purchasedBy: 'Jane Smith', approvedBy: 'Finance' }) }
      ],
      pagination: { currentPage: 1, totalPages: 1, totalInvoices: 2, hasNext: false, hasPrev: false }
    });
  });

  app.get('/api/procurement/invoices/:id', (req, res) => {
    const { id } = req.params;
    const invoice = [
      { id: 1, invoiceNumber: 'INV-2025-001', fileName: 'Invoice_Jan_2025.pdf', fileType: 'pdf', fileSize: 125000, status: 'approved', createdAt: new Date().toISOString(), description: JSON.stringify({ supplierName: 'Tech Solutions Inc', department: 'IT', purchasedBy: 'John Doe', approvedBy: 'Manager' }) },
      { id: 2, invoiceNumber: 'INV-2025-002', fileName: 'Invoice_Feb_2025.pdf', fileType: 'pdf', fileSize: 95000, status: 'pending', createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), description: JSON.stringify({ supplierName: 'Office Supplies Co', department: 'Procurement', purchasedBy: 'Jane Smith', approvedBy: 'Finance' }) }
    ].find(inv => inv.id === parseInt(id));

    if (invoice) {
      res.json({ success: true, data: invoice });
    } else {
      res.status(404).json({ success: false, message: 'Invoice not found' });
    }
  });

  app.put('/api/procurement/invoices/:id', (req, res) => {
    res.json({ success: true, message: 'Invoice updated successfully (DEMO)' });
  });

  app.post('/api/procurement/invoices/upload', (req, res) => {
    res.status(201).json({ success: true, message: 'Invoice uploaded successfully (DEMO)' });
  });

  // Demo users routes
  app.get('/api/users', (req, res) => {
    res.json({
      success: true,
      data: {
        users: [
          { id: 1, username: 'admin', email: 'admin@company.com', firstName: 'Demo', lastName: 'Admin', role: 'ADMIN', approvalStatus: 'approved', isActive: true, createdAt: new Date().toISOString() },
          { id: 2, username: 'ceo', email: 'ceo@company.com', firstName: 'CEO', lastName: 'User', role: 'CEO', approvalStatus: 'approved', isActive: true, createdAt: new Date().toISOString() },
          { id: 3, username: 'manager', email: 'manager@company.com', firstName: 'Manager', lastName: 'User', role: 'MANAGER', approvalStatus: 'approved', isActive: true, createdAt: new Date().toISOString() },
          { id: 4, username: 'finance', email: 'finance@company.com', firstName: 'Finance', lastName: 'User', role: 'FINANCE', approvalStatus: 'approved', isActive: true, createdAt: new Date().toISOString() }
        ],
        pagination: { currentPage: 1, totalPages: 1, totalUsers: 4, hasNext: false, hasPrev: false }
      }
    });
  });

  // Demo notifications routes
  app.get('/api/notifications', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, title: 'New Invoice Uploaded', message: 'Invoice INV-2025-001 has been uploaded', type: 'invoice', isRead: false, createdAt: new Date().toISOString() },
        { id: 2, title: 'User Approved', message: 'New user registration approved', type: 'user', isRead: false, createdAt: new Date(Date.now() - 3600000).toISOString() },
        { id: 3, title: 'Purchase Request Updated', message: 'PR-0005 status updated to approved', type: 'procurement', isRead: true, createdAt: new Date(Date.now() - 86400000).toISOString() }
      ],
      pagination: { totalNotifications: 3, unreadCount: 2 }
    });
  });

  // Demo notification contacts routes
  app.get('/api/notification-contacts', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, name: 'Admin Support', email: 'admin@company.com', phone: '+1-800-123-4567', type: 'email', isActive: true },
        { id: 2, name: 'Finance Team', email: 'finance@company.com', phone: '+1-800-987-6543', type: 'email', isActive: true }
      ]
    });
  });

  // Demo departments routes
  app.get('/api/departments', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, name: 'Finance', description: 'Finance and Accounting Department', head: 'John Smith', budget: 500000, isActive: true },
        { id: 2, name: 'IT', description: 'Information Technology Department', head: 'Sarah Johnson', budget: 750000, isActive: true },
        { id: 3, name: 'HR', description: 'Human Resources Department', head: 'Mike Brown', budget: 300000, isActive: true },
        { id: 4, name: 'Procurement', description: 'Procurement and Supply Chain', head: 'Lisa Davis', budget: 600000, isActive: true }
      ],
      pagination: { currentPage: 1, totalPages: 1, total: 4 }
    });
  });

  // Demo locations routes
  app.get('/api/inventory/locations', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, name: 'Warehouse A', address: '123 Industrial Blvd', city: 'New York', state: 'NY', zipCode: '10001', capacity: 10000, currentStock: 5234, manager: 'John Doe' },
        { id: 2, name: 'Warehouse B', address: '456 Commerce Ave', city: 'Los Angeles', state: 'CA', zipCode: '90001', capacity: 8000, currentStock: 4123, manager: 'Jane Smith' }
      ]
    });
  });

  // Demo assets routes
  app.get('/api/inventory/assets', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, assetNumber: 'ASSET-001', name: 'Dell Laptop', category: 'Computer', location: 'Warehouse A', purchaseDate: '2024-01-15', value: 1200, status: 'active' },
        { id: 2, assetNumber: 'ASSET-002', name: 'Office Chair', category: 'Furniture', location: 'Warehouse B', purchaseDate: '2024-02-20', value: 250, status: 'active' }
      ]
    });
  });

  // Demo payments routes
  app.get('/api/payments', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, paymentId: 'PAY-2025-001', invoiceId: 'INV-2025-001', amount: 5000, status: 'completed', method: 'bank_transfer', paidDate: new Date().toISOString() },
        { id: 2, paymentId: 'PAY-2025-002', invoiceId: 'INV-2025-002', amount: 3500, status: 'pending', method: 'check', paidDate: null }
      ]
    });
  });

  // Demo procurement/purchase-requests routes
  app.get('/api/procurement/purchase-requests', (req, res) => {
    res.json({
      success: true,
      data: [
        { id: 1, displayId: 'PR-0001', title: 'Office Supplies', status: 'approved', amount: 2500, createdBy: 'John Doe', createdAt: new Date().toISOString() },
        { id: 2, displayId: 'PR-0002', title: 'IT Equipment', status: 'pending', amount: 15000, createdBy: 'Jane Smith', createdAt: new Date(Date.now() - 86400000).toISOString() }
      ]
    });
  });
} else {
  // Production mode routes
  loadProductionDependencies();

  const routeMappings = {
    '/api/auth': 'authRoutes',
    '/api/supplierAuth': 'supplierAuthRoutes',
    '/api/users': 'userRoutes',
    '/api/suppliers': 'supplierRoutes',
    '/api/inventory': 'inventoryRoutes',
    '/api/procurement': 'procurementRoutes',
    '/api/dashboard': 'dashboardRoutes',
    '/api/supplierDashboard': 'supplierDashboard',
    '/api/reports': 'reportRoutes',
    '/api/notifications': 'notificationRoutes',
    '/api/notification-contacts': 'notificationContactRoutes',
    '/api/departments': 'departmentRoutes',
    '/api/locations': 'locationRoutes',
    '/api/assets': 'assetsRoutes',
    '/api/assetsType': 'assetsTypeRoutes',
    '/api/hoAssets': 'HoAssetsRoutes',
    '/api/chat': 'chatRoutes',
    '/api/payments': 'require("./routes/paymentRoutes")',
    '/api/supplierNotifications': 'supplierNotificationRoutes',
    '/api/expenses': 'expenseRoutes',
    '/api/travelReq': 'travelRequestRoutes',
    '/api/advanceReq': 'advRequestRoutes',
    '/api/accommodationReq': 'accomdationReqRoutes',
    '/api/approval-flow-settings': 'approvalFlowSettingsRoutes',
    '/api/railwayLetter': 'railwayLetterRoutes',
    '/api/pettyCash': 'pettyCashRoutes',
    '/api/expensesDashboard': 'expensesDashboardRoutes',
    '/api/po-design': 'poDesignRoutes',
    '/api/renewal-plans': 'renewalPlanRoutes',
    '/api/server-plans': 'serverPlanRoutes',
    '/api/parse-bill': 'parseBillRoutes',
    '/api/gemini': 'geminiRoutes',
    '/api/fcm': 'fcmRoutes',
    '/api/expense-permission': 'expensePermissionRoutes'
    };


  Object.entries(routeMappings).forEach(([path, routeKey]) => {
    if (routeKey.includes('require')) {
      app.use(path, require('./routes/paymentRoutes'));
    } else {
      app.use(path, routes[routeKey]);
    }
  });

  // Load invoice routes under procurement
  app.use('/api/procurement', require('./routes/invoiceRoutes'));

  app.use('/api/purchaseOrderField', require('./routes/purchaseOrderFieldRoutes'));
  app.use('/api/expense-permission', require('./routes/expensePermissionRoutes'));
}


app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Inventory Management API is running',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    mode: DEMO_MODE ? 'demo' : 'production'
  });
});

// Catch-all route to serve React's index.html for non-API routes
app.get('*', (req, res) => {
  const indexPath = path.join(frontendBuildPath, 'index.html');
  if (require('fs').existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).json({
      success: false,
      message: 'Route not found or frontend not built. In development'
    });
  }
});

// Swagger API Documentation (only in development and production mode)
if (IS_DEV && !DEMO_MODE) {
  const swaggerJsdoc = require('swagger-jsdoc');
  const swaggerUi = require('swagger-ui-express');

  const specs = swaggerJsdoc({
    definition: {
      openapi: '3.0.0',
      info: {
        title: 'Inventory & Procurement Management API',
        version: '1.0.0',
        description: 'A comprehensive API for managing inventory and procurement operations',
      },
      servers: [{ url: process.env.BACKEND_URL || 'https://api.inventory.indianrailwayads.com' }],
    },
    apis: ['./src/routes/*.js'],
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(specs));
}

// Error handling middleware
if (!DEMO_MODE) {
  app.use(notFound);
  app.use(errorHandler);
} else {
  app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
  });

  app.use((error, req, res) => {
    logger.error('Internal server error', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  });
}

const prepareApp = async () => {
  if (DEMO_MODE) {
    return;
  }

  try {
    await sequelize.authenticate();
    if (process.env.NODE_ENV !== 'test') {
      logger.info('Database connection established successfully');
    }

    // Ensure is_refilled column exists on supplier_catalog table
    try {
      await sequelize.query("ALTER TABLE supplier_catalog ADD COLUMN is_refilled TINYINT(1) NOT NULL DEFAULT 0;");
      logger.info('Database migration: added is_refilled column to supplier_catalog');
    } catch (err) {
      // Column already exists or table not created yet (sync will create it)
    }

    await sequelize.sync();
    await initializeInventoryReferenceData();

    if (process.env.NODE_ENV !== 'test') {
      logger.info('Database models synchronized');
    }
  } catch (error) {
    const dbTarget = {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
      database: process.env.DB_NAME || 'inventory_management',
      user: process.env.DB_USER || 'inventoryUser'
    };

    const rootCause = error?.parent || error?.original || error?.cause;

    logger.error('Unable to initialize application', error, {
      dbTarget,
      errorName: error?.name,
      errorCode: rootCause?.code || error?.code,
      errorErrno: rootCause?.errno || error?.errno,
      errorSyscall: rootCause?.syscall,
      errorAddress: rootCause?.address,
      errorPort: rootCause?.port,
      errorMessage: rootCause?.message || error?.message
    });
    throw error;
  }
};

const startServer = async () => {
  try {
    await prepareApp();

    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`API Health Check: https://api.inventory.indianrailwayads.com/health`);
      
      // Initialize cron jobs
      if (!DEMO_MODE) {
        initCron();
        initProcurementCron();
      }

      if (!DEMO_MODE && IS_DEV) {
        logger.info(`API Documentation: https://api.inventory.indianrailwayads.com/docs`);
      }
      if (DEMO_MODE) {
        logger.info('Demo credentials:');
        logger.info('  ADMIN: admin / admin123');
        logger.info('  CEO: ceo / Ceo@12345');
        logger.info('  MANAGER: manager / Manager@123');
        logger.info('  Finance: finance / Finance@123');
      }
    });

    return server;
  } catch (error) {
    logger.error('Unable to start server', error);
    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }
    throw error;
  }
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

module.exports = { app, startServer, prepareApp };