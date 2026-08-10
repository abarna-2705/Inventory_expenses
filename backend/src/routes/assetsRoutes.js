const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { asyncHandler } = require('../middleware/errorHandler');
const Asset = require('../models/Assets'); // ✅ correct
const User = require('../models/User');   // ✅ correct
const { auth, requireMinRole } = require('../middleware/auth');
const { commonValidations, checkValidationResult } = require('../middleware/validation');
const ASSET_TYPES = ['Laptop', 'Desktop', 'Tablet', 'Mobile']; // example types
const ASSET_STATUS = ['Available', 'Assigned', 'In Repair', 'Damaged', 'Retired'];
const upload = require('../middleware/upload');
const Department = require('../models/Department');
const AssetsUsers = require('../models/AssetsUsers');
const { sequelize } = require('../config/database');
const AssetWarrantyHistory = require('../models/AssetWarrantyHistory');
const NewUser = require('../models/NewUser');
const { Category } = require('../models/Inventory');
const fs = require('fs');
const path = require('path');
const AssetAssignmentHistory = require('../models/AssetAssignmentHistory');
const AssetLocationTransferHistory = require('../models/AssetLocationTransferHistory');
const { AssetRepairHistory } = require('../models');
const { notifyUsers } = require('../services/notificationService');

const getRepairNotificationRecipients = async (requester, asset) => {
  const recipients = [];
  const seenIds = new Set();

  const addRecipient = (user) => {
    if (!user || !user.id || seenIds.has(user.id) || user.id === requester.id || !user.isActive) return;
    seenIds.add(user.id);
    recipients.push(user);
  };

  if (requester.role === 'STAFF' && requester.managerId) {
    const manager = await NewUser.findByPk(requester.managerId);
    addRecipient(manager);
  }

  if (asset?.assigned_to) {
    const assignedUser = await NewUser.findByPk(asset.assigned_to);
    addRecipient(assignedUser);

    if (assignedUser?.managerId) {
      const assignedManager = await NewUser.findByPk(assignedUser.managerId);
      addRecipient(assignedManager);
    }
  }

  if (!recipients.length) {
    const managers = await NewUser.findAll({ where: { role: 'MANAGER', isActive: true } });
    managers.forEach(addRecipient);
  }

  return recipients;
};

const getAssignedByUsers = async (asset) => {
  if (!asset?.assigned_by) return [];
  const parts = asset.assigned_by.trim().split(' ');
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ') || '';
  const { Op } = require('sequelize');
  return await NewUser.findAll({
    where: {
      isActive: true,
      [Op.or]: [
        { firstName: { [Op.like]: `%${firstName}%` } },
        { lastName: { [Op.like]: `%${lastName}%` } }
      ]
    },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'role']
  });
};

router.post(
  '/',
  auth,
  requireMinRole('manager'),
  [
    body('assets_type')
      .notEmpty()
      .withMessage('Asset Type is required')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Asset Type must be between 2 and 100 characters'),
    body('assets_code')
      .notEmpty()
      .withMessage('Asset Code is required')
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Asset Code must be between 2 and 50 characters'),
    body('category')
      .notEmpty()
      .withMessage('Category is required')
      .trim()
      .isLength({ min: 2, max: 200 }),
    body('brand').optional().trim(),
    body('remarks').optional().trim(),
    body('model').optional().trim(),
    body('state').notEmpty().withMessage('State is required'),
    body('division').notEmpty().withMessage('Division is required'),
    body('station_name').notEmpty().withMessage('Station Name is required'),
    body('station_code').notEmpty().withMessage('Station Code is required'),


    body('status')
      .notEmpty()
      .withMessage('Status is required')
      .isIn(ASSET_STATUS)
      .withMessage('Invalid status')
  ],
  upload.fields([
    { name: 'assets_document', maxCount: 1 },
    { name: 'billing_document', maxCount: 1 },
    { name: 'warranty_document', maxCount: 1 }
  ]),
  asyncHandler(async (req, res) => {
    const {
      assets_type,
      assets_code,
      category,
      brand,
      model,
      status,
      remarks,
      assigned_to,
      assigned_by,
      purchase_date,
      purchase_cost,
      purchased_by,
      vendor_supplier,
      warranty_details,
      warranty_start_date,
      warranty_end_date,
      daysDifference,
      state,
      division,
      station_name,
      station_code
    } = req.body;

    // Create asset - only include warranty dates if they are provided
    const assetData = {
      assets_type,
      assets_code,
      assets_document: req.files?.assets_document
        ? `uploads/assets/${req.files.assets_document[0].filename}`
        : null,
      category,
      brand,
      model,
      status,
      remarks,
      assigned_to,
      assigned_by,
      purchase_date,
      purchase_cost,
      purchased_by,
      vendor_supplier,
      warranty_details,
      state,
      division,
      station_name,
      station_code,
      createdBy: req.user.id,
      warranty_start_date: warranty_start_date || null,
      warranty_end_date: warranty_end_date || null,
      daysDifference,
      billing_document: req.files?.billing_document
        ? `uploads/assets/${req.files.billing_document[0].filename}`
        : null,
      warranty_document: req.files?.warranty_document
        ? `uploads/assets/${req.files.warranty_document[0].filename}`
        : null,

    };

    const asset = await Asset.create(assetData);

    // ✅ Sync with RenewalPlan for SIM/WIFI Router
    if (assets_type === 'SIM' || assets_type === 'WIFI Router') {
      try {
        const RenewalPlan = require('../models/RenewalPlan');
        await RenewalPlan.create({
          asset_id: asset.id,
          asset_source: 'Asset',
          device_type: assets_type,
          phone_no: assets_type === 'SIM' ? mobile_number : null,
          status: 'Active'
        });
      } catch (renewalErr) {
        console.error('Error creating linked renewal plan:', renewalErr);
      }
    }

    // Fetch with creator details
    const newAsset = await Asset.findByPk(asset.id, {
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Asset created successfully',
      data: { asset: newAsset }
    });
  })
);


