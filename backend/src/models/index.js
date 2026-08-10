const { PurchaseOrder, PurchaseRequest, PurchaseOrderItem, PurchaseRequestItem, PurchaseRequestApproval, PurchaseOrderApproval, RFQRequest, PurchaseRequestVoiceNote } = require('./Procurement');
const PurchaseOrderExtra = require('./PurchaseOrderExtra');
const OrdersBy = require('./OrdersBy');
const Supplier = require('./Supplier');
const Invoice = require('./Invoice');
const InvoiceApproval = require('./InvoiceApproval');
const HOAssets = require('./HOAssets');
const Department = require('./Department');
const NewUser = require('./NewUser');
const ChatRoom = require('./ChatRoom');
const ChatMessage = require('./ChatMessage');
const ChatReadStatus = require('./ChatReadStatus');
const Products = require('./Product');
const Payment = require('./Payment');
const SupplierCategories = require('./SupplierCategories');
const SupplierDepartment = require('./SupplierDepartment');
const PODesign = require('./PODesign');
const Asset = require('./Assets');
const { Category } = require('./Inventory');
const RenewalPlan = require('./RenewalPlan');
const ServerPlan = require('./ServerPlan');
const SupplierPRQuotes = require('./SupplierPRQuotes');
const QuoteNegotiationHistory = require('./QuoteNegotiationHistory');
const PurchaseRequestSupplier = require('./PurchaseRequestSupplier');
const SupplierCatalog = require('./SupplierCatalog');
const ExtractedExpense = require('./ExtractedExpense');
const CartItem = require('./CartItem');
const AssetsType = require('./AssetsType');
const Expense = require('./Expense');
const { Item, Unit, StockMovement } = require('./Inventory');
const SupplierNotification = require('./SupplierNotification');
const PettyCash = require('./PettyCash');
const Notification = require('./Notification');
const Location = require('./Location');
const AssetWarrantyHistory = require('./AssetWarrantyHistory');
const TravelRequest = require('./TravelRequest');
const AdvanceRequest = require('./AdvanceRequest');
const AccommodationRequest = require('./AccommodationRequest');
const RailwayLetter = require('./RailwayLetter');
const ApprovalFlowSetting = require('./ApprovalFlowSetting');
const MakeMyTripAccountDetail = require('./MakeMyTripAccountDetail');
const RefillSubscription = require('./RefillSubscription');
const AssetAssignmentHistory = require('./AssetAssignmentHistory');
const HOAssetAssignmentHistory = require('./HOAssetAssignmentHistory');
const AssetRepairHistory = require('./AssetRepairHistory');
const HOAssetRepairHistory = require('./HOAssetRepairHistory');
const AssetLocationTransferHistory = require('./AssetLocationTransferHistory');
const ExpensePermissionRequest = require('./ExpensePermissionRequest');



// --- User Associations ---
NewUser.belongsTo(NewUser, { as: 'manager', foreignKey: 'managerId' });

// --- PurchaseOrder Associations ---
PurchaseOrder.hasOne(PurchaseOrderExtra, {
  foreignKey: 'purchaseOrderId',
  as: 'extra',
  onDelete: 'CASCADE',
});

PurchaseOrderExtra.belongsTo(PurchaseOrder, {
  foreignKey: 'purchaseOrderId',
  as: 'purchaseOrder',
});

OrdersBy.hasMany(PurchaseOrder, {
  foreignKey: 'orderById',
  as: 'purchaseOrders',
});

PurchaseOrder.belongsTo(OrdersBy, {
  foreignKey: 'orderById',
  as: 'orderedBy',
});

PurchaseOrder.belongsTo(Supplier, {
  foreignKey: 'orderToId',
  as: 'supplier',
});

Supplier.hasMany(PurchaseOrder, {
  foreignKey: 'orderToId',
  as: 'purchaseOrders',
});

PurchaseOrder.belongsTo(PurchaseRequest, {
  foreignKey: 'prId',
  as: 'purchaseRequest'
});

PurchaseOrder.belongsTo(RFQRequest, {
  foreignKey: 'rfqId',
  as: 'rfq'
});

PurchaseOrder.hasMany(PurchaseOrderItem, {
  foreignKey: 'poId',
  as: 'items'
});

