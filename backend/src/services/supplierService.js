const { Op, fn, col, where } = require('sequelize');
const Supplier = require('../models/Supplier');
const SupplierNotification = require('../models/SupplierNotification');
const { PurchaseOrder, PurchaseOrderItem } = require('../models/Procurement');
const SupplierCategories = require('../models/SupplierCategories');
const SupplierDepartment = require('../models/SupplierDepartment');
const { sendEmail } = require('./emailService');
const { sendPushNotification } = require('./fcmService');

const mapSupplier = (supplier, categoriesMap = {}) => {
  if (!supplier) {
    return null;
  }

  const plain = typeof supplier.get === 'function' ? supplier.get({ plain: true }) : supplier;

  // category getter returns an array; coerce scalar legacy values too
  const rawCat = plain.category;
  const categoryIds = Array.isArray(rawCat)
    ? rawCat
    : (rawCat != null && rawCat !== '' ? [rawCat] : []);
  const categoryNames = categoryIds
    .map(id => categoriesMap[id])
    .filter(Boolean)
    .join(', ');

  return {
    ...plain,
    sNo: plain.id,
    contactNumber: plain.phone,
    location: plain.location,
    category: categoryNames,
    categoryIds,
    department: plain.supplierDepartment?.dept_name || plain.department
  };
};

const sanitizePayload = payload => {
  const {
    name,
    category,
    department,
    contactNumber,
    phone,
    location,
    contactPerson,
    email,
    address,
    city,
    state,
    pincode,
    country,
    gstNumber,
    panNumber,
    paymentTerms,
    creditLimit,
    rating
  } = payload;

  const normalizedPhone = contactNumber || phone;

  const data = {
    name,
    category,
    department,
    phone: normalizedPhone,
    location,
    contactPerson,
    email,
    address,
    city,
    state,
    pincode,
    country,
    gstNumber,
    panNumber,
    paymentTerms,
    creditLimit,
    rating,
    ownerName: payload.ownerName,
    isActive: payload.isActive,
    isPoSupplier: payload.isPoSupplier
  };

  return Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined && value !== null)
  );
};

const listSuppliers = async query => {
  const {
    page = 1,
    limit = 20,
    search,
    city,
    state,
    active,
    sortBy = 'name',
    sortOrder = 'ASC',
    itemId,
    categoryId
  } = query;

  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 1000);
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const offset = (parsedPage - 1) * parsedLimit;

  const where = {};

  if (typeof active !== 'undefined') {
    where.isActive = active === 'true' || active === true;
  } else {
    where.isActive = true;
  }

  if (query.isPoSupplier == 'all') {
    where.isPoSupplier = (query.isPoSupplier === 'true' || query.isPoSupplier === true);
  }

  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { category: { [Op.like]: `%${search}%` } },
      { department: { [Op.like]: `%${search}%` } }
    ];
  }

  if (city) {
    where.city = { [Op.like]: `%${city}%` };
  }

  if (state) {
    where.state = { [Op.like]: `%${state}%` };
  }

  if (itemId) {
    const purchaseOrderItems = await PurchaseOrderItem.findAll({
      where: { id: itemId },
      attributes: ['poId']
    });

    const poIds = purchaseOrderItems.map(item => item.poId);

    const purchaseOrders = await PurchaseOrder.findAll({
      where: { id: { [Op.in]: poIds } },
      attributes: ['orderToId']
    });

    const supplierIds = purchaseOrders.map(po => po.orderToId);

    where.id = { [Op.in]: supplierIds };
  }

  if (categoryId) {
    // category column stores a stringified JSON array like '[6,1,2]' (numeric IDs)
    // We use Op.or with multiple LIKE patterns to account for all positions in the array string
    where[Op.or] = [
      { category: { [Op.like]: `[${categoryId},%` } },
      { category: { [Op.like]: `%,${categoryId},%` } },
      { category: { [Op.like]: `%,${categoryId}]` } },
      { category: { [Op.like]: `[${categoryId}]` } }
    ];
  }

  const [allCategories, { count, rows }] = await Promise.all([
    SupplierCategories.findAll({ attributes: ['id', 'name'] }),
    Supplier.findAndCountAll({
      where,
      limit: parsedLimit,
      offset,
      order: [[sortBy, sortOrder]],
      include: [
        { model: SupplierDepartment, as: 'supplierDepartment', attributes: ['dept_name'] }
      ]
    })
  ]);

  const categoriesMap = Object.fromEntries(allCategories.map(c => [c.id, c.name]));

  return {
    suppliers: rows.map(s => mapSupplier(s, categoriesMap)),
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(count / parsedLimit) || 0,
      totalSuppliers: count,
      hasNext: parsedPage * parsedLimit < count,
      hasPrev: parsedPage > 1
    }
  };
};