router.post(
  '/bulk',
  auth,
  upload.fields([
    { name: 'assets_document', maxCount: 1 },
    { name: 'billing_document', maxCount: 1 },
    { name: 'warranty_document', maxCount: 1 }
  ]),
  asyncHandler(async (req, res) => {

    try {

      const masterData = JSON.parse(req.body.masterData || "{}");
      const assets = JSON.parse(req.body.assets || "[]");

      if (!masterData.state)
        return res.status(400).json({ success: false, message: "State is required" });

      if (!masterData.department)
        return res.status(400).json({ success: false, message: "Department is required" });

      if (!masterData.assigned_to)
        return res.status(400).json({ success: false, message: "Assigned user is required" });

      if (!Array.isArray(assets) || assets.length === 0)
        return res.status(400).json({ success: false, message: "At least one asset is required" });

      const assetsDocument = req.files?.assets_document?.[0]
        ? `uploads/assets/${req.files.assets_document[0].filename}`
        : null;

      const billingDocument = req.files?.billing_document?.[0]
        ? `uploads/assets/${req.files.billing_document[0].filename}`
        : null;

      const warrantyDocument = req.files?.warranty_document?.[0]
        ? `uploads/assets/${req.files.warranty_document[0].filename}`
        : null;


      await sequelize.transaction(async (transaction) => {

        const assetsToCreate = assets.map(assetItem => {

          const {
            id,
            daysDifference,
            category,
            ...cleanAsset
          } = assetItem;
          console.log(category);

          // Sanitize date fields: convert empty strings to null so MySQL doesn't get "Invalid date"
          const sanitizeDate = (val) => (val && String(val).trim() !== '' ? val : null);

          // If warranty is No, force date fields to null
          const hasWarranty = cleanAsset.warranty_details === 'Yes';

          return {
            ...masterData,
            ...cleanAsset,
            department: masterData.department || null,
            assigned_to: masterData.assigned_to || null,

            // Map category properly
            categoryId: category?.id || category || null,

            // Sanitize date fields to prevent "Invalid date" MySQL error
            purchase_date: sanitizeDate(cleanAsset.purchase_date),
            warranty_start_date: hasWarranty ? sanitizeDate(cleanAsset.warranty_start_date) : null,
            warranty_end_date: hasWarranty ? sanitizeDate(cleanAsset.warranty_end_date) : null,

            // Documents
            assets_document: assetsDocument,
            billing_document: billingDocument,
            warranty_document: warrantyDocument,

            createdBy: req.user.id,
          };
        });

        await Asset.bulkCreate(assetsToCreate, {
          validate: true,
          individualHooks: true,
          transaction
        });

      });

      return res.status(201).json({
        success: true,
        message: `${assets.length} assets created successfully`
      });

    } catch (error) {

      console.error("Bulk Insert Error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to create assets",
        error: error.message,
        details: error.errors || null,

      });
    }
  })
);

router.get('/next-asset-code', auth, asyncHandler(async (req, res) => {
  try {
    const assetCodes = await Asset.findAll({ attributes: ['assets_code'], raw: true });

    let maxSuffix = 0;
    assetCodes.forEach(item => {
      if (item.assets_code && item.assets_code.startsWith('NMC_AST_ST_')) {
        const match = item.assets_code.match(/(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxSuffix) maxSuffix = num;
        }
      }
    });

    const nextId = maxSuffix + 1;
    const nextCode = `NMC_AST_ST_${String(nextId).padStart(3, '0')}`;
    res.status(200).json({ nextCode });
  } catch (error) {
    console.error('Error generating next asset code:', error);
    res.status(500).json({ message: 'Error generating next asset code', error: error.message });
  }
}));


router.get('/Users', auth, asyncHandler(async (req, res) => {
  const users = await NewUser.findAll({
    where: { department: 'Technical Operation', isActive: true },
    attributes: { exclude: ['password'] }
  });

  res.status(200).json({ users });
}));

router.get('/category', auth, asyncHandler(async (req, res) => {
  const category = await Category.findAll();
  res.status(200).json({ category });
}));

router.get('/eligible-for-renewal', auth, asyncHandler(async (req, res) => {
  const { Op } = require('sequelize');
  const assets = await Asset.findAll({
    where: {
      assigned_to: req.user.id,
      mobile_number: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] }
    },
    include: [{
      model: Category,
      as: 'category',
      where: {
        name: {
          [Op.or]: [
            { [Op.like]: '%SIM%' },
            { [Op.like]: '%WIFI%' }
          ]
        }
      }
    }, {
      model: NewUser,
      as: 'assignedUser',
      attributes: ['id', 'firstName', 'lastName']
    }]
  });

  const formatted = assets.map(a => ({
    id: a.id,
    assets_type: a.assets_type,
    assets_code: a.assets_code,
    model: a.model,
    mobile_number: a.mobile_number,
    sim_name: a.sim_name,
    plan_type: a.plan_type,
    plan_amount: a.plan_amount,
    validity_days: a.validity_days,
    category_name: a.category?.name,
    source: 'Asset',
    assigned_to: a.assignedUser ? `${a.assignedUser.firstName} ${a.assignedUser.lastName}` : 'Unassigned'
  }));

  res.json({ success: true, data: formatted });
}));

router.get(
  '/stationUsers',
  auth,
  asyncHandler(async (req, res) => {
    try {
      const { Op } = require('sequelize');
      const users = await NewUser.findAll({
        where: {
          isActive: true,
          [Op.or]: [
            { department: { [Op.like]: '%Technical%' } },
            { role: { [Op.in]: ['CEO', 'ADMIN', 'MANAGER'] } }
          ]
        },
        attributes: { exclude: ['passwordHash'] },
        order: [['firstName', 'ASC'], ['lastName', 'ASC']]
      });

      res.status(200).json({ users });

    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({
        message: 'Error fetching users',
        error: error.message
      });
    }
  })
);

router.get(
  '/hoUsers',
  auth,
  asyncHandler(async (req, res) => {
    const { Op } = require('sequelize');
    try {
      const users = await NewUser.findAll({
        where: {
          department: {
            [Op.ne]: 'Technical Operation'
          },
          isActive: true
        },
        attributes: { exclude: ['passwordHash'] }
      });

      // Format for the frontend (which expects id, name)
      const formattedUsers = users.map(user => ({
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        department: user.department,
        location: user.location
      }));

      res.status(200).json({ users: formattedUsers });

    } catch (error) {
      console.error('Error fetching hoUsers:', error);
      res.status(500).json({
        message: 'Error fetching HO users',
        error: error.message
      });
    }
  })
);


router.get(
  '/assignedByUsers',
  auth,
  asyncHandler(async (req, res) => {
    const { Op } = require('sequelize');
    try {
      const users = await NewUser.findAll({
        where: {
          role: { [Op.in]: ['CEO', 'ADMIN', 'MANAGER'] },
          isActive: true
        },
        attributes: ['id', 'firstName', 'lastName', 'role', 'department'],
        order: [['role', 'ASC'], ['firstName', 'ASC']]
      });

      const formattedUsers = users.map(user => ({
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        role: user.role,
        department: user.department
      }));

      res.status(200).json({ users: formattedUsers });
    } catch (error) {
      console.error('Error fetching assignedByUsers:', error);
      res.status(500).json({ message: 'Error fetching users', error: error.message });
    }
  })
);

router.get(
  '/:id',
  auth,
  checkValidationResult,
  asyncHandler(async (req, res) => {

    const { id } = req.params;

    if (!id || isNaN(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid asset ID'
      });
    }

    const asset = await Asset.findOne({
      where: { id },
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: NewUser,
          as: 'assignedUser',
          attributes: ['id', 'firstName', 'lastName']
        },
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name']
        },
        {
          model: AssetAssignmentHistory,
          as: 'AssetsassignmentHistory',
          include: [
            { model: NewUser, as: 'SToldUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
            { model: NewUser, as: 'STnewUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
            { model: NewUser, as: 'STchangedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
          ],
          order: [['transferred_at', 'DESC']]
        },
        {
          model: AssetLocationTransferHistory,
          as: 'locationTransferHistory',
          include: [
            { model: NewUser, as: 'LTchangedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
          ],
          order: [['transferred_at', 'DESC']]
        },
        {
          model: AssetRepairHistory,
          as: 'repairHistory',
          separate: true,
          where: req.user.role === 'CEO' ? undefined : { is_deleted: false },
          order: [['sent_date', 'DESC']],
          limit: 1,
          include: [
            { model: NewUser, as: 'createdByUser', attributes: ['id', 'firstName', 'lastName', 'managerId'] },
            { model: NewUser, as: 'rejectedByUser', attributes: ['id', 'firstName', 'lastName', 'role'] }

          ]
        }
      ]
    });

    if (!asset) {
      return res.status(404).json({
        success: false,
        message: 'Asset not found'
      });
    }

    res.json({
      success: true,
      message: 'Asset retrieved successfully',
      data: asset
    });

  })
);