PurchaseOrder.hasMany(PurchaseOrderApproval, {
  foreignKey: 'poId',
  as: 'approvals'
});

PurchaseOrder.hasMany(PurchaseOrderExtra, {
  foreignKey: 'poId',
  as: 'extras'
});

PurchaseOrder.hasMany(Products, {
  foreignKey: 'poId',
  as: 'products'
});

PurchaseOrder.belongsTo(NewUser, {
  foreignKey: 'createdBy',
  as: 'requester'
});

// --- PurchaseRequest Associations ---
PurchaseRequest.belongsTo(NewUser, {
  foreignKey: 'requestedBy',
  as: 'requester'
});

NewUser.hasMany(PurchaseRequest, {
  foreignKey: 'requestedBy',
  as: 'purchaseRequests'
});

PurchaseRequest.hasMany(PurchaseRequestItem, {
  foreignKey: 'prId',
  as: 'items'
});

PurchaseRequestItem.belongsTo(PurchaseRequest, {
  foreignKey: 'prId',
  as: 'purchaseRequest'
});

PurchaseRequest.hasMany(PurchaseRequestApproval, {
  foreignKey: 'prId',
  as: 'approvals'
});

PurchaseRequestApproval.belongsTo(PurchaseRequest, {
  foreignKey: 'prId',
  as: 'purchaseRequest'
});

PurchaseRequestApproval.belongsTo(NewUser, {
  foreignKey: 'approverId',
  as: 'approver'
});

NewUser.hasMany(PurchaseRequestApproval, {
  foreignKey: 'approverId',
  as: 'purchaseRequestApprovals'
});

PurchaseRequest.hasOne(RFQRequest, {
  foreignKey: 'prId',
  as: 'rfq'
});

RFQRequest.belongsTo(PurchaseRequest, {
  foreignKey: 'prId',
  as: 'purchaseRequest'
});

PurchaseRequest.belongsToMany(Supplier, {
  through: PurchaseRequestSupplier,
  foreignKey: 'prId',
  otherKey: 'supplierId',
  as: 'invitedSuppliers'
});

Supplier.belongsToMany(PurchaseRequest, {
  through: PurchaseRequestSupplier,
  foreignKey: 'supplierId',
  otherKey: 'prId',
  as: 'invitedPRs'
});

PurchaseRequest.hasMany(PurchaseRequestVoiceNote, {
  foreignKey: 'prId',
  as: 'voiceNotes'
});

PurchaseRequestVoiceNote.belongsTo(PurchaseRequest, {
  foreignKey: 'prId',
  as: 'purchaseRequest'
});

PurchaseRequestVoiceNote.belongsTo(NewUser, {
  foreignKey: 'recordedBy',
  as: 'author'
});

NewUser.hasMany(PurchaseRequestVoiceNote, {
  foreignKey: 'recordedBy',
  as: 'purchaseRequestVoiceNotes'
});

// --- Item / Product Associations ---
PurchaseOrderItem.belongsTo(PurchaseOrder, {
  foreignKey: 'poId',
  as: 'purchaseOrder'
});

PurchaseOrderApproval.belongsTo(PurchaseOrder, {
  foreignKey: 'poId',
  as: 'purchaseOrder'
});

PurchaseOrderApproval.belongsTo(NewUser, {
  foreignKey: 'approverId',
  as: 'approver'
});

PurchaseOrderApproval.belongsTo(NewUser, {
  foreignKey: 'rejectedBy',
  as: 'rejecter'
});

NewUser.hasMany(PurchaseOrderApproval, {
  foreignKey: 'approverId',
  as: 'purchaseOrderApprovals'
});

NewUser.hasMany(PurchaseOrderApproval, {
  foreignKey: 'rejectedBy',
  as: 'purchaseOrderRejections'
});

Products.belongsTo(PurchaseRequest, {
  foreignKey: 'pr_id',
  as: 'purchaseRequest',
});

Products.belongsTo(PurchaseOrder, {
  foreignKey: 'po_id',
  as: 'purchaseOrder',
});

Products.belongsTo(NewUser, {
  foreignKey: 'delivered_by',
  as: 'deliveredBy',
});

Products.belongsTo(PurchaseOrderItem, {
  foreignKey: 'po_item_id',
  as: 'poItem'
});