const getSupplierById = async id => {
  const [allCategories, supplier] = await Promise.all([
    SupplierCategories.findAll({ attributes: ['id', 'name'] }),
    Supplier.findOne({
      where: {
        id,
      },
      include: [
        { model: SupplierDepartment, as: 'supplierDepartment', attributes: ['dept_name'] }
      ]
    })
  ]);

  const categoriesMap = Object.fromEntries(allCategories.map(c => [c.id, c.name]));

  return mapSupplier(supplier, categoriesMap);
};

const ensureUniqueGST = async (gstNumber, currentSupplierId = null) => {
  if (!gstNumber) {
    return;
  }

  const existingSupplier = await Supplier.findByGST(gstNumber);
  if (existingSupplier && existingSupplier.id !== currentSupplierId) {
    const error = new Error('Supplier with this GST number already exists');
    error.statusCode = 409;
    throw error;
  }
};

const createSupplier = async payload => {
  const data = sanitizePayload(payload);

  if (!data.phone && !data.isPoSupplier) {
    const error = new Error('Contact number is required');
    error.statusCode = 400;
    throw error;
  }

  await ensureUniqueGST(data.gstNumber);

  const supplier = await Supplier.create({
    ...data,
    country: data.country || 'India',
    paymentTerms: data.paymentTerms || '30 days',
    creditLimit: data.creditLimit || 0
  });

  const cats = await SupplierCategories.findAll({ attributes: ['id', 'name'] });
  const categoriesMap = Object.fromEntries(cats.map(c => [c.id, c.name]));
  const result = mapSupplier(supplier, categoriesMap);

  // Notify CEOs about the new supplier created via admin panel
  try {
    const NewUser = require('../models/NewUser');
    const ceos = await NewUser.findAll({ where: { role: 'CEO', isActive: true }, attributes: ['id'] });
    const ceoIds = ceos.map(c => c.id).filter(Boolean);
    if (ceoIds.length > 0) {
      sendPushNotification({
        userIds: ceoIds,
        title: '🏪 New Supplier Added',
        body: `A new supplier "${supplier.name}" has been added to the system.`,
        data: { type: 'SUPPLIER_CREATED', supplierId: String(supplier.id) }
      }).catch(err => console.error('[FCM] CEO supplier created notification failed:', err.message));
    }
  } catch (notifErr) {
    console.error('[Notification] Failed to notify CEO of supplier creation:', notifErr.message);
  }

  return result;
};

const updateSupplier = async (id, payload) => {
  const supplier = await Supplier.findByPk(id);

  if (!supplier) {
    return null;
  }

  const data = sanitizePayload(payload);

  if (data.gstNumber && data.gstNumber !== supplier.gstNumber) {
    await ensureUniqueGST(data.gstNumber, supplier.id);
  }

  await supplier.update(data);

  const cats2 = await SupplierCategories.findAll({ attributes: ['id', 'name'] });
  const catMap2 = Object.fromEntries(cats2.map(c => [c.id, c.name]));
  return mapSupplier(supplier, catMap2);
};

const deleteSupplier = async id => {
  const supplier = await Supplier.findByPk(id);

  if (!supplier) {
    return false;
  }

  await supplier.update({ isActive: false });
  return true;
};

const searchSuppliers = async searchTerm => {
  const suppliers = await Supplier.searchByName(searchTerm);
  return suppliers.map(s => mapSupplier(s));
};

const approveSupplier = async id => {
  const supplier = await Supplier.findByPk(id);

  if (!supplier) {
    const error = new Error('Supplier not found');
    error.statusCode = 404;
    throw error;
  }

  if (supplier.isActive) {
    const cats = await SupplierCategories.findAll({ attributes: ['id', 'name'] });
    const cMap = Object.fromEntries(cats.map(c => [c.id, c.name]));
    return mapSupplier(supplier, cMap); // Already active
  }

  await supplier.update({
    isActive: true,
    approvedAt: new Date(),
    pendingReason: null,
    rejectedAt: null
  });

  // Send approval email
  if (supplier.email) {
    await sendEmail({
      to: supplier.email,
      subject: 'Account Approved - Inventory Management System',
      html: `
        <h1>Congratulations!</h1>
        <p>Dear ${supplier.name},</p>
        <p>Your profile has been approved successfully. You can now log in to the system using your registered credentials.</p>
        <p>Regards,<br>Ninjacorp Team</p>
      `
    });
  }

  // Send push notification to the supplier
  sendPushNotification({
    supplierIds: [supplier.id],
    title: '✅ Supplier Account Approved!',
    body: `Congratulations! Your supplier account "${supplier.name}" has been approved. You can now log in.`,
    data: { type: 'SUPPLIER_APPROVED', supplierId: String(supplier.id) }
  }).catch(err => console.error('[FCM] Supplier approval push failed:', err.message));

  const approvalCats = await SupplierCategories.findAll({ attributes: ['id', 'name'] });
  const approvalCatMap = Object.fromEntries(approvalCats.map(c => [c.id, c.name]));
  return mapSupplier(supplier, approvalCatMap);
};