router.get(
  '/',
  auth,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      page = 1,
      limit = 20,
      state,
      division,
      station_name,
      station_code,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (currentPage - 1) * parsedLimit;

    const Sequelize = require('sequelize');
    const Op = Sequelize.Op;

    const where = {};

    // STAFF can only see assets assigned to them, unless they are in Finance/Accounts
    const userRole = req.user.role;
    const userDept = req.user.department || '';
    if (userRole === 'STAFF' && !userDept.includes('Account') && !userDept.includes('Finance')) {
      where.assigned_to = String(req.user.id);
    }

    if (state) where.state = state;
    if (division) where.division = { [Op.like]: `%${division}%` };
    if (station_name) where.station_name = { [Op.like]: `%${station_name}%` };
    if (station_code) where.station_code = { [Op.like]: `%${station_code}%` };

    if (search) {
      where[Op.or] = [
        { state: { [Op.like]: `%${search}%` } },
        { division: { [Op.like]: `%${search}%` } },
        { station_name: { [Op.like]: `%${search}%` } },
        { station_code: { [Op.like]: `%${search}%` } },
        { assets_type: { [Op.like]: `%${search}%` } },
        { assets_code: { [Op.like]: `%${search}%` } },
        { brand: { [Op.like]: `%${search}%` } },
        { model: { [Op.like]: `%${search}%` } },
        { remarks: { [Op.like]: `%${search}%` } }
      ];
    }

    const sortColumnMap = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      state: 'state',
      division: 'division',
      station_name: 'station_name',
      station_code: 'station_code',
      assets_type: 'assets_type',
      assets_code: 'assets_code',
    };

    const normalizedSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const orderColumn = sortColumnMap[sortBy] || 'created_at';

    const { count, rows: assets } = await Asset.findAndCountAll({
      where,
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: NewUser,
          as: 'assignedUser',
          attributes: ['id', 'firstName', 'lastName', 'department', 'role']
        },
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name']
        },
        {
          model: Department,
          as: 'departmentInfo',
          attributes: ['id', 'name']
        },
        {
          model: AssetAssignmentHistory,
          as: 'AssetsassignmentHistory',
          include: [
            { model: NewUser, as: 'SToldUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
            { model: NewUser, as: 'STnewUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
            { model: NewUser, as: 'STchangedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
          ],
          order: [['transferred_at', 'DESC']]
        },
        {
          model: AssetLocationTransferHistory,
          as: 'locationTransferHistory',
          include: [
            { model: NewUser, as: 'LTchangedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
          ],
          order: [['transferred_at', 'DESC']]
        },
        {
          model: AssetRepairHistory,
          as: 'repairHistory',
          separate: true,
          where: req.user.role === 'CEO' ? undefined : { is_deleted: false },
          order: [['sent_date', 'DESC']],
          limit: 1,
          include: [
            { model: NewUser, as: 'createdByUser', attributes: ['id', 'firstName', 'lastName', 'managerId'] },
            { model: NewUser, as: 'rejectedByUser', attributes: ['id', 'firstName', 'lastName', 'role'] }
          ]
        }
      ],
      limit: parsedLimit,
      offset,
      order: [[orderColumn, normalizedSortOrder]]
    });

    res.json({
      success: true,
      message: 'Assets retrieved successfully',
      data: {
        assets,
        pagination: {
          currentPage,
          totalPages: Math.ceil(count / parsedLimit),
          totalAssets: count,
          hasNext: currentPage * parsedLimit < count,
          hasPrev: currentPage > 1
        }
      }
    });
  })
);


// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — STEP 1: Staff raises repair (only issue_description)
// ═══════════════════════════════════════════════════════════════════════
router.post('/:id/repair', auth, requireMinRole('staff'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { issue_description } = req.body;

    if (!issue_description || !issue_description.trim()) {
      return res.status(400).json({ success: false, message: 'Issue Description is required' });
    }

    const asset = await Asset.findByPk(id);
    if (!asset) return res.status(404).json({ success: false, message: 'Asset not found' });

    // ✅ Only the person the asset is assigned to can raise a repair for it.
    const isOwner = Number(asset.assigned_to) === Number(req.user.id);
    if (!isOwner) {
      return res.status(403).json({ success: false, message: 'You can only raise a repair request for assets assigned to you.' });
    }

    let initialStatus = 'Manager Approval';
    if (['MANAGER', 'CEO', 'ADMIN'].includes(req.user.role)) {
      initialStatus = 'Assigned Approval';

      const raiserFullName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim().toLowerCase();
      const isSelfAssignedBy = asset.assigned_by && asset.assigned_by.trim().toLowerCase() === raiserFullName;
      if (isSelfAssignedBy) {
        initialStatus = 'Pending';
      }
    }

    const repair = await AssetRepairHistory.create({
      asset_id: id,
      asset_source: 'Assets',
      issue_description: issue_description.trim(),
      sent_date: new Date().toISOString().split('T')[0],
      repair_status: initialStatus,
      created_by: req.user.id,
      created_by_role: req.user.role
    });

    asset.status = 'In Repair';
    await asset.save();

    // Notify: Staff Manager + Assigned_By user. If same → Admin.
    const recipients = await getRepairNotificationRecipients(req.user, asset);
    if (recipients.length) {
      try {
        await notifyUsers({
          users: recipients,
          type: 'ASSET_REPAIR_REQUEST',
          title: 'New Repair Request',
          message: `${req.user.getFullName ? req.user.getFullName() : `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim()} raised a repair request for asset ${asset.assets_code || asset.id}: "${issue_description}". Please upload vendor quotes.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: asset.id, assetCode: asset.assets_code, issue: issue_description },
          actorId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('Repair notification failed', notifyErr);
      }
    }

    res.status(201).json({ success: true, message: 'Repair request raised successfully', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — EARLY STAGE PRE-APPROVAL / REJECT
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/pre-approve', auth, asyncHandler(async (req, res) => {
  const { id, repairId } = req.params;
  const repair = await AssetRepairHistory.findByPk(repairId);
  if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

  const status = repair.repair_status;
  const raisedByUser = await NewUser.findByPk(repair.created_by);

  if (status === 'Manager Approval') {
    // ✅ Must be the staff's actual reporting manager (or Admin) — not any manager/CEO
    const isActualManager = raisedByUser?.managerId && Number(raisedByUser.managerId) === Number(req.user.id);
    const isAdmin = req.user.role === 'ADMIN';

    if (!isActualManager && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Only this staff member\'s reporting manager can approve at this stage.' });
    }

    repair.manager_approved_by = req.user.id;
    repair.manager_approved_at = new Date();
    repair.repair_status = 'Assigned Approval';

    const asset = await Asset.findByPk(id);
    const assignedByTargets = await getAssignedByUsers(asset);
    const recipients = [...assignedByTargets];
    if (raisedByUser) recipients.push(raisedByUser);

    if (recipients.length) {
      try {
        await notifyUsers({
          users: recipients,
          type: 'ASSET_REPAIR_STATUS_UPDATE',
          title: 'Repair Request Status Update',
          message: `Manager approved repair request for asset ${asset?.assets_code || id}. Status is now Assigned Approval.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code, status: 'Assigned Approval' },
          actorId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('Pre-approve Manager notification failed', notifyErr);
      }
    }
  } else if (status === 'Assigned Approval') {

    // ✅ Only ADMIN, or the actual assigned_by user of this asset, can approve here
    const asset = await Asset.findByPk(id);
    const actorFullName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim().toLowerCase();
    const isAssignedByUser = asset?.assigned_by && asset.assigned_by.trim().toLowerCase() === actorFullName;

    if (req.user.role !== 'ADMIN' && !isAssignedByUser) {
      return res.status(403).json({ success: false, message: 'Only the Assigned By user or Admin can approve at this stage.' });
    }

    repair.assigned_by_approved_by = req.user.id;
    repair.assigned_by_approved_at = new Date();
    repair.repair_status = 'Pending';

    const admins = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true } });
    const recipients = [...admins];
    if (raisedByUser) recipients.push(raisedByUser);

    if (recipients.length) {
      try {
        await notifyUsers({
          users: recipients,
          type: 'ASSET_REPAIR_STATUS_UPDATE',
          title: 'Repair Request Status Update',
          message: `Assigned User approved repair request for asset ${asset?.assets_code || id}. Pending quote upload from Admin.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code, status: 'Pending' },
          actorId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('Pre-approve Assigned By notification failed', notifyErr);
      }
    }

  } else {
    return res.status(403).json({ success: false, message: 'You cannot approve at this stage.' });
  }

  await repair.save();
  return res.json({ success: true, message: 'Repair step approved.', data: repair });
}));