Products.belongsTo(NewUser, {
  foreignKey: 'rejected_by',
  as: 'rejectedBy',
});

// --- Asset / HOAsset Associations ---
Asset.belongsTo(NewUser, {
  foreignKey: 'createdBy',
  as: 'creator'
});

NewUser.hasMany(Asset, {
  foreignKey: 'createdBy',
  as: 'assets'
});

Asset.belongsTo(NewUser, {
  foreignKey: 'assigned_to',
  as: 'assignedUser'
});

Asset.belongsTo(Category, {
  foreignKey: 'category_id',
  as: 'category'
});

HOAssets.belongsTo(Department, {
  foreignKey: 'department',
  as: 'departmentInfo'
});

Asset.belongsTo(Department, {
  foreignKey: 'department',
  as: 'departmentInfo'
});

HOAssets.belongsTo(NewUser, {
  foreignKey: 'createdBy',
  as: 'creator'
});

HOAssets.belongsTo(NewUser, {
  foreignKey: 'assigned_to',
  as: 'assignedUser'
});

HOAssets.belongsTo(Category, {
  foreignKey: 'categoryId',
  as: 'category'
});

// ✅ One asset -> many history entries
HOAssets.hasMany(HOAssetAssignmentHistory, {
  foreignKey: 'asset_id',
  as: 'assignmentHistory'
});
HOAssetAssignmentHistory.belongsTo(HOAssets, {
  foreignKey: 'asset_id',
  as: 'hoAsset'
});

HOAssetAssignmentHistory.belongsTo(NewUser, {
  foreignKey: 'old_assigned_to',
  as: 'oldUser'
});
HOAssetAssignmentHistory.belongsTo(NewUser, {
  foreignKey: 'new_assigned_to',
  as: 'newUser'
});
HOAssetAssignmentHistory.belongsTo(NewUser, {
  foreignKey: 'changed_by',
  as: 'changedByUser'
});

NewUser.hasMany(HOAssets, {
  foreignKey: 'createdBy',
  as: 'hoAssets'
});

Category.hasMany(HOAssets, {
  foreignKey: 'categoryId',
  as: 'hoAssets'
});

Department.hasMany(HOAssets, {
  foreignKey: 'department',
  as: 'assets'
});

Asset.hasMany(AssetAssignmentHistory, { foreignKey: 'asset_id', as: 'AssetsassignmentHistory' });
AssetAssignmentHistory.belongsTo(Asset, { foreignKey: 'asset_id', as: 'STasset' });

Asset.hasMany(AssetLocationTransferHistory, { foreignKey: 'asset_id', as: 'locationTransferHistory' });
AssetLocationTransferHistory.belongsTo(Asset, { foreignKey: 'asset_id', as: 'LTasset' });
AssetLocationTransferHistory.belongsTo(NewUser, { foreignKey: 'changed_by', as: 'LTchangedByUser' });


AssetAssignmentHistory.belongsTo(NewUser, { foreignKey: 'old_assigned_to', as: 'SToldUser' });
AssetAssignmentHistory.belongsTo(NewUser, { foreignKey: 'new_assigned_to', as: 'STnewUser' });
AssetAssignmentHistory.belongsTo(NewUser, { foreignKey: 'changed_by', as: 'STchangedByUser' });

RenewalPlan.belongsTo(Asset, {
  foreignKey: 'asset_id',
  as: 'asset'
});

RenewalPlan.belongsTo(HOAssets, {
  foreignKey: 'ho_asset_id',
  as: 'hoAsset'
});

Asset.hasMany(RenewalPlan, {
  foreignKey: 'asset_id',
  as: 'renewalPlans'
});

Asset.hasMany(AssetRepairHistory, { foreignKey: 'asset_id', as: 'repairHistory' });
AssetRepairHistory.belongsTo(Asset, { foreignKey: 'asset_id', as: 'asset' });
AssetRepairHistory.belongsTo(NewUser, { foreignKey: 'created_by', as: 'createdByUser' });
AssetRepairHistory.belongsTo(NewUser, { foreignKey: 'rejected_by', as: 'rejectedByUser' });

