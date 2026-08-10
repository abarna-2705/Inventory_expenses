import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com';

// Create axios instance with optimized config
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000, // 15 second timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

export const advanceRequestAPI = {
  createRequest: (advanceData) => api.post('/advanceReq/create', advanceData, { timeout: 30000 }),
  getMyRequests: () => api.get('/advanceReq/my-requests'),
  getRequestById: (id) => api.get(`/advanceReq/${id}`),
  updateRequest: (id, advanceData) => api.put(`/advanceReq/update/${id}`, advanceData),
  deleteRequest: (id, reason) => api.delete(`/advanceReq/${id}`, { data: { reason } }),
  cancelRequest: (id, reason) => api.post(`/advanceReq/cancel/${id}`, { reason }),
  getAllRequests: () => api.get('/advanceReq/all'),
  approveRequest: (id, reason) => api.post(`/advanceReq/approve/${id}`, { reason }),
  rejectRequest: (id, reason) => api.post(`/advanceReq/reject/${id}`, { reason }),
  returnRequest: (id, reason) => api.post(`/advanceReq/return/${id}`, { reason }),
  clearPayment: (id, formData) => api.post(`/advanceReq/clear-payment/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  addTopUp: (id, payload) => api.post(`/advanceReq/${id}/topup`, payload),
};

export const expensesNavbarAPI = {
  getStatusCounts: () => api.get('/expenses/status-counts'),
}

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    // Let browser set multipart boundary automatically for FormData uploads.
    if (config.data instanceof FormData) {
      if (config.headers && config.headers['Content-Type']) {
        delete config.headers['Content-Type'];
      }
    }

    const isSupplierAuthRoute = config.url && config.url.includes('/supplierAuth');
    const isSupplierDashboardRoute = config.url && config.url.includes('/supplierDashboard');
    const isSupplierNotificationRoute = config.url && config.url.includes('/supplierNotifications');
    const isFcmRoute = config.url && config.url.includes('/fcm/');

    // '/api/suppliers' is for general management (Admin/Manager/CEO/Accounts)
    // Only routes specifically for supplier authentication or dashboard should use supplierToken
    const isSupplierRoute = isSupplierAuthRoute || isSupplierDashboardRoute || isSupplierNotificationRoute || isFcmRoute;

    // Use specific token based on route context
    let token = isSupplierRoute ? localStorage.getItem('supplierToken') : localStorage.getItem('userToken');

    // For FCM routes, match the token to the app context explicitly.
    // This prevents legacy supplier tokens from being reused after a user login,
    // and vice versa.
    if (isFcmRoute && config.data) {
      const requestedApp = config.data.app || 'invexpenses';
      const userToken = localStorage.getItem('userToken');
      const supplierToken = localStorage.getItem('supplierToken');

      if (requestedApp === 'ninjasuppliers') {
        token = supplierToken || userToken;
      } else if (requestedApp === 'invexpenses') {
        token = userToken || supplierToken;
      }
    }

    const fcmToken = localStorage.getItem('fcmToken');
    if (fcmToken) {
      config.headers['X-FCM-Token'] = fcmToken;
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Handle 401 Unauthorized - redirect to login
    if (error.response?.status === 401) {
      const isSupplierRoute =
        error.config?.url?.includes('/supplierAuth') ||
        error.config?.url?.includes('/supplier');

      localStorage.removeItem('fcmToken');
      // SILENT LOGOUT: Remove auth tokens and let the app handle the redirect via state/router
      // We avoid window.location.href to prevent infinite reload loops
      if (isSupplierRoute) {
        localStorage.removeItem('supplierToken');
      } else {
        localStorage.removeItem('userToken');
      }
    }

    // Handle network errors gracefully
    if (!error.response && error.code === 'ECONNABORTED') {
      error.message = 'Request timeout. Please check your connection and try again.';
    } else if (!error.response) {
      error.message = error.message || 'Network error. Please check your internet connection.';
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  supplierRegister: (userData) => api.post('/supplierAuth/register', userData),
  supplierLogin: (credentials) => api.post('/supplierAuth/login', credentials),
  verifyToken: () => api.get('/auth/verify-token'),
  supplierVerifyToken: () => {
    const token = localStorage.getItem("supplierToken");

    return api.get('/supplierAuth/verify-token', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  getSupplierProducts: () => api.get('/supplierAuth/products'),
  getSupplierProductDetails: (id) => api.get(`/supplierAuth/products/${id}`),
  getSupplierPurchaseOrders: () => api.get('/supplierAuth/purchase-orders'),
  getSupplierPurchaseRequest: () => api.get('/supplierAuth/purchase-request'),
  getSupplierPurchaseOrderDetails: (id) => api.get(`/supplierAuth/purchase-orders/${id}`),
  getSupplierPurchaseRequestDetails: (id) => api.get(`/supplierAuth/purchase-request/${id}`),
  getSupplierInvoices: () => api.get('/supplierAuth/invoices'),
  getSupplierInvoiceDetails: (id) => api.get(`/supplierAuth/invoices/${id}`),
  updateSupplierInvoice: (id, formData) => api.put(`/supplierAuth/invoices/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getSupplierDashboard: () => api.get('/supplierAuth/supplierDashboard'),
  submitSupplierQuotes: (payload) => api.post('/supplierAuth/supplier-pr-quotes', payload),
  getSupplierPRQuotes: () => api.get('/supplierAuth/supplier-pr-quotes'),
  updateSupplierQuote: (id, data) => api.put(`/supplierAuth/supplier-pr-quotes/${id}`, data),
  deleteSupplierQuote: (id) => api.delete(`/supplierAuth/supplier-pr-quotes/${id}`),
  updateProfile: (profileData) => api.put('/auth/update-profile', profileData),
  supplierUpdateProfile: (profileData) => api.put('/supplierAuth/update-profile', profileData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  }),
  changePassword: (passwordData) => api.put('/auth/change-password', passwordData),
  supplierChangePassword: (passwordData) => api.put('/supplierAuth/change-password', passwordData),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload),
  resetForgotPassword: (payload) => api.post('/auth/reset-password', payload),
  supplierForgotPassword: (payload) => api.post('/supplierAuth/forgot-password', payload),
  supplierResetPassword: (payload) => api.post('/supplierAuth/reset-password', payload),
  // Supplier Product Catalog
  getSupplierCatalog: () => api.get('/supplierAuth/catalog'),
  addCatalogProduct: (formData) => api.post('/supplierAuth/catalog', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateCatalogProduct: (id, formData) => api.put(`/supplierAuth/catalog/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteCatalogProduct: (id) => api.delete(`/supplierAuth/catalog/${id}`),
  // Admin view all supplier catalog
  getAllSupplierCatalog: () => api.get('/procurement/supplier-catalog'),
  // Notify supplier when product is added to cart
  notifyCartAdd: (productId, qty) => api.post('/procurement/cart-notification', { productId, qty }),
  refillCatalogProduct: (id, unit) => api.post(`/supplierAuth/catalog/${id}/refill`, { unit }),

  getSupCartItem: () => api.get('/supplierAuth/cart'),
  removeSupCartItem: (id) => api.delete(`/supplierAuth/cart/${id}`),
  addCartItem: (productId, quantity) => api.post('/supplierAuth/cart', { productId, quantity }),
};

// Cart API
export const cartAPI = {
  getCartItems: () => api.get('/procurement/cart'),
  addItem: (productId, quantity) => api.post('/procurement/cart', { productId, quantity }),
  removeItem: (id) => api.delete(`/procurement/cart/${id}`),
  clearCart: () => api.delete('/procurement/cart/clear'),
  purchase: () => api.post('/procurement/cart/purchase'),
};

// Dashboard API
export const dashboardAPI = {
  getOverview: () => api.get('/dashboard/overview'),
  getInventorySummary: () => api.get('/dashboard/inventory-summary'),
  getStationWiseAssets: () => api.get('/dashboard/assets_location'),
  getProcurementSummary: () => api.get('/dashboard/procurement-summary'),
  getSupplierPerformance: () => api.get('/dashboard/supplier-performance'),
  getDepartmentSpending: () => api.get('/dashboard/department-spending'),
  getAlerts: () => api.get('/dashboard/alerts'),
  getQuickStats: () => api.get('/dashboard/quick-stats'),
  getFinancialSummary: () => api.get('/dashboard/financial-summary'),
  getRecentAssets: () => api.get('/dashboard/recent-assets'),
  getMonthlyReceivedProducts: (year) => api.get(`/dashboard/monthly-received-products?year=${year}`),
};

// Inventory API
export const inventoryAPI = {
  getItems: (params) => api.get('/inventory/items', { params }),
  getItem: (id) => api.get(`/inventory/items/${id}`),
  createItem: (itemData) => api.post('/inventory/items', itemData),
  updateItem: (id, itemData) => api.put(`/inventory/items/${id}`, itemData),
  deleteItem: (id) => api.delete(`/inventory/items/${id}`),
  updateStock: (id, stockData) => api.post(`/inventory/items/${id}/stock`, stockData),
  getLowStockItems: () => api.get('/inventory/items/low-stock'),
  getMovements: (id, params) => api.get(`/inventory/items/${id}/movements`, { params }),
  getCategories: () => api.get('/inventory/categories'),
  createCategory: (categoryData) => api.post('/inventory/categories', categoryData),
  getUnits: () => api.get('/inventory/units'),
  createUnit: (unitData) => api.post('/inventory/units', unitData),
  getStats: () => api.get('/inventory/stats'),
  getAnalytics: () => api.get('/inventory/analytics'),
  getMonthlyPurchaseOrders: (year) =>
    api.get(`/inventory/monthly-po?year=${year}`),
  getTopItemsByValue: () => api.get('/inventory/top-items-value'),
  getQuotedPriceByDepartment: () => api.get('/inventory/quoted-price-by-department'),
  getAssetYearly: () =>
    api.get('/inventory/assets/yearly'),
  getAssetMonthly: (year) =>
    api.get(`/inventory/assets/monthly?year=${year}`),
  getAssetsByStation: () => api.get('/inventory/assets/station-wise'),
  createBulkAssets: (payload) => api.post('/assets/bulk', payload),
  getCategoryModels: () => api.get('/inventory/assets/category-models'),
  getMonthlyApprovedPOCost: (year) => api.get(`/inventory/monthly-approved-cost?year=${year}`),
  getMonthlyPurchaseRequests: (year) => api.get(`/inventory/monthly-pr?year=${year}`),
  getPRAnalytics: (year) => api.get(`/inventory/pr-analytics?year=${year}`),
  getPOAnalytics: (year) => api.get(`/inventory/po-analytics?year=${year}`),
  getTopQuotedPR: () => api.get('/inventory/purchase-requests/top-quoted'),
  getIndiaWideSupplier: () => api.get('/inventory/suppliers/worldwide'),
  getInvoicePayment: () => api.get('/inventory/invoicePayment'),
}

// Supplier API
export const supplierAPI = {
  getSuppliers: (params) => api.get('/suppliers', { params }),
  getInvoices: (params) => api.get('/invoice-numbers', { params }),
  getSupplier: (id) => api.get(`/suppliers/${id}`),
  createSupplier: (supplierData) => api.post('/suppliers', supplierData),
  updateSupplier: (id, supplierData) => api.put(`/suppliers/${id}`, supplierData),
  deleteSupplier: (id) => api.delete(`/suppliers/${id}`),
  permanentDeleteSupplier: (id) => api.delete(`/suppliers/${id}/permanent`),
  searchSuppliers: (query) => api.get('/suppliers/search', { params: { q: query } }),
  updateRating: (id, ratingData) => api.post(`/suppliers/${id}/rating`, ratingData),
  getStats: () => api.get('/suppliers/stats'),
  approveSupplier: (id) => api.post(`/suppliers/approve/${id}`),
  rejectSupplier: (id) => api.post(`/suppliers/reject/${id}`),
  sendPendingReason: (id, payload) => api.post(`/suppliers/${id}/pending-reason`, payload),
  getAllPoItems: () => api.get('/suppliers/AllpoItem'),
  getSupDepartment: () => api.get('/suppliers/supDepartment'),
  getSupplierCategories: () => api.get('/suppliers/supplier-category'),
};

export const supplierProductAPI = {
  getAllPoItems: () => api.get('/supplierAuth/all-po-items')
}

// Department API
export const departmentAPI = {
  getDepartments: (params) => api.get('/departments', { params }),
  createDepartment: (departmentData) => api.post('/departments', departmentData),
  updateDepartment: (id, departmentData) => api.put(`/departments/${id}`, departmentData),
  deleteDepartment: (id) => api.delete(`/departments/${id}`),
};

// Procurement API
export const procurementAPI = {
  // Purchase Requests
  getPurchaseRequests: (params) => api.get('/procurement/purchase-requests', { params }),
  getPurchaseRequestsForWorkflow: (params) => api.get('/procurement/workflow-data', { params }),
  getPurchaseRequestsAllQuotes: (params) => api.get('/procurement/purchase-requests/full', { params }),
  getPurchaseRequestApprovers: (params) => api.get('/procurement/purchase-requests/approvers', { params }),
  getPurchaseRequest: (id) => api.get(`/procurement/purchase-requests/${id}`),
  createPurchaseRequest: (prData) => api.post('/procurement/purchase-requests', prData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  }),
  updatePurchaseRequest: (id, prData) => api.put(`/procurement/purchase-requests/${id}`, prData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  }),
  submitPurchaseRequest: (id, data = {}) => api.post(`/procurement/purchase-requests/${id}/submit`, data),
  submitPurchaseOrder: (id, data = {}) => api.post(`/procurement/purchase-orders/${id}/submit`, data),
  submitInvoice: (id, data = {}) => api.post(`/procurement/invoices/${id}/submit`, data),
  approvePurchaseRequest: (id) => api.post(`/procurement/purchase-requests/${id}/approve`),
  createProductsToReceived: (data) =>
    api.post(`/procurement/products-to-received`, data, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }),
  approveQuote: (prId, quoteNumber, reason, price) =>
    api.post(
      `/procurement/purchase-requests/${prId}/quotes/${quoteNumber}/approve`,
      { reason, price }
    ),
  deleteQuote: (prId, quoteNumber) =>
    api.delete(
      `/procurement/purchase-requests/${prId}/quotes/${quoteNumber}`
    ),
  approvePurchaseOrder: (id) => api.post(`/procurement/purchase-orders/${id}/approve`),
  approveInvoice: (id) => api.post(`/procurement/invoices/${id}/approve`),
  rejectPurchaseRequest: (id, reason) => api.post(`/procurement/purchase-requests/${id}/reject`, reason),
  rejectPurchaseOrder: (id, reason) => api.post(`/procurement/purchase-orders/${id}/reject`, reason),
  rejectInvoice: (id, reason) => api.post(`/procurement/invoices/${id}/reject`, reason),
  createPurchaseRequestVoiceNote: (id, payload) => api.post(`/procurement/purchase-requests/${id}/voice-notes`, payload),
  updatePurchaseOrderStatus: (id, status) => api.put(`/procurement/purchase-orders/${id}/status`, status),
  getPurchaseRequestVoiceNoteAudio: (id, noteId) =>
    api.get(`/procurement/purchase-requests/${id}/voice-notes/${noteId}/audio`, {
      responseType: 'blob',
    }),

  // Purchase Orders
  getPurchaseOrders: (params) => api.get('/procurement/purchase-orders', { params }),
  getPurchaseOrder: (id) => api.get(`/procurement/purchase-orders/${id}`),
  getProducts: (params) => api.get('/procurement/products', { params }),
  createPurchaseOrder: (poData) => api.post('/procurement/purchase-orders', poData),
  updatePurchaseOrder: (id, poData) => api.put(`/procurement/purchase-orders/${id}`, poData),
  deletePurchaseOrder: (id) => api.delete(`/procurement/purchase-orders/${id}`),

  // Invoices
  getInvoices: (params) => api.get('/procurement/invoices', { params }),
  getSupInvoices: (params) => api.get('/procurement/supplierInvoices', { params }),
  getSupInvoiceDetails: (id) => api.get(`/procurement/supplierInvoices/${id}`),
  getInvoice: (id) => api.get(`/procurement/invoices/${id}`),
  getAllPoItemsInv: () => api.get('/procurement/invoices/all-po-items'),
  uploadInvoice: (formData) => api.post('/procurement/invoices/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  uploadSupplierInvoice: (formData) => api.post('/supplierAuth/invoices/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  downloadInvoice: (id) => api.get(`/procurement/invoices/${id}/download`, {
    responseType: 'blob',
  }),
  deleteInvoice: (id) => api.delete(`/procurement/invoices/${id}`),

  // Stats
  getStats: () => api.get('/procurement/stats'),
  subscribeRefill: (productId) => api.post('/procurement/refill-subscribe', { productId }),
};

export const expensesAPI = {
  createExpense: (expenseData) => api.post('/expenses/create-expense', expenseData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getExpenses: (params) => api.get('/expenses', { params }),
  getOverallRequests: (params) => api.get('/expenses/overall-request', { params }),
  getExtractedExpenses: (params) => api.get('/expenses/extracted', { params }),
  getExpense: (id) => api.get(`/expenses/${id}`),
  updateExpense: (id, expenseData) => api.put(`/expenses/update/${id}`, expenseData),
  deleteExpense: (id, reason) => api.delete(`/expenses/${id}`, { data: { reason } }),
  getStats: () => api.get('/expenses/stats'),
  getDeletedExpenses: (params) => api.get('/expenses/deleted', { params }),
  restoreExpense: (id) => api.put(`/expenses/restore/${id}`),
  permanentlyDeleteExpense: (id) => api.delete(`/expenses/permanent/${id}`),
  getMyExpenses: (params) => api.get('/expenses/my-expenses', { params }),
  getExpenseById: (id) => api.get(`/expenses/getExpenses/${id}`),
  getExpenseBatchById: (batchId) => api.get(`/expenses/batch/${batchId}`),
  approveExpense: (id, comments, transactionRef) => api.post(`/expenses/${id}/approve`, { comments, transactionRef }),
  updateBillSent: (id, formData) => api.put(`/expenses/${id}/bill-sent`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  onHoldExpense: (id, comments) => api.post(`/expenses/${id}/onHold`, { comments }),
  approveFromHold: (id, data) => api.post(`/expenses/${id}/approveFromHold`, data),
  returnExpense: (id, comments) => api.post(`/expenses/${id}/return`, { comments }),
  rejectExpense: (id, reason) => api.post(`/expenses/${id}/reject`, { reason }),
  getPendingExpenses: () => api.get('/expenses/pending'),
  getExtractedDrafts: () => api.get('/expenses/extracted-drafts'),
  getOnHoldExpenses: () => api.get('/expenses/on-hold-expenses'),
  getRejectedExpenses: () => api.get('/expenses/rejected'),
  getMatchingRequests: (params) => api.get('/expenses/matching-requests', { params }),
  getImportedRequestIdsByType: () => api.get('/expenses/imported-request-ids'),
  getMakeMyTripLedger: () => api.get('/expenses/make-my-trip-ledger'),
  getMakeMyTripAccountDetail: () => api.get('/expenses/make-my-trip-account-detail'),
  getMakeMyTripAccountHistory: () => api.get('/expenses/make-my-trip-account-history'),
  getExpenseBatchById: (batchId) => api.get(`/expenses/batch/${batchId}`),
  declineExpenseBills: (billIds, reason) => api.post('/expenses/decline-bills', { billIds, reason }),
  saveMakeMyTripAccountDetail: (formData) => api.post('/expenses/make-my-trip-account-detail', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getApprovedUsers: () => api.get('/expenses/approved-users'),
}

export const expensePermissionAPI = {
  checkStatus: (module) => api.get('/expense-permission/status', { params: module ? { module } : undefined }),
  raiseRequest: (reason, module) => api.post('/expense-permission/request', { reason, module }),
  getAllTickets: () => api.get('/expense-permission/tickets'),
  approveTicket: (id, adminComments) => api.put(`/expense-permission/tickets/${id}/approve`, { adminComments }),
  rejectTicket: (id, rejectionReason) => api.put(`/expense-permission/tickets/${id}/reject`, { rejectionReason }),
};



export const travelRequestAPI = {
  createRequest: (travelData) => api.post('/travelReq/create', travelData, { timeout: 30000 }),
  getMyRequests: () => api.get('/travelReq/my-requests'),
  getAllRequests: () => api.get('/travelReq/all'),
  getRequestById: (id) => api.get(`/travelReq/${id}`),
  updateRequest: (id, travelData) => api.put(`/travelReq/update/${id}`, travelData),
  cancelRequest: (id, reason) => api.post(`/travelReq/cancel/${id}`, { reason }),
  approveRequest: (id, reason) => api.post(`/travelReq/approve/${id}`, { reason }),
  rejectRequest: (id, reason) => api.post(`/travelReq/reject/${id}`, { reason }),
  returnRequest: (id, reason) => api.post(`/travelReq/return/${id}`, { reason }),
  sendTicket: (id, formData) => api.post(`/travelReq/send-ticket/${id}`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  }),
  shareTicket: (id) => api.post(`/travelReq/shareTicket/${id}`),
  priceCheck: (id, payload) => api.post(`/travelReq/price-check/${id}`, payload),
  deleteRequest: (id, reason) => api.delete(reason ? `/travelReq/${id}?reason=${encodeURIComponent(reason)}` : `/travelReq/${id}`),
};


export const accommodationRequestAPI = {
  createRequest: (accomData) => api.post('/accommodationReq/create', accomData, { timeout: 30000 }),
  getMyRequests: () => api.get('/accommodationReq/my-requests'),
  getRequestById: (id) => api.get(`/accommodationReq/${id}`),
  updateRequest: (id, accomData) => api.put(`/accommodationReq/update/${id}`, accomData),
  cancelRequest: (id, reason) => api.post(`/accommodationReq/cancel/${id}`, { reason }),
  deleteRequest: (id, reason) => api.delete(reason ? `/accommodationReq/${id}?reason=${encodeURIComponent(reason)}` : `/accommodationReq/${id}`),
  getAllRequests: () => api.get('/accommodationReq/all'),
  approveRequest: (id, reason) => api.post(`/accommodationReq/approve/${id}`, { reason }),
  rejectRequest: (id, reason) => api.post(`/accommodationReq/reject/${id}`, { reason }),
  returnRequest: (id, reason) => api.post(`/accommodationReq/return/${id}`, { reason }),
  sendTicket: (id, formData) => api.post(`/accommodationReq/send-ticket/${id}`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  }),
  priceCheck: (id, payload) => api.post(`/accommodationReq/price-check/${id}`, payload),
};

export const approvalFlowSettingsAPI = {
  getSettings: () => api.get('/approval-flow-settings'),
  getSettingsByModule: (module) => api.get(`/approval-flow-settings/${module}`),
  updateSetting: (module, payload) => api.put(`/approval-flow-settings/${module}`, payload),
};

export const expensesDashboardAPI = {
  getAnalytics: (params) => api.get('/expensesDashboard/analytics', { params }),
  getExpensesDashboard: (params) => api.get('/expensesDashboard', { params }),

  // PODesign
  savePODesign: (data) => api.post('/po-design', data),
  getPODesign: (poId) => api.get(`/po-design/${poId}`),

  getStageCounts: () => api.get('/expensesDashboard/stage-counts'),
  getByDepartment: () => api.get('/expensesDashboard/by-department'),
  getTopSpenders: (params) => api.get('/expensesDashboard/top-spenders', { params }),
  getRecentActivities: (params) => api.get('/expensesDashboard/recent-activities', { params }),
  getAdvanceAnalytics: (params) => api.get('/expensesDashboard/advance-analytics', { params }),
  getTravelAnalytics: (params) => api.get('/expensesDashboard/travel-analytics', { params }),
  getAccommodationAnalytics: (params) => api.get('/expensesDashboard/accommodation-analytics', { params }),
};

export const pettyCashAPI = {
  getSummary: () => api.get('/pettyCash/summary'),
  getAll: (params) => api.get('/pettyCash', { params }),
  recalculateBalances: () => api.post('/pettyCash/recalculate-balances'),
  create: (data) => api.post('/pettyCash/create', data),
  update: (id, payload) => api.put(`/pettyCash/${id}`, payload),
  approve: (id) => api.post(`/pettyCash/approve/${id}`),
  reject: (id, reason) => api.post(`/pettyCash/reject/${id}`, { reason }),
  remove: (id) => api.delete(`/pettyCash/${id}`),
}
// User API
export const userAPI = {
  getUsers: (params) => api.get('/users', { params }),
  getUser: (id) => api.get(`/users/${id}`),
  createUser: (userData) => api.post('/users', userData),
  updateUser: (id, userData) => api.put(`/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/users/${id}`),
  permanentDeleteUser: (id) => api.delete(`/users/${id}/permanent`),
  getDepartments: () => api.get('/users/departments'),
  resetPassword: (id, passwordData) => api.post(`/users/${id}/reset-password`, passwordData),
};

// Notifications API
export const notificationAPI = {
  getNotifications: (params) => api.get('/notifications', { params }),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
};

export const supplierNotificationAPI = {
  getNotifications: (params) => api.get('/supplierNotifications', { params }),
  markAsRead: (id) => api.put(`/supplierNotifications/${id}/read`),
};

export const notificationContactsAPI = {
  list: (params) => api.get('/notification-contacts', { params }),
  create: (payload) => api.post('/notification-contacts', payload),
  update: (id, payload) => api.put(`/notification-contacts/${id}`, payload),
  remove: (id) => api.delete(`/notification-contacts/${id}`),
};

// Payment API
export const paymentAPI = {
  getGateways: () => api.get('/payments/gateways'),
  getPayments: (params) => api.get('/payments', { params }),
  getPayment: (id) => api.get(`/payments/${id}`),
  getStats: () => api.get('/payments/stats'),
  createOrder: (paymentData) => api.post('/payments/create-order', paymentData),
  verifyPayment: (verificationData) => api.post('/payments/verify', verificationData),
  confirmPayment: (id, confirmData) => api.post(`/payments/${id}/confirm`, confirmData),
  refundPayment: (id, refundData) => api.post(`/payments/${id}/refund`, refundData),
  cancelPayment: (id, cancelData) => api.post(`/payments/${id}/cancel`, cancelData),
};

// Chat API
export const chatAPI = {
  getUnreadCounts: () => api.get('/chat/unread-counts'),
  markAsRead: (prId) => api.post(`/chat/${prId}/read`),
};

export default api;