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
  requireMinRole('manager'),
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
    const HOAssets = require('../models/HOAssets');

    // Fetch counts and codes in parallel to determine the next available sequence number
    const [hoCount, assetCount, hoCodes, assetCodes] = await Promise.all([
      HOAssets.count(),
      Asset.count(),
      HOAssets.findAll({ attributes: ['assets_code'], raw: true }),
      Asset.findAll({ attributes: ['assets_code'], raw: true })
    ]);

    const allCodes = [...hoCodes, ...assetCodes];
    let maxSuffix = 0;

    allCodes.forEach(item => {
      if (item.assets_code && typeof item.assets_code === 'string') {
        // Look for digits at the end of the code (e.g., NMC_001 or NMC_2024_001 -> matches 001)
        const match = item.assets_code.match(/(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxSuffix) maxSuffix = num;
        }
      }
    });

    // Use the higher of (total count) or (max suffix found) to ensure uniqueness
    const totalAssets = hoCount + assetCount;
    const nextId = Math.max(maxSuffix, totalAssets) + 1;
    
    const nextCode = `NMC_${String(nextId).padStart(3, '0')}`;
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
          department: { [Op.like]: '%Technical%' },
          isActive: true
        },
        attributes: { exclude: ['passwordHash'] }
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

    // STAFF can only see assets assigned to them
    if (req.user.role === 'STAFF') {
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
        { model: { [Op.like]: `%${search}%` } }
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


//fetch all assets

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

    const {
      assets_type,
      category,
      assets_code,
      model,
      brand,
      status,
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

    // ✅ Normal asset update
    await asset.save({ transaction: t });
    await t.commit();

    const updatedAsset = await Asset.findByPk(id, {
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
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

//delete assets
router.delete('/:id',
  auth,
  requireMinRole('manager'),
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