HOAssets.hasMany(HOAssetRepairHistory, { foreignKey: 'asset_id', as: 'repairHistory' });
HOAssetRepairHistory.belongsTo(HOAssets, { foreignKey: 'asset_id', as: 'hoAsset' });
HOAssetRepairHistory.belongsTo(NewUser, { foreignKey: 'created_by', as: 'createdByUser' });
HOAssetRepairHistory.belongsTo(NewUser, { foreignKey: 'rejected_by', as: 'rejectedByUser' });

HOAssets.hasMany(RenewalPlan, {
  foreignKey: 'ho_asset_id',
  as: 'renewalPlans'
});

// --- Chat Associations ---
ChatRoom.hasMany(ChatMessage, {
  foreignKey: 'roomId',
  as: 'messages'
});

ChatMessage.belongsTo(ChatRoom, {
  foreignKey: 'roomId'
});

ChatMessage.belongsTo(NewUser, {
  foreignKey: 'senderId',
  as: 'sender'
});

NewUser.hasMany(ChatMessage, {
  foreignKey: 'senderId'
});

// --- Chat Read Status Associations ---
ChatReadStatus.belongsTo(NewUser, {
  foreignKey: 'userId',
  as: 'user'
});

NewUser.hasMany(ChatReadStatus, {
  foreignKey: 'userId',
  as: 'chatReadStatuses'
});

ChatReadStatus.belongsTo(ChatRoom, {
  foreignKey: 'roomId',
  as: 'room'
});

ChatRoom.hasMany(ChatReadStatus, {
  foreignKey: 'roomId',
  as: 'readStatuses'
});

// --- Notification Associations ---
Notification.belongsTo(NewUser, { as: 'recipient', foreignKey: 'recipientId' });
Notification.belongsTo(NewUser, { as: 'actor', foreignKey: 'actorId' });
NewUser.hasMany(Notification, { foreignKey: 'recipientId', as: 'notifications' });

SupplierNotification.belongsTo(Supplier, { as: 'recipient', foreignKey: 'recipientId' });
SupplierNotification.belongsTo(Supplier, { as: 'actor', foreignKey: 'actorId' });
Supplier.hasMany(SupplierNotification, { foreignKey: 'recipientId', as: 'notifications' });

// --- Refill Subscription Associations ---
RefillSubscription.belongsTo(NewUser, { as: 'user', foreignKey: 'userId' });
NewUser.hasMany(RefillSubscription, { as: 'refillSubscriptions', foreignKey: 'userId' });

RefillSubscription.belongsTo(SupplierCatalog, { as: 'product', foreignKey: 'productId' });
SupplierCatalog.hasMany(RefillSubscription, { as: 'refillSubscriptions', foreignKey: 'productId' });

// --- Supplier / Quote Associations ---
SupplierDepartment.hasMany(Supplier, {
  foreignKey: 'department',
  as: 'suppliers',
});

Supplier.belongsTo(SupplierDepartment, {
  foreignKey: 'department',
  as: 'supplierDepartment',
});

SupplierPRQuotes.belongsTo(PurchaseRequest, {
  foreignKey: 'prId',
  as: 'purchaseRequest'
});

SupplierPRQuotes.belongsTo(PurchaseRequestItem, {
  foreignKey: 'prItemId',
  as: 'item'
});

PurchaseRequest.hasMany(SupplierPRQuotes, {
  foreignKey: 'prId',
  as: 'supplierQuotes'
});

QuoteNegotiationHistory.belongsTo(SupplierPRQuotes, {
  foreignKey: 'quoteId',
  as: 'quote'
});

SupplierPRQuotes.hasMany(QuoteNegotiationHistory, {
  foreignKey: 'quoteId',
  as: 'negotiationHistory'
});

SupplierPRQuotes.belongsTo(Supplier, {
  foreignKey: 'supplierId',
  as: 'supplier'
});

Supplier.hasMany(SupplierPRQuotes, {
  foreignKey: 'supplierId',
  as: 'quotes'
});

QuoteNegotiationHistory.belongsTo(NewUser, {
  foreignKey: 'updatedBy',
  as: 'user'
});

Supplier.hasMany(SupplierCatalog, {
  foreignKey: 'supplierId',
  as: 'catalogProducts',
  onDelete: 'CASCADE'
});

SupplierCatalog.belongsTo(Supplier, {
  foreignKey: 'supplierId',
  as: 'supplier'
});

