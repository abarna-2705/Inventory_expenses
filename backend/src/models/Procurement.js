const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const resolveUserDisplayName = (userLike, fallbackId) => {
  if (!userLike) {
    return fallbackId ? `User #${fallbackId}` : 'Unknown';
  }

  if (typeof userLike === 'string') {
    return userLike;
  }

  if (typeof userLike === 'number') {
    return `User #${userLike}`;
  }

  if (typeof userLike === 'object') {
    const firstName = userLike.firstName || userLike.first_name;
    const lastName = userLike.lastName || userLike.last_name;
    const combined = [firstName, lastName].filter(Boolean).join(' ').trim();
    if (combined) {
      return combined;
    }

    if (typeof userLike.name === 'string' && userLike.name.trim()) {
      return userLike.name.trim();
    }

    if (typeof userLike.fullName === 'string' && userLike.fullName.trim()) {
      return userLike.fullName.trim();
    }

    if (typeof userLike.email === 'string' && userLike.email.trim()) {
      return userLike.email.trim();
    }

    if (typeof userLike.username === 'string' && userLike.username.trim()) {
      return userLike.username.trim();
    }
  }

  return fallbackId ? `User #${fallbackId}` : 'Unknown';
};

const PurchaseRequest = sequelize.define('PurchaseRequest', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  prNumber: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    field: 'pr_number'
  },
  department: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  requestedBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'requested_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  priority: {
    type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT'),
    defaultValue: 'MEDIUM'
  },
  status: {
    type: DataTypes.ENUM('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CONVERTED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED', 'QUOTE_APPROVED'),
    defaultValue: 'DRAFT'
  },
  selectedApproverId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'selected_approver_id',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  totalAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'total_amount'
  },
  justification: {
    type: DataTypes.TEXT
  },
  requiredDate: {
    type: DataTypes.DATEONLY,
    field: 'required_date'
  },
  approvedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'approved_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  approvedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'approved_at'
  },
  rejectionReason: {
    type: DataTypes.TEXT,
    field: 'rejection_reason'
  },
  quote_remark: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'quote_remark'
  },
  quotePrice: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'quote_price'
  },
  quoteDocument: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'quote_document'
  },
  adminSelectedQuoteIndex: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'admin_selected_quote_index'
  },
  managerNegotiatedAmount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'manager_negotiated_amount'
  },
  approverNegotiatedAmount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'approver_negotiated_amount'
  },
  accountsNegotiatedAmount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'accounts_negotiated_amount'
  },
  ceoNegotiatedAmount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'ceo_negotiated_amount'
  },
  approverApprovedByName: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'approver_approved_by_name'
  },
  managerApprovedByName: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'manager_approved_by_name'
  },
  accountsApprovedByName: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'accounts_approved_by_name'
  },
  ceoApprovedByName: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'ceo_approved_by_name'
  },
  finalApprovedAmount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'final_approved_amount'
  },
  quoteUploadedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'quote_uploaded_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  quoteUploadedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'quote_uploaded_at'
  },
  quoteDeletedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'quote_deleted_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  quoteDeletedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'quote_deleted_at'
  },
  deletedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'deleted_at'
  },
  deletedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'deleted_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  }
}, {
  tableName: 'purchase_requests',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const PurchaseRequestApproval = sequelize.define('PurchaseRequestApproval', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  prId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'pr_id',
    // references: {
    //   model: 'purchase_requests',
    //   key: 'id'
    // }
  },
  approverId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'approver_id',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  approvalLevel: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 1,
    field: 'approval_level'
  },
  status: {
    type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED', 'NEGOTIATED'),
    defaultValue: 'PENDING'
  },
  remark: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  negotiatedPrice: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'negotiated_price'
  },
  decidedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'decided_at'
  }
}, {
  tableName: 'purchase_request_approvals',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const PurchaseRequestItem = sequelize.define('PurchaseRequestItem', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  prId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'pr_id',
    // references: {
    //   model: 'purchase_requests',
    //   key: 'id'
    // }
  },
  itemId: {
    type: DataTypes.INTEGER,
    field: 'item_id',
    // references: {
    //   model: 'items',
    //   key: 'id'
    // }
  },
  itemDescription: {
    type: DataTypes.STRING(500),
    allowNull: false,
    field: 'item_description'
  },
  quantity: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  unitPrice: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'unit_price'
  },
  gstRate: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'gst_rate'
  },
  totalPrice: {
    type: DataTypes.DECIMAL(15, 2),
    field: 'total_price'
  },
  purchaseImage: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'purchase_image'
  },
  imgUrl: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'img_url'
  },
  remarks: {
    type: DataTypes.TEXT
  },
  finalQuotePrice: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    field: 'final_quote_price'
  }
}, {
  tableName: 'purchase_request_items',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

const RFQRequest = sequelize.define('RFQRequest', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  rfqNumber: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    field: 'rfq_number'
  },
  prId: {
    type: DataTypes.INTEGER,
    field: 'pr_id',
    // references: {
    //   model: 'purchase_requests',
    //   key: 'id'
    // }
  },
  title: {
    type: DataTypes.STRING(200)
  },
  description: {
    type: DataTypes.TEXT
  },
  status: {
    type: DataTypes.ENUM('DRAFT', 'SENT', 'RESPONSES_RECEIVED', 'EVALUATED', 'CLOSED'),
    defaultValue: 'DRAFT'
  },
  quoteDeadline: {
    type: DataTypes.DATEONLY,
    field: 'quote_deadline'
  },
  termsConditions: {
    type: DataTypes.TEXT,
    field: 'terms_conditions'
  },
  createdBy: {
    type: DataTypes.INTEGER,
    field: 'created_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  }
}, {
  tableName: 'rfq_requests',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const PurchaseOrder = sequelize.define('PurchaseOrder', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  poNumber: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    field: 'po_number'
  },
  extraTableId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'extra_table_id',
    // references: {
    //   model: 'purchase_orders_extra',
    //   key: 'id'
    // }
  },
  rfqId: {
    type: DataTypes.INTEGER,
    field: 'rfq_id',
    // references: {
    //   model: 'rfq_requests',
    //   key: 'id'
    // }
  },
  prId: {
    type: DataTypes.INTEGER,
    field: 'pr_id',
    // references: {
    //   model: 'purchase_requests',
    //   key: 'id'
    // }
  },
  orderById: {
    type: DataTypes.INTEGER,
    field: 'order_by_id',
    // references: {
    //   model: 'orders_by',
    //   key: 'id'
    // }
  },
  orderToId: {
    type: DataTypes.INTEGER,
    field: 'order_to_id',
    // references: {
    //   model: 'suppliers',
    //   key: 'id'
    // }
  },
  // status: {
  //   type: DataTypes.ENUM('DRAFT', 'PENDING', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED'),
  //   defaultValue: 'DRAFT'
  // },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'PENDING',
    validate: {
      isIn: [['DRAFT', 'PENDING', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED', 'APPROVED', 'REJECTED']]
    }
  },
  orderDate: {
    type: DataTypes.DATEONLY,
    field: 'order_date'
  },
  expectedDeliveryDate: {
    type: DataTypes.DATEONLY,
    field: 'expected_delivery_date'
  },
  totalInWords: {
    type: DataTypes.JSON,
    allowNull: true,
    field: 'total_in_words'
  },
  actualDeliveryDate: {
    type: DataTypes.DATEONLY,
    field: 'actual_delivery_date'
  },
  totalAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'total_amount'
  },
  taxAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'tax_amount'
  },
  discountAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'discount_amount'
  },
  netAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'net_amount'
  },
  paymentTerms: {
    type: DataTypes.STRING(200),
    field: 'payment_terms'
  },
  pdfPath: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'pdfPath'
  },
  createdBy: {
    type: DataTypes.INTEGER,
    field: 'created_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  approvedBy: {
    type: DataTypes.INTEGER,
    field: 'approved_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  approvedAt: {
    type: DataTypes.DATE,
    field: 'approved_at'
  }
}, {
  tableName: 'purchase_orders',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const PurchaseOrderItem = sequelize.define('PurchaseOrderItem', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  poId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'po_id',
    // references: {
    //   model: 'purchase_orders',
    //   key: 'id'
    // }
  },
  itemId: {
    type: DataTypes.INTEGER,
    field: 'item_id',
    // references: {
    //   model: 'items',
    //   key: 'id'
    // }
  },
  itemDescription: {
    type: DataTypes.STRING(500),
    field: 'item_description'
  },
  quantity: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  unitPrice: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'unit_price'
  },
  dynamicFields: {
    type: DataTypes.JSON,
    allowNull: true,
    field: 'dynamic_fields'
  },
  itemImage: {
    type: DataTypes.STRING(500),
    field: 'item_image'
  },
  amount: {
    type: DataTypes.DECIMAL(15, 2)
  },

  gstRate: {
    type: DataTypes.DECIMAL(5, 2),
    field: 'gst_rate'
  },
  cgstAmount: {
    type: DataTypes.DECIMAL(15, 2),
    field: 'cgst'
  },
  sgstAmount: {
    type: DataTypes.DECIMAL(15, 2),
    field: 'sgst'
  },
  igstAmount: {
    type: DataTypes.DECIMAL(15, 2),
    field: 'igst'
  },

  discountAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'discount_amount'
  },

  // extraChargeAmount: {
  //   type: DataTypes.DECIMAL(15, 2),
  //   defaultValue: 0,
  //   field: 'extra_charge_amount'
  // },

  taxDiscountAmount: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'tax_discount_amount'
  },

  // taxExtraChargeAmount: {
  //   type: DataTypes.DECIMAL(15, 2),
  //   defaultValue: 0,
  //   field: 'tax_extra_charge_amount'
  // },

  totalAmount: {
    type: DataTypes.DECIMAL(15, 2),
    field: 'total_price'
  },
  remarks: {
    type: DataTypes.TEXT
  },
  purchaseImage: {
    type: DataTypes.STRING(550),
    field: 'purchase_image',
    allowNull: true
  },
  imgUrl:{
    type:DataTypes.STRING(500),
    allowNull:true,
    field:"img_url"
  }
}, {
  tableName: 'purchase_order_items',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

const PurchaseOrderApproval = sequelize.define('PurchaseOrderApproval', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  poId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'po_id',
    // references: {
    //   model: 'purchase_orders',
    //   key: 'id'
    // }
  },
  approverId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'approver_id',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  status: {
    type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
    defaultValue: 'PENDING'
  },
  remark: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  decidedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'decided_at'
  },
  rejectedAt:{
    type: DataTypes.DATE,
    allowNull: true,
    field: 'rejected_at'
  },
  rejectedBy:{
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'rejected_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  }
}, {
  tableName: 'purchase_order_approvals',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const PurchaseRequestVoiceNote = sequelize.define('PurchaseRequestVoiceNote', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  prId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'pr_id',
    // references: {
    //   model: 'purchase_requests',
    //   key: 'id'
    // }
  },
  recordedBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'recorded_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  transcript: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  audioMimeType: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'audio_mime_type'
  },
  audioDuration: {
    type: DataTypes.DECIMAL(8, 2),
    allowNull: true,
    field: 'audio_duration'
  },
  audioContent: {
    type: DataTypes.BLOB('long'),
    allowNull: false,
    field: 'audio_content'
  }
}, {
  tableName: 'purchase_request_voice_notes',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

// Instance methods
PurchaseRequest.prototype.canBeApproved = function () {
  return this.status === 'SUBMITTED';
};

PurchaseRequest.prototype.canBeRejected = function () {
  return this.status === 'SUBMITTED';
};

PurchaseRequest.prototype.approve = async function (approvedBy) {
  this.status = 'APPROVED';
  this.approvedBy = approvedBy;
  this.approvedAt = new Date();
  await this.save();
};

PurchaseRequest.prototype.reject = async function (rejectionReason) {
  this.status = 'REJECTED';
  this.rejectionReason = rejectionReason;
  await this.save();
};

PurchaseRequest.prototype.toJSON = function () {
  const values = { ...this.get({ plain: true }) };

  // Ensure timestamps are always included
  if (this.createdAt) {
    values.createdAt = this.createdAt;
  }
  if (this.updatedAt) {
    values.updatedAt = this.updatedAt;
  }

  const requesterLike = values.requester
    || values.requestedByUser
    || values.createdBy
    || null;

  const requesterName = resolveUserDisplayName(requesterLike, values.requestedBy);

  values.requestedByName = requesterName;
  values.createdByName = requesterName;

  // Aggregate selected quote price from negotiated amounts or original quote price
  values.selectedQuotePrice = values.accountsNegotiatedAmount || 
                             values.managerNegotiatedAmount || 
                             values.approverNegotiatedAmount || 
                             values.quotePrice || 
                             0;

  return values;
};

PurchaseOrder.prototype.updateStatus = async function () {
  const items = await this.getItems();
  const totalOrdered = items.reduce((sum, item) => sum + parseFloat(item.quantity || 0), 0);

  // Dynamically require Products model to avoid circular dependency
  const Products = require('./Product');

  // Sum received qty from Products table for this PO
  const receivedSum = await Products.sum('received_qty', {
    where: { po_id: this.id }
  });

  const totalReceived = receivedSum || 0;

  if (totalReceived === 0) {
    if (!['PARTIALLY_RECEIVED', 'RECEIVED'].includes(this.status)) {
      // Keep existing status (PENDING, APPROVED, etc.)
    } else {
      this.status = 'ORDERED';
    }
  } else if (totalReceived >= totalOrdered) {
    this.status = 'RECEIVED';
    this.actualDeliveryDate = new Date();
  } else {
    this.status = 'PARTIALLY_RECEIVED';
  }

  await this.save();
};

// Class methods
PurchaseRequest.generatePRNumber = async function () {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');

  const lastPR = await this.findOne({
    where: {
      prNumber: {
        [sequelize.Sequelize.Op.like]: `PR${year}${month}%`
      }
    },
    order: [['prNumber', 'DESC']]
  });

  let sequence = 1;
  if (lastPR) {
    const lastSequence = parseInt(lastPR.prNumber.substr(-4));
    sequence = lastSequence + 1;
  }

  return `PR${year}${month}${String(sequence).padStart(4, '0')}`;
};

PurchaseOrder.generatePONumber = async function () {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');

  const lastPO = await this.findOne({
    where: {
      poNumber: {
        [sequelize.Sequelize.Op.like]: `PO${year}${month}%`
      }
    },
    order: [['poNumber', 'DESC']]
  });

  let sequence = 1;
  if (lastPO) {
    const lastSequence = parseInt(lastPO.poNumber.substr(-4));
    sequence = lastSequence + 1;
  }

  return `PO${year}${month}${String(sequence).padStart(4, '0')}`;
};


module.exports = {
  PurchaseRequest,
  PurchaseRequestItem,
  PurchaseRequestApproval,
  RFQRequest,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderApproval,
  PurchaseRequestVoiceNote
};