router.put('/:id/repair/:repairId/reject', auth, asyncHandler(async (req, res) => {
  const { id, repairId } = req.params;
  const { reason } = req.body;

  if (!reason || !reason.trim()) {
    return res.status(400).json({ success: false, message: 'A reason is required to reject.' });
  }

  const repair = await AssetRepairHistory.findByPk(repairId);
  if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

  repair.repair_status = 'Rejected';
  // backend /reject route
  repair.rejected_by = req.user.id;
  repair.rejected_by_name = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
  repair.rejected_reason = reason.trim();
  repair.rejected_at = new Date();
  await repair.save();

  const asset = await Asset.findByPk(id);
  const raisedByUser = await NewUser.findByPk(repair.created_by);
  if (raisedByUser) {
    try {
      await notifyUsers({
        users: [raisedByUser],
        type: 'ASSET_REPAIR_REJECTED',
        title: 'Repair Request Rejected',
        message: `Your repair request for asset ${asset?.assets_code || id} has been rejected by ${req.user.firstName || 'Manager'}. Reason: ${reason.trim()}`,
        entityType: 'AssetRepair',
        entityId: repair.id,
        metadata: { assetId: id, assetCode: asset?.assets_code, status: 'Rejected', reason: reason.trim() },
        actorId: req.user.id
      });
    } catch (notifyErr) {
      console.warn('Rejection notification failed', notifyErr);
    }
  }

  return res.json({ success: true, message: 'Repair request rejected.', data: repair });
}));

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — STEP 2: Admin uploads quotes
// ═══════════════════════════════════════════════════════════════════════
router.post('/:id/repair/:repairId/quotes', auth, requireMinRole('admin'),
  upload.fields([
    { name: 'quote_image_0', maxCount: 1 },
    { name: 'quote_image_1', maxCount: 1 },
    { name: 'quote_image_2', maxCount: 1 },
    { name: 'quote_image_3', maxCount: 1 },
    { name: 'quote_image_4', maxCount: 1 },
  ]),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    let quotesData = [];
    try {
      quotesData = JSON.parse(req.body.quotes || '[]');
    } catch (e) {
      return res.status(400).json({ success: false, message: 'Invalid quotes JSON' });
    }

    if (!Array.isArray(quotesData) || quotesData.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one quote is required' });
    }

    // Attach uploaded images to each quote
    const quotes = quotesData.slice(0, 5).map((q, i) => ({
      price: q.price || '',
      vendor_name: q.vendor_name || '',
      remarks: q.remarks || '',
      quote_image: req.files?.[`quote_image_${i}`]?.[0]
        ? `uploads/assets/${req.files[`quote_image_${i}`][0].filename}`
        : (q.quote_image || null)
    }));

    repair.quotes = quotes;
    repair.repair_status = 'Admin Quote Review'; // Admin now selects the best quote
    await repair.save();

    // Notify assigned_by user to approve quote
    const asset = await Asset.findByPk(id);
    if (!asset) return res.status(404).json({ success: false, message: 'Asset not found' });

    const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    // Find assigned_by by name match
    const { Op } = require('sequelize');
    let assignedByUsers = [];
    if (asset.assigned_by) {
      const parts = asset.assigned_by.trim().split(' ');
      const firstName = parts[0] || '';
      const lastName = parts.slice(1).join(' ') || '';
      assignedByUsers = await NewUser.findAll({
        where: {
          isActive: true,
          [Op.or]: [
            { firstName: { [Op.like]: `%${firstName}%` } },
            { lastName: { [Op.like]: `%${lastName}%` } }
          ]
        },
        attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'role']
      });
    }
    // Fallback to admins
    if (!assignedByUsers.length) {
      assignedByUsers = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true }, attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] });
    }
    if (assignedByUsers.length) {
      try {
        await notifyUsers({
          users: assignedByUsers,
          type: 'ASSET_REPAIR_QUOTE_READY',
          title: 'Repair Quotes Ready for Approval',
          message: `${actorName} uploaded ${quotes.length} vendor quote(s) for asset ${asset?.assets_code || id}. Please review and approve one quote.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code, quoteCount: quotes.length },
          actorId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('Quote notification failed', notifyErr);
      }
    }

    res.json({ success: true, message: 'Quotes uploaded successfully', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — STEP 3: Assigned_By (or Admin) approves a quote
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/approve-quote', auth, requireMinRole('staff'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;
    const { quote_index } = req.body;

    if (quote_index === undefined || quote_index === null) {
      return res.status(400).json({ success: false, message: 'quote_index is required' });
    }

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });
    if (!repair.quotes || !repair.quotes[quote_index]) {
      return res.status(400).json({ success: false, message: 'Invalid quote index' });
    }

    const status = repair.repair_status;
    const role = req.user.role;

    if (status === 'Admin Quote Review') {
      // Admin selects best quote — moves to assigned user's turn
      if (role !== 'ADMIN') return res.status(403).json({ success: false, message: 'Only Admin can approve at this stage.' });

      repair.admin_approved_by = req.user.id;
      repair.admin_approved_at = new Date();
      repair.approved_quote_index = parseInt(quote_index);

      // ✅ If the Assigned By person IS this same admin, there's no separate person
      // to do the "Quote Review" step — skip straight to Invoice Pending.
      const asset = await Asset.findByPk(id);
      const actorFullName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim().toLowerCase();
      const assignedByIsSelf = asset?.assigned_by && asset.assigned_by.trim().toLowerCase() === actorFullName;

      if (assignedByIsSelf) {
        repair.approved_quote_by = req.user.id;
        repair.approved_quote_at = new Date();
        repair.repair_status = 'Invoice Pending';
      } else {
        repair.repair_status = 'Quote Review'; // Now the actual assigned-by user picks
      }
    } else if (status === 'Quote Review') {
      // ✅ Only the actual Assigned By person can approve here — not any staff/admin
      const asset = await Asset.findByPk(id);
      const actorFullName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim().toLowerCase();
      const isAssignedByUser = asset?.assigned_by && asset.assigned_by.trim().toLowerCase() === actorFullName;

      if (!isAssignedByUser) {
        return res.status(403).json({ success: false, message: 'Only the Assigned By user can approve at this stage.' });
      }

      repair.approved_quote_index = parseInt(quote_index);
      repair.approved_quote_by = req.user.id;
      repair.approved_quote_at = new Date();
      // ✅ NEW FLOW: After quote selection → Accounts Pre-Approval (not Invoice Pending)
      repair.repair_status = 'Accounts Pre-Approval';
    } else {
      return res.status(400).json({ success: false, message: 'Cannot approve quote at current stage.' });
    }
    await repair.save();

    const asset = await Asset.findByPk(id);
    const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    let notifyTargets = [];
    let title = 'Repair Workflow Update';
    let message = '';
    let type = 'ASSET_REPAIR_UPDATE';

    if (repair.repair_status === 'Quote Review') {
      notifyTargets = await getAssignedByUsers(asset);
      title = 'Repair Quote Selected — Final Review Required';
      message = `${actorName} selected vendor quote for asset ${asset?.assets_code || id}. Please review and approve.`;
      type = 'ASSET_REPAIR_QUOTE_SELECTED';
    } else if (repair.repair_status === 'Accounts Pre-Approval') {
      // Notify Accounts Manager to pre-approve before invoice
      const { Op } = require('sequelize');
      notifyTargets = await NewUser.findAll({
        where: {
          role: 'MANAGER', isActive: true,
          [Op.or]: [
            { department: { [Op.like]: '%Account%' } },
            { department: { [Op.like]: '%Finance%' } }
          ]
        },
        attributes: ['id', 'firstName', 'lastName', 'email', 'phone']
      });
      if (!notifyTargets.length) {
        notifyTargets = await NewUser.findAll({ where: { role: 'MANAGER', isActive: true }, attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] });
      }
      title = 'Repair Quote Approved — Accounts Pre-Approval Required';
      message = `${actorName} approved the vendor quote for asset ${asset?.assets_code || id}. Accounts Manager please review and approve before invoice upload.`;
      type = 'ASSET_REPAIR_ACCOUNTS_PRE_APPROVAL';
    }

    const raisedByUser = await NewUser.findByPk(repair.created_by);
    if (raisedByUser && !notifyTargets.some(u => u.id === raisedByUser.id)) {
      notifyTargets.push(raisedByUser);
    }

    if (notifyTargets.length) {
      try {
        await notifyUsers({
          users: notifyTargets,
          type,
          title,
          message,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code },
          actorId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('Quote selection/approval notification failed', notifyErr);
      }
    }

    res.json({ success: true, message: 'Quote approved', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — NEW: Accounts Manager Pre-Approves (before invoice)
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/accounts-pre-approve', auth, requireMinRole('manager'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;

    const dept = (req.user.department || '').toLowerCase();
    const isAccountsManager = req.user.role === 'MANAGER' && (dept.includes('account') || dept.includes('finance'));
    if (!isAccountsManager) {
      return res.status(403).json({ success: false, message: 'Only the Accounts/Finance Manager can pre-approve at this stage.' });
    }

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });
    if (repair.repair_status !== 'Accounts Pre-Approval') {
      return res.status(400).json({ success: false, message: 'Repair is not at Accounts Pre-Approval stage.' });
    }

    repair.accounts_pre_approved_by = req.user.id;
    repair.accounts_pre_approved_at = new Date();
    repair.repair_status = 'Invoice Pending';
    await repair.save();

    const asset = await Asset.findByPk(id);
    const admins = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true }, attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] });
    const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    const raisedByUser = await NewUser.findByPk(repair.created_by);
    const notifyTargets = [...admins];
    if (raisedByUser && !notifyTargets.some(u => u.id === raisedByUser.id)) notifyTargets.push(raisedByUser);

    if (notifyTargets.length) {
      try {
        await notifyUsers({
          users: notifyTargets,
          type: 'ASSET_REPAIR_INVOICE_PENDING',
          title: 'Accounts Pre-Approved — Invoice Pending',
          message: `${actorName} pre-approved the repair quote for asset ${asset?.assets_code || id}. Admin please upload the invoice.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code },
          actorId: req.user.id
        });
      } catch (notifyErr) { console.warn('Accounts pre-approve notification failed', notifyErr); }
    }

    res.json({ success: true, message: 'Pre-approved. Admin can now upload the invoice.', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — STEP 5: Admin uploads Invoice (after Accounts Pre-Approval)
// ═══════════════════════════════════════════════════════════════════════
router.post('/:id/repair/:repairId/invoice', auth, requireMinRole('admin'),
  upload.single('invoice_document'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;

    if (!req.file) return res.status(400).json({ success: false, message: 'Invoice document is required' });

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });
    if (repair.repair_status !== 'Invoice Pending') {
      return res.status(400).json({ success: false, message: 'Invoice can only be uploaded at Invoice Pending stage.' });
    }

    const { repair_vendor, repair_cost } = req.body;
    repair.invoice_document = `uploads/assets/${req.file.filename}`;
    repair.invoice_uploaded_by = req.user.id;
    repair.invoice_uploaded_at = new Date();
    if (repair_vendor) repair.repair_vendor = repair_vendor;
    if (repair_cost) repair.repair_cost = parseFloat(repair_cost);
    repair.repair_status = 'Accounts Final Approval';
    await repair.save();

    // Notify Accounts Manager for final approval
    const { Op } = require('sequelize');
    const accountManagers = await NewUser.findAll({
      where: {
        role: 'MANAGER', isActive: true,
        [Op.or]: [
          { department: { [Op.like]: '%Account%' } },
          { department: { [Op.like]: '%Finance%' } }
        ]
      },
      attributes: ['id', 'firstName', 'lastName', 'email', 'phone']
    });
    let notifyTargets = accountManagers.length ? accountManagers : await NewUser.findAll({ where: { role: 'MANAGER', isActive: true }, attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] });
    const asset = await Asset.findByPk(id);
    const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    const raisedByUser = await NewUser.findByPk(repair.created_by);
    if (raisedByUser && !notifyTargets.some(u => u.id === raisedByUser.id)) notifyTargets.push(raisedByUser);

    if (notifyTargets.length) {
      try {
        await notifyUsers({
          users: notifyTargets,
          type: 'ASSET_REPAIR_INVOICE_READY',
          title: 'Invoice Uploaded — Final Accounts Approval Required',
          message: `${actorName} uploaded the repair invoice for asset ${asset?.assets_code || id}. Accounts Manager please give final approval.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code },
          actorId: req.user.id
        });
      } catch (notifyErr) { console.warn('Invoice notification failed', notifyErr); }
    }

    res.json({ success: true, message: 'Invoice uploaded successfully', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — STEP 7: Accounts Manager FINAL approval (after invoice)
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/accounts-approve', auth, requireMinRole('manager'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;

    const dept = (req.user.department || '').toLowerCase();
    const isAccountsManager = req.user.role === 'MANAGER' && (dept.includes('account') || dept.includes('finance'));

    if (!isAccountsManager) {
      return res.status(403).json({ success: false, message: 'Only the Accounts/Finance Manager can give final approval.' });
    }

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });
    if (repair.repair_status !== 'Accounts Final Approval') {
      return res.status(400).json({ success: false, message: 'Repair is not at Accounts Final Approval stage.' });
    }

    repair.accounts_approved_by = req.user.id;
    repair.accounts_approved_at = new Date();
    repair.repair_status = 'Pending Return';
    await repair.save();

    const asset = await Asset.findByPk(id);
    const admins = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true }, attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] });
    const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    const raisedByUser = await NewUser.findByPk(repair.created_by);
    const notifyTargets = [...admins];
    if (raisedByUser && !notifyTargets.some(u => u.id === raisedByUser.id)) notifyTargets.push(raisedByUser);

    if (notifyTargets.length) {
      try {
        await notifyUsers({
          users: notifyTargets,
          type: 'ASSET_REPAIR_APPROVED',
          title: 'Asset Repair Final Approved — Confirm Return',
          message: `${actorName} gave final approval for the repair of asset ${asset?.assets_code || id}. Admin please confirm asset return.`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code },
          actorId: req.user.id
        });
      } catch (notifyErr) { console.warn('Accounts final approve notification failed', notifyErr); }
    }

    res.json({ success: true, message: 'Final approval done. Admin can now confirm asset return.', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — Accounts Manager REJECT (at pre-approval or final approval)
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/accounts-reject', auth, requireMinRole('manager'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'A reason is required to reject.' });
    }

    const dept = (req.user.department || '').toLowerCase();
    const isAccountsManager = req.user.role === 'MANAGER' && (dept.includes('account') || dept.includes('finance'));
    if (!isAccountsManager) {
      return res.status(403).json({ success: false, message: 'Only the Accounts/Finance Manager can reject at this stage.' });
    }

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    const validStatuses = ['Accounts Pre-Approval', 'Accounts Final Approval'];
    if (!validStatuses.includes(repair.repair_status)) {
      return res.status(400).json({ success: false, message: 'Cannot reject at current stage.' });
    }

    repair.repair_status = 'Rejected';
    repair.rejected_by = req.user.id;
    repair.rejected_by_name = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    repair.rejected_reason = reason.trim();
    repair.rejected_at = new Date();
    repair.accounts_rejected_by = req.user.id;
    repair.accounts_rejected_at = new Date();
    repair.accounts_rejected_reason = reason.trim();
    await repair.save();

    const asset = await Asset.findByPk(id);
    const raisedByUser = await NewUser.findByPk(repair.created_by);
    if (raisedByUser) {
      try {
        await notifyUsers({
          users: [raisedByUser],
          type: 'ASSET_REPAIR_REJECTED',
          title: 'Repair Request Rejected',
          message: `Your repair request for asset ${asset?.assets_code || id} has been rejected by Accounts Manager. Reason: ${reason.trim()}`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code, status: 'Rejected', reason: reason.trim() },
          actorId: req.user.id
        });
      } catch (notifyErr) { console.warn('Accounts rejection notification failed', notifyErr); }
    }

    return res.json({ success: true, message: 'Repair request rejected.', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — Accounts Manager RETURN (send back for new quotes)
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/accounts-return', auth, requireMinRole('manager'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'A reason is required to return.' });
    }

    const dept = (req.user.department || '').toLowerCase();
    const isAccountsManager = req.user.role === 'MANAGER' && (dept.includes('account') || dept.includes('finance'));
    if (!isAccountsManager) {
      return res.status(403).json({ success: false, message: 'Only the Accounts/Finance Manager can return at this stage.' });
    }

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    const validStatuses = ['Accounts Pre-Approval', 'Accounts Final Approval'];
    if (!validStatuses.includes(repair.repair_status)) {
      return res.status(400).json({ success: false, message: 'Cannot return at current stage.' });
    }

    repair.repair_status = 'Pending'; // Back to quote upload
    repair.accounts_returned_by = req.user.id;
    repair.accounts_returned_at = new Date();
    repair.accounts_returned_reason = reason.trim();
    repair.accounts_returned_by_name = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    await repair.save();

    const asset = await Asset.findByPk(id);
    const admins = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true }, attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] });
    const raisedByUser = await NewUser.findByPk(repair.created_by);
    const notifyTargets = [...admins];
    if (raisedByUser && !notifyTargets.some(u => u.id === raisedByUser.id)) notifyTargets.push(raisedByUser);

    if (notifyTargets.length) {
      try {
        const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
        await notifyUsers({
          users: notifyTargets,
          type: 'ASSET_REPAIR_RETURNED',
          title: 'Repair Returned for New Quotes',
          message: `${actorName} returned the repair request for asset ${asset?.assets_code || id} for new vendor quotes. Reason: ${reason.trim()}`,
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code, status: 'Pending', reason: reason.trim() },
          actorId: req.user.id
        });
      } catch (notifyErr) { console.warn('Accounts return notification failed', notifyErr); }
    }

    return res.json({ success: true, message: 'Sent back to Admin for new quotes.', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — STEP 8: Admin confirms asset returned to user
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/confirm-return', auth, requireMinRole('manager'),
  asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;
    const { asset_returned_to_user, asset_returned_note } = req.body;

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    repair.asset_returned_to_user = asset_returned_to_user === true || asset_returned_to_user === 'true';
    repair.asset_returned_note = asset_returned_note || null;
    repair.asset_returned_by = req.user.id;
    repair.asset_returned_at = new Date();
    repair.repair_status = 'Returned';
    await repair.save();

    // Update asset status: returned to user → Assigned, kept in store → Available
    const asset = await Asset.findByPk(id);
    if (asset) {
      asset.status = repair.asset_returned_to_user ? 'Assigned' : 'Available';
      await asset.save();
    }

    const raisedByUser = await NewUser.findByPk(repair.created_by);
    if (raisedByUser) {
      try {
        await notifyUsers({
          users: [raisedByUser],
          type: 'ASSET_REPAIR_COMPLETED',
          title: 'Asset Repaired Successfully',
          message: 'Your asset repaired successfully, it will reach you soon.',
          entityType: 'AssetRepair',
          entityId: repair.id,
          metadata: { assetId: id, assetCode: asset?.assets_code },
          actorId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('Completed return notification failed', notifyErr);
      }
    }

    res.json({ success: true, message: 'Return status confirmed', data: repair });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — Legacy update (kept for backward compat)
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId', auth, requireMinRole('manager'),
  asyncHandler(async (req, res) => {
    const { repairId, id } = req.params;
    const { actual_return_date, repair_cost, repair_status, repair_vendor, remarks } = req.body;

    const repair = await AssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    if (actual_return_date) repair.actual_return_date = actual_return_date;
    if (repair_cost !== undefined) repair.repair_cost = repair_cost;
    if (repair_status) repair.repair_status = repair_status;
    if (repair_vendor) repair.repair_vendor = repair_vendor;
    if (remarks) repair.remarks = remarks;
    await repair.save();

    if (repair_status === 'Returned' || repair_status === 'Repaired') {
      const asset = await Asset.findByPk(id);
      if (asset) { asset.status = 'Available'; await asset.save(); }
    }

    res.json({ success: true, message: 'Repair updated', data: repair });
  })
);


//update assets
router.put('/:id',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  [
    body('assets_type').optional().trim().isLength({ min: 2, max: 100 }),
    body('category').optional().trim().isLength({ min: 2, max: 200 }),
    body('assets_code').optional().trim().isLength({ min: 2, max: 200 }),
    body('model').optional().trim().isLength({ min: 1, max: 200 }),
    body('brand').optional().trim().isLength({ min: 1, max: 200 }),
    body('status').optional().trim().isLength({ min: 1, max: 200 }),
    body('remarks').optional().trim().isLength({ min: 1, max: 200 }),
    body('assigned_by').optional().trim().isLength({ min: 1, max: 200 }),
    body('assigned_to').optional().trim().isLength({ min: 1, max: 200 }),
    body('state').optional().trim().isLength({ min: 2, max: 200 }),
    body('division').optional().trim().isLength({ min: 2, max: 200 }),
    body('station_name').optional().trim().isLength({ min: 2, max: 200 }),
    body('station_code').optional().trim().isLength({ min: 2, max: 200 }),
    body('purchase_date')
      .optional({ nullable: true, checkFalsy: true })
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('purchase_date must be yyyy-MM-dd'),
    body('purchase_cost').optional().trim().isLength({ min: 1, max: 200 }),
    body('purchased_by').optional().trim().isLength({ min: 1, max: 200 }),
    body('vendor_supplier').optional().trim().isLength({ min: 1, max: 200 }),
    body('warranty_details').optional().trim().isLength({ min: 1, max: 200 }),
    body('warranty_start_date').optional({ nullable: true, checkFalsy: true }).isISO8601(),
    body('warranty_end_date').optional({ nullable: true, checkFalsy: true }).isISO8601(),
    body('daysDifference').optional().trim().isLength({ min: 1, max: 200 })

  ],
  upload.fields([
    { name: 'assets_document', maxCount: 1 },
    { name: 'billing_document', maxCount: 1 },
    { name: 'warranty_document', maxCount: 1 }
  ]),
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const t = await sequelize.transaction();
    const { id } = req.params;
    const { old_assigned_to } = req.body;

    const {
      assets_type,
      category,
      assets_code,
      model,
      brand,
      status,
      remarks,
      department,
      location,
      sim_name,
      mobile_number,
      plan_type,
      plan_amount,
      validity_amount,
      assigned_by,
      assigned_to,
      state,
      division,
      station_name,
      station_code,
      purchase_date,
      purchase_cost,
      purchased_by,
      vendor_supplier,
      warranty_details,
      warranty_start_date,
      warranty_end_date,
      old_warranty_end_date,
      new_warranty_end_date,
      warranty_change_type,
      warranty_change_days,
    } = req.body;

    const asset = await Asset.findByPk(id);

    if (!asset) {
      return res.status(404).json({
        success: false,
        message: 'Asset not found'
      });
    }

    const previousState = asset.state;
    const previousDivision = asset.division;
    const previousStationName = asset.station_name;
    const previousStationCode = asset.station_code;

    // Update all fields except documents from req.body
    Object.keys(req.body).forEach(key => {
      if (!['assets_document', 'billing_document', 'warranty_document'].includes(key)) {
        asset[key] = req.body[key];
      }
    });

    if (id) asset.id = id; // Ensure ID remains invariant


    // Handle file updates correctly using req.files
    if (req.files) {
      if (req.files.assets_document?.[0]) {
        asset.assets_document = `uploads/assets/${req.files.assets_document[0].filename}`;
      }
      if (req.files.billing_document?.[0]) {
        asset.billing_document = `uploads/assets/${req.files.billing_document[0].filename}`;
      }
      if (req.files.warranty_document?.[0]) {
        asset.warranty_document = `uploads/assets/${req.files.warranty_document[0].filename}`;
      }
    }

    // ✅ CASE 1 — Warranty changed to NO
    if (warranty_details === "no" && asset.warranty_end_date) {

      await AssetWarrantyHistory.create({
        asset_id: asset.id,
        old_end_date: asset.warranty_end_date,
        new_end_date: null,
        change_type: "REMOVED",
        difference_days: 0,
        changed_by: req.user.id
      }, { transaction: t });

      req.warranty_start_date = null;
      req.warranty_end_date = null;
    }

    // ✅ CASE 2 — Extension or Reduction
    if (warranty_change_type && warranty_change_days) {

      await AssetWarrantyHistory.create({
        asset_id: asset.id,
        old_end_date: old_warranty_end_date,
        new_end_date: new_warranty_end_date,
        change_type: warranty_change_type,
        difference_days: warranty_change_days,
        changed_by: req.user.id
      }, { transaction: t });
    }

    if (warranty_details === "No") {

      asset.warranty_details = "No";
      asset.warranty_start_date = null;
      asset.warranty_end_date = null;
      asset.warranty_change_type = null;
      asset.warranty_change_days = null;

      await AssetWarrantyHistory.destroy({
        where: { asset_id: asset.id },
        transaction: t
      });

    } else if (warranty_details === "Yes") {

      asset.warranty_details = "Yes";

      if (warranty_start_date)
        asset.warranty_start_date = warranty_start_date;

      if (warranty_end_date)
        asset.warranty_end_date = warranty_end_date;

      // If extension or reduction
      if (warranty_change_type && warranty_change_days) {

        asset.warranty_change_type = warranty_change_type;
        asset.warranty_change_days = warranty_change_days;

        await AssetWarrantyHistory.create({
          asset_id: asset.id,
          old_end_date: old_warranty_end_date,
          new_end_date: warranty_end_date,
          change_type: warranty_change_type,
          difference_days: warranty_change_days,
          changed_by: req.user.id
        }, { transaction: t });
      }
    }

    const locationChanged =
      String(previousState || '') !== String(asset.state || '') ||
      String(previousDivision || '') !== String(asset.division || '') ||
      String(previousStationName || '') !== String(asset.station_name || '') ||
      String(previousStationCode || '') !== String(asset.station_code || '');

    if (assigned_to && old_assigned_to && String(assigned_to) !== String(old_assigned_to)) {
      if (req.user.role === 'STAFF') {
        await t.rollback();
        return res.status(403).json({ success: false, message: 'Staff are not authorized to perform user transfers.' });
      }
      await AssetAssignmentHistory.create({
        asset_id: asset.id,
        asset_source: 'Assets',
        old_assigned_to: old_assigned_to,
        new_assigned_to: assigned_to,
        changed_by: req.user.id,
        remarks: req.body.transfer_remarks || null
      }, { transaction: t });
    }

    if (locationChanged) {
      if (req.user.role === 'STAFF') {
        await t.rollback();
        return res.status(403).json({ success: false, message: 'Staff are not authorized to perform location transfers.' });
      }
      await AssetLocationTransferHistory.create({
        asset_id: asset.id,
        asset_source: 'Assets',
        old_state: previousState || null,
        old_division: previousDivision || null,
        old_station_name: previousStationName || null,
        old_station_code: previousStationCode || null,
        new_state: asset.state || null,
        new_division: asset.division || null,
        new_station_name: asset.station_name || null,
        new_station_code: asset.station_code || null,
        changed_by: req.user.id,
        remarks: req.body.transfer_remarks || null
      }, { transaction: t });
    }

    // ✅ Normal asset update
    await asset.save({ transaction: t });
    await t.commit();

    const updatedAsset = await Asset.findByPk(id, {
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: NewUser,
          as: 'assignedUser',
          attributes: ['id', 'firstName', 'lastName', 'department', 'role']
        },
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name']
        },
        {
          model: Department,
          as: 'departmentInfo',
          attributes: ['id', 'name']
        },
        {
          model: AssetAssignmentHistory,
          as: 'AssetsassignmentHistory',
          include: [
            { model: NewUser, as: 'SToldUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
            { model: NewUser, as: 'STnewUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
            { model: NewUser, as: 'STchangedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
          ],
          order: [['transferred_at', 'DESC']]
        },
        {
          model: AssetLocationTransferHistory,
          as: 'locationTransferHistory',
          include: [
            { model: NewUser, as: 'LTchangedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
          ],
          order: [['transferred_at', 'DESC']]
        },
        {
          model: AssetRepairHistory,
          as: 'repairHistory',
          separate: true,
          where: req.user.role === 'CEO' ? undefined : { is_deleted: false },
          order: [['sent_date', 'DESC']],
          limit: 1,
          include: [
            { model: NewUser, as: 'createdByUser', attributes: ['id', 'firstName', 'lastName', 'managerId'] },
            { model: NewUser, as: 'rejectedByUser', attributes: ['id', 'firstName', 'lastName', 'role'] }
          ]
        }
      ]
    });

    res.json({
      success: true,
      message: 'Asset updated successfully',
      data: { asset: updatedAsset }
    });
  })
);

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — Soft delete (creator only) / Hard delete (CEO only)
// ═══════════════════════════════════════════════════════════════════════
router.delete('/:id/repair/:repairId/soft-delete', auth, asyncHandler(async (req, res) => {
  const { id, repairId } = req.params; // ✅ was missing `id`
  const repair = await AssetRepairHistory.findByPk(repairId);
  if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

  const isCreator = Number(repair.created_by) === Number(req.user.id);
  if (!isCreator) {
    return res.status(403).json({ success: false, message: 'Only the person who raised this repair request can remove it.' });
  }

  repair.is_deleted = true;
  repair.deleted_by = req.user.id;
  repair.deleted_at = new Date();
  await repair.save();

  // ✅ Since is_deleted hides this repair from everyone except the CEO,
  // treat it the same as a resolved/cancelled repair for status purposes —
  // otherwise the asset stays stuck on "In Repair" with no visible active repair.
  const { Op } = require('sequelize');
  const stillActiveRepair = await AssetRepairHistory.findOne({
    where: {
      asset_id: id,
      is_deleted: false,
      repair_status: { [Op.notIn]: ['Returned', 'Unrepairable', 'Rejected'] }
    }
  });
  if (!stillActiveRepair) {
    const asset = await Asset.findByPk(id);
    if (asset && asset.status === 'In Repair') {
      asset.status = 'Available';
      await asset.save();
    }
  }

  res.json({ success: true, message: 'Repair request removed from your view.' });
}));

router.delete('/:id/repair/:repairId', auth, requireMinRole('ceo'), asyncHandler(async (req, res) => {
  const { id, repairId } = req.params;
  const repair = await AssetRepairHistory.findByPk(repairId);
  if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

  await repair.destroy();

  // ✅ Reset asset status if no other active (non-final) repair remains
  const stillActiveRepair = await AssetRepairHistory.findOne({
    where: { asset_id: id, repair_status: { [require('sequelize').Op.notIn]: ['Returned', 'Unrepairable', 'Rejected'] } }
  });
  if (!stillActiveRepair) {
    const asset = await Asset.findByPk(id);
    if (asset && asset.status === 'In Repair') {
      asset.status = 'Available'; // or 'Assigned' if you'd rather default to that
      await asset.save();
    }
  }

  res.json({ success: true, message: 'Repair request permanently deleted.' });
}));

// ═══════════════════════════════════════════════════════════════════════
//  REPAIR WORKFLOW — Accounts Manager rejects the repair outright


//delete assets
router.delete('/:id',
  auth,
  requireMinRole('ceo'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const asset = await Asset.findByPk(id);

    if (!asset) {
      return res.status(404).json({
        success: false,
        message: 'Asset not found'
      });
    }

    // ✅ Delete file from uploads folder
    if (asset.assets_document) {
      const filePath = path.join(
        __dirname,
        '..',          // from routes → backend
        asset.assets_document // uploads/assets/filename
      );

      console.log("File path : ", filePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    if (asset.billing_document) {
      const filePath = path.join(
        __dirname,
        '..',          // from routes → backend
        asset.billing_document // uploads/assets/filename
      );

      console.log("File path : ", filePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }


    if (asset.warranty_document) {
      const filePath = path.join(
        __dirname,
        '..',          // from routes → backend
        asset.warranty_document,

      );

      console.log("File path : ", filePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await asset.destroy();   // ✅ PERMANENT DELETE

    res.json({
      success: true,
      message: 'Asset deleted permanently'
    });
  })
);


router.get('/departments',
  auth,
  asyncHandler(async (req, res) => {
    try {
      const departments = await Department.findAll();

      if (!departments || departments.length === 0) {
        return res.status(404).json({ message: 'No departments found' });
      }

      res.status(200).json(departments);
    } catch (error) {
      console.error('Error fetching departments:', error);
      res.status(500).json({ message: 'Error fetching departments', error: error.message });
    }
  })
);

router.get('/fetchAssetsUsers',
  auth,
  asyncHandler(async (req, res) => {
    try {
      const users = await AssetsUsers.findAll();

      if (!users || users.length === 0) {
        return res.status(404).json({ message: 'No users found' });
      }

      res.status(200).json(users);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: 'Error fetching users', error: error.message });
    }
  })
);

router.post('/assets-users',
  auth,
  asyncHandler(async (req, res) => {
    try {
      const { name, department, phoneNumber, email, location, managerType, managerName } = req.body;

      // Validation
      if (!name || !department || !email || !managerType) {
        return res.status(400).json({ message: 'Name, department, and email, Manager Type are required' });
      }

      // Check if email already exists
      const existingUser = await AssetsUsers.findOne({ where: { email } });
      if (existingUser) {
        return res.status(409).json({ message: 'Email already exists' });
      }

      // Create new assets user
      const newUser = await AssetsUsers.create({
        name,
        department,
        phoneNumber,
        email,
        location,
        managerType,
        managerName: managerType === 'reporting_managers' ? managerName : null,
      });

      res.status(201).json({
        message: 'User created successfully',
        user: newUser,
      });
    } catch (error) {
      console.error('Error creating assets user:', error);
      res.status(500).json({ message: 'Error creating user', error: error.message });
    }
  })
);

router.put('/assets-users/:id',
  auth,
  asyncHandler(async (req, res) => {
    try {
      const { id } = req.params;
      const { name, department, phoneNumber, email, location, managerType, managerName } = req.body;

      // Find user
      const user = await AssetsUsers.findByPk(id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Update user
      await user.update({
        name,
        department,
        phoneNumber,
        email,
        location,
        managerType,
        managerName: managerType === 'reporting_managers' ? managerName : null,
      });

      res.status(200).json({
        message: 'User updated successfully',
        user,
      });
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({ message: 'Error updating user', error: error.message });
    }
  })
);

router.delete('/deleteUsers/:id',
  auth,
  asyncHandler(async (req, res) => {
    try {
      const { id } = req.params;

      // Check if user exists
      const user = await AssetsUsers.findByPk(id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Delete the user
      await user.destroy();

      res.status(200).json({ message: 'User deleted successfully' });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ message: 'Error deleting user', error: error.message });
    }
  })
);






module.exports = router;