// --- Payment / Invoice Associations ---
Invoice.belongsTo(NewUser, { foreignKey: 'approvedBy', as: 'uploader' });
NewUser.hasMany(Invoice, { foreignKey: 'approvedBy', as: 'uploadedInvoices' });
Invoice.hasMany(Payment, { foreignKey: 'invoice_id', as: 'payments' });
Payment.belongsTo(Invoice, { foreignKey: 'invoice_id', as: 'Invoice' });
Invoice.belongsTo(PurchaseOrder, { foreignKey: 'poId', as: 'purchaseOrder' });
PurchaseOrder.hasMany(Invoice, { foreignKey: 'poId', as: 'invoices' });
Invoice.belongsTo(Supplier, { foreignKey: 'supplier_id', as: 'supplier' });
Supplier.hasMany(Invoice, { foreignKey: 'supplier_id', as: 'invoices' });
Invoice.hasMany(InvoiceApproval, { foreignKey: 'invoice_id', as: 'approvals' });
InvoiceApproval.belongsTo(NewUser, { foreignKey: 'approver_id', as: 'approver' });

Payment.belongsTo(NewUser, {
  foreignKey: 'paidBy',
  as: 'paidByUser'
});

Payment.belongsTo(Supplier, {
  foreignKey: 'supplierId',
  as: 'supplier'
});

// --- Cart Associations ---
CartItem.belongsTo(NewUser, {
  foreignKey: 'userId',
  as: 'user'
});

NewUser.hasMany(CartItem, {
  foreignKey: 'userId',
  as: 'cartItems'
});

CartItem.belongsTo(SupplierCatalog, {
  foreignKey: 'productId',
  as: 'product'
});

SupplierCatalog.hasMany(CartItem, {
  foreignKey: 'productId',
  as: 'cartEntries'
});

// --- Inventory Associations ---
Item.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' });
Item.belongsTo(Unit, { foreignKey: 'unitId', as: 'unit' });
Category.hasMany(Item, { foreignKey: 'categoryId', as: 'items' });
Unit.hasMany(Item, { foreignKey: 'unitId', as: 'items' });

Item.hasMany(StockMovement, { foreignKey: 'itemId', as: 'movements' });
StockMovement.belongsTo(Item, { foreignKey: 'itemId', as: 'item' });
StockMovement.belongsTo(NewUser, { foreignKey: 'performedBy', as: 'performer' });

// --- Petty Cash Associations ---
PettyCash.belongsTo(NewUser, { foreignKey: 'created_by', as: 'creator' });
PettyCash.belongsTo(NewUser, { foreignKey: 'approved_by', as: 'approver' });
NewUser.hasMany(PettyCash, { foreignKey: 'created_by', as: 'pettyCashEntries' });

// --- Location Associations ---
Location.belongsTo(NewUser, { foreignKey: 'createdBy', as: 'creator' });
NewUser.hasMany(Location, { foreignKey: 'createdBy', as: 'locations' });

// --- Asset Warranty History Associations ---
Asset.hasMany(AssetWarrantyHistory, { foreignKey: 'asset_id', as: 'warrantyHistory' });
AssetWarrantyHistory.belongsTo(Asset, { foreignKey: 'asset_id' });

// --- Extracted Expense Associations ---
ExtractedExpense.belongsTo(NewUser, { foreignKey: 'createdBy', as: 'creator' });
NewUser.hasMany(ExtractedExpense, { foreignKey: 'createdBy', as: 'extractedExpenses' });
ExtractedExpense.belongsTo(NewUser, { foreignKey: 'approvedBy', as: 'approver' });
ExtractedExpense.belongsTo(NewUser, { foreignKey: 'deletedBy', as: 'deleter' });
ExtractedExpense.belongsTo(NewUser, { foreignKey: 'returnedBy', as: 'returner' });

// --- Expense Associations ---
Expense.belongsTo(NewUser, { foreignKey: 'userId', as: 'user' });
Expense.belongsTo(NewUser, { foreignKey: 'approvedBy', as: 'approver' });
Expense.belongsTo(NewUser, { foreignKey: 'returnedBy', as: 'returnedUser' });
NewUser.hasMany(Expense, { foreignKey: 'userId', as: 'expenses' });