const setSupplierPendingReason = async (id, pendingReason, actor = null) => {
  const supplier = await Supplier.findByPk(id);

  if (!supplier) {
    const error = new Error('Supplier not found');
    error.statusCode = 404;
    throw error;
  }

  await supplier.update({
    pendingReason,
    isActive: false,
    approvedAt: null,
    rejectedAt: null
  });

  if (supplier.email) {
    await sendEmail({
      to: supplier.email,
      subject: 'Supplier Account Pending Approval',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 16px; background: #f9fafb;">
          <div style="background: linear-gradient(135deg, #5B21B6, #2563EB); padding: 20px; border-radius: 12px; color: #fff;">
            <h2 style="margin: 0; font-size: 20px;">Ninja media Creation</h2>
            <p style="margin: 8px 0 0; font-size: 14px;">Your supplier account is pending approval.</p>
          </div>
          <div style="background: #ffffff; padding: 20px; border-radius: 12px; margin-top: 16px;">
            <p style="margin: 0 0 12px; color: #111827; font-size: 15px;">Hello <strong>${supplier.name}</strong>,</p>
            <p style="margin: 0 0 12px; color: #374151; font-size: 14px; line-height: 1.6;">Your supplier account is currently pending approval. Review the reason below and update your profile if needed.</p>
            <p style="margin: 0; color: #111827; font-size: 14px; font-weight: 700;">Pending reason:</p>
            <p style="margin: 8px 0 0; color: #374151; font-size: 14px; line-height: 1.6;">${pendingReason}</p>
            <p style="margin: 20px 0 0; color: #6B7280; font-size: 13px;">If you have questions, please contact the procurement team.</p>
          </div>
        </div>
      `
    });
  }

  try {
    await SupplierNotification.create({
      recipientId: supplier.id,
      actorId: actor?.id || null,
      type: 'SUPPLIER_PENDING_REASON',
      title: 'Pending approval reason',
      message: `Your supplier account is pending approval: ${pendingReason}`,
      entityType: 'supplier',
      entityId: supplier.id,
      metadata: { pendingReason }
    });
  } catch (notificationErr) {
    console.warn('Failed to create supplier pending reason notification', notificationErr);
  }

  const approvalCats = await SupplierCategories.findAll({ attributes: ['id', 'name'] });
  const approvalCatMap = Object.fromEntries(approvalCats.map(c => [c.id, c.name]));
  return mapSupplier(supplier, approvalCatMap);
};

const rejectSupplier = async id => {
  const supplier = await Supplier.findByPk(id);

  if (!supplier) {
    const error = new Error('Supplier not found');
    error.statusCode = 404;
    throw error;
  }

  // For now, we just keep them inactive or delete? 
  // User didn't specify rejection flow details, but let's provide a way to 'delete' them
  await supplier.destroy();
  return true;
};

const getSupplierStats = async () => {
  const totalSuppliers = await Supplier.count({ where: { isActive: true } });

  const topRatedSuppliers = await Supplier.findAll({
    where: {
      isActive: true,
      rating: { [Op.gte]: 4.0 }
    },
    limit: 5,
    order: [['rating', 'DESC']]
  });

  const suppliersByState = await Supplier.findAll({
    attributes: ['state', [fn('COUNT', col('id')), 'count']],
    where: { isActive: true },
    group: ['state'],
    order: [[fn('COUNT', col('id')), 'DESC']],
    limit: 10
  });

  return {
    totalSuppliers,
    topRatedSuppliers: topRatedSuppliers.map(mapSupplier),
    suppliersByState: suppliersByState.map(entry => entry.get({ plain: true }))
  };
};

const getAllpoItem = async () => {
  return await PurchaseOrderItem.findAll({
    attributes: [
      'id',
      'itemDescription',
      'itemId',
      'poId'
    ],
    where: {
      poId: {
        [Op.ne]: null
      }
    },
    include: [
      {
        model: PurchaseOrder,
        as: 'purchaseOrder',
        attributes: ['poNumber']
      }
    ],
    group: [
      'PurchaseOrderItem.id',
      'PurchaseOrderItem.item_description',
      'PurchaseOrderItem.item_id',
      'PurchaseOrderItem.po_id',
      'purchaseOrder.po_number'
    ],
    order: [['item_description', 'ASC']]
  });
};

const getSupDepartment = async () => {
  return await SupplierDepartment.findAll({
    attributes: [
      'id',
      'dept_name',
      'code',
      'description'
    ],
    order: [['dept_name', 'ASC']]
  });
};

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  searchSuppliers,
  getSupplierStats,
  approveSupplier,
  rejectSupplier,
  getAllpoItem,
  getSupDepartment,
  setSupplierPendingReason
};