// --- Travel Request Associations ---
TravelRequest.belongsTo(NewUser, { foreignKey: 'userId', as: 'requester' });
TravelRequest.belongsTo(NewUser, { foreignKey: 'rejected_by', as: 'rejecter' });
TravelRequest.belongsTo(NewUser, { foreignKey: 'returned_by', as: 'returner' });
NewUser.hasMany(TravelRequest, { foreignKey: 'userId', as: 'travelRequests' });

// --- Advance Request Associations ---
AdvanceRequest.belongsTo(NewUser, { foreignKey: 'userId', as: 'requester' });
NewUser.hasMany(AdvanceRequest, { foreignKey: 'userId', as: 'advanceRequests' });
AdvanceRequest.belongsTo(NewUser, { as: 'deleter', foreignKey: 'deletedBy' });

// --- Accommodation Request Associations ---
AccommodationRequest.belongsTo(NewUser, { foreignKey: 'userId', as: 'requester' });
AccommodationRequest.belongsTo(NewUser, { foreignKey: 'rejected_by', as: 'rejecter' });
AccommodationRequest.belongsTo(NewUser, { foreignKey: 'returned_by', as: 'returner' });
NewUser.hasMany(AccommodationRequest, { foreignKey: 'userId', as: 'accommodationRequests' });

RailwayLetter.belongsTo(NewUser, { foreignKey: 'createdBy', as: 'creator' });
NewUser.hasMany(RailwayLetter, { foreignKey: 'createdBy', as: 'railwayLetters' });

RailwayLetter.belongsTo(NewUser, { foreignKey: 'updatedBy', as: 'updater' });
NewUser.hasMany(RailwayLetter, { foreignKey: 'updatedBy', as: 'updatedRailwayLetters' });

RailwayLetter.belongsTo(NewUser, { foreignKey: 'deletedBy', as: 'deleter' });
NewUser.hasMany(RailwayLetter, { foreignKey: 'deletedBy', as: 'deletedRailwayLetters' });

AssetsType.belongsTo(NewUser, { foreignKey: 'createdBy', as: 'creator' });
NewUser.hasMany(AssetsType, { foreignKey: 'createdBy', as: 'assetsTypes' });

Category.hasMany(AssetsType, {
  foreignKey: 'categoryId',
  as: 'assetsTypes'
});

AssetsType.belongsTo(Category, {
  foreignKey: 'categoryId',
  as: 'category'
});

// --- Expense Permission Request Associations ---
ExpensePermissionRequest.belongsTo(NewUser, { foreignKey: 'userId', as: 'requester' });
ExpensePermissionRequest.belongsTo(NewUser, { foreignKey: 'approvedBy', as: 'approver' });
NewUser.hasMany(ExpensePermissionRequest, { foreignKey: 'userId', as: 'expensePermissionRequests' });

const FcmToken = require('./FcmToken');

module.exports = {
  PurchaseOrder,
  PurchaseOrderExtra,
  PurchaseRequest,
  OrdersBy,
  Supplier,
  SupplierCategories,
  SupplierDepartment,
  Invoice,
  InvoiceApproval,
  HOAssets,
  NewUser,
  Department,
  ChatRoom,
  ChatMessage,
  ChatReadStatus,
  Products,
  Payment,
  PurchaseOrderItem,
  PODesign,
  Asset,
  RenewalPlan,
  ServerPlan,
  PurchaseRequestItem,
  PurchaseRequestApproval,
  PurchaseOrderApproval,
  SupplierPRQuotes,
  QuoteNegotiationHistory,
  PurchaseRequestSupplier,
  SupplierCatalog,
  ExtractedExpense,
  Expense,
  CartItem,
  RFQRequest,
  PurchaseRequestVoiceNote,
  AssetsType,
  Item,
  Unit,
  StockMovement,
  SupplierNotification,
  PettyCash,
  Notification,
  Location,
  AssetWarrantyHistory,
  TravelRequest,
  AdvanceRequest,
  AssetAssignmentHistory,
  AccommodationRequest,
  RailwayLetter,
  ApprovalFlowSetting,
  MakeMyTripAccountDetail,
  RefillSubscription,
  AssetRepairHistory,
  AssetLocationTransferHistory,
  ExpensePermissionRequest,
  FcmToken
};

