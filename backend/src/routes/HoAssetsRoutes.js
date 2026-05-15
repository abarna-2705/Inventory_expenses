const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { asyncHandler } = require('../middleware/errorHandler');
const HOAssets = require('../models/HOAssets'); // ✅ correct
const { auth, requireMinRole } = require('../middleware/auth');
const { commonValidations, checkValidationResult } = require('../middleware/validation');
const upload = require('../middleware/upload');
const AssetsUsers = require('../models/AssetsUsers');
const ASSET_STATUS = ['Available', 'Assigned', 'In Repair', 'Damaged', 'Retired'];
const fs = require('fs');
const path = require('path');
const NewUser = require('../models/NewUser');
const { sequelize } = require('../config/database');
const AssetWarrantyHistory = require('../models/AssetWarrantyHistory');
const { Category } = require('../models/Inventory');
const { Department } = require('../models');


router.get('/next-asset-code', auth, asyncHandler(async (req, res) => {
    try {
        const Asset = require('../models/Assets');
        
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
        console.error('Error generating next HO asset code:', error);
        res.status(500).json({ message: 'Error generating next asset code', error: error.message });
    }
}));


router.get('/assetsUsers',
    auth,
    asyncHandler(async (req, res) => {
        try {
            const users = await NewUser.findAll({
                where: { isActive: true }
            });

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

router.get('/eligible-for-renewal', auth, asyncHandler(async (req, res) => {
    const { Op } = require('sequelize');
    const assets = await HOAssets.findAll({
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
        category_name: a.category?.name,
        source: 'HOAssets',
        assigned_to: a.assignedUser ? `${a.assignedUser.firstName} ${a.assignedUser.lastName}` : 'Unassigned'
    }));

    res.json({ success: true, data: formatted });
}));

router.post(
    '/bulk',
    auth,
    requireMinRole('manager'),
    upload.any(),
    asyncHandler(async (req, res) => {
        try {
            const masterData = JSON.parse(req.body.masterData || "{}");
            const rawAssets = JSON.parse(req.body.assets || "[]");

            if (!masterData.department)
                return res.status(400).json({ success: false, message: "Department is required" });

            if (!masterData.assigned_to)
                return res.status(400).json({ success: false, message: "Assigned user is required" });

            if (!Array.isArray(rawAssets) || rawAssets.length === 0)
                return res.status(400).json({ success: false, message: "At least one asset is required" });

            const findFile = (index, type) => {
                const fieldName = `${type}_${index}`;
                const file = req.files?.find(f => f.fieldname === fieldName);
                return file ? `uploads/assets/${file.filename}` : null;
            };

            await sequelize.transaction(async (transaction) => {

                const assetsToCreate = rawAssets.map((assetItem, index) => {
                    const {
                        id,
                        daysDifference,
                        category,
                        assets_document,
                        billing_document,
                        warranty_document,
                        ...cleanAsset
                    } = assetItem;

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

                        // Documents mapped from files using index
                        assets_document: findFile(index, 'assets_document') || null,
                        billing_document: findFile(index, 'billing_document') || null,
                        warranty_document: findFile(index, 'warranty_document') || null,

                        createdBy: req.user.id,
                    };
                });

                await HOAssets.bulkCreate(assetsToCreate, {
                    validate: true,
                    individualHooks: true,
                    transaction
                });

            });

            return res.status(201).json({
                success: true,
                message: `${rawAssets.length} assets created successfully`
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
        body('department')
            .notEmpty()
            .withMessage('Department is required')
            .trim()
            .isLength({ min: 2, max: 200 }),
        body('brand').optional().trim(),
        body('model').optional().trim(),
        body('users').optional().trim(),
        body('mobile_number').optional().trim(),
        body('sim_name').optional().trim(),
        body('location').optional().trim(),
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
            users,
            department,
            brand,
            mobile_number,
            sim_name,
            location,
            model,
            status,
            assigned_by,
            purchase_date,
            purchase_cost,
            vendor_supplier,
            warranty_details,
            warranty_start_date,
            warranty_end_date,
            daysDifference,
        } = req.body;

        // Create asset - only include warranty dates if they are provided
        const assetData = {
            assets_type,
            assets_code,
            assets_document: req.files?.assets_document?.[0] ? `uploads/assets/${req.files.assets_document[0].filename}` : null,
            billing_document: req.files?.billing_document?.[0] ? `uploads/assets/${req.files.billing_document[0].filename}` : null,
            warranty_document: req.files?.warranty_document?.[0] ? `uploads/assets/${req.files.warranty_document[0].filename}` : null,
            department,
            users,
            location,
            brand,
            mobile_number,
            sim_name,
            model,
            status,
            assigned_by,
            purchase_date,
            purchase_cost,
            vendor_supplier,
            warranty_details,
            createdBy: req.user.id,
            warranty_start_date: warranty_start_date || null,
            warranty_end_date: warranty_end_date || null,
            daysDifference,
        };

        const asset = await HOAssets.create(assetData);

        // ✅ Sync with RenewalPlan for SIM/WIFI Router
        if (assets_type === 'SIM' || assets_type === 'WIFI Router') {
            try {
                const RenewalPlan = require('../models/RenewalPlan');
                await RenewalPlan.create({
                    ho_asset_id: asset.id,
                    asset_source: 'HOAssets',
                    device_type: assets_type,
                    plan_name: assets_type === 'SIM' ? sim_name : model,
                    
                    phone_no: assets_type === 'SIM' ? mobile_number : null,
                    status: 'Active'
                });
            } catch (renewalErr) {
                console.error('Error creating linked renewal plan:', renewalErr);
            }
        }

        // Fetch with creator details
        const newAsset = await HOAssets.findByPk(asset.id, {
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

        const asset = await HOAssets.findOne({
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
    asyncHandler(async (req, res) => {
        const {
            page = 1,
            limit = 20,
            search,
            sortBy = 'createdAt',
            sortOrder = 'DESC'
        } = req.query;

        const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
        const currentPage = Math.max(parseInt(page, 10) || 1, 1);
        const offset = (currentPage - 1) * parsedLimit;

        const Sequelize = require('sequelize');
        const Op = Sequelize.Op;

        const where = {}; // optional flag if you track active assets

        if (search) {
            where[Op.or] = [
                { assets_type: { [Op.like]: `%${search}%` } },
                { assets_code: { [Op.like]: `%${search}%` } },
                { department: { [Op.like]: `%${search}%` } },
                { users: { [Op.like]: `%${search}%` } },
                { location: { [Op.like]: `%${search}%` } },
                { mobile_number: { [Op.like]: `%${search}%` } },
                { sim_name: { [Op.like]: `%${search}%` } },
                { brand: { [Op.like]: `%${search}%` } },
                { model: { [Op.like]: `%${search}%` } }
            ];
        }

        const sortColumnMap = {
            createdAt: 'created_at',
            updatedAt: 'updated_at',
            assets_type: 'assets_type',
            assets_code: 'assets_code',
            department: 'department',
            users: 'users',
            location: 'location',
            mobile_number: 'mobile_number',
            sim_name: 'sim_name'
        };

        const normalizedSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
        const orderColumn = sortColumnMap[sortBy] || 'created_at';

        const { count, rows: HOassets } = await HOAssets.findAndCountAll({
            where,
            include: [
                {
                    model: NewUser,
                    as: 'assignedUser',
                    attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
                },
                {
                    model: Department,
                    as: 'departmentInfo',
                    attributes: ['id', 'name']
                },
                {
                    model: NewUser,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName', 'email']
                },
                {
                    model: Category,
                    as: 'category',
                    attributes: ['id', 'name']
                }
            ],
            limit: parsedLimit,
            offset,
            order: [[orderColumn, normalizedSortOrder]]
        });

        res.json({
            success: true,
            message: 'HO Assets retrieved successfully',
            data: {
                HOassets,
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

//update assets
router.put('/:id',
    auth,
    requireMinRole('manager'),
    commonValidations.id,
    [
        body('assets_type').optional().trim().isLength({ min: 2, max: 100 }),
        body('department')
            .optional()
            .isInt({ min: 1 })
            .withMessage('department must be a valid department id')
            .toInt(),
        body('assets_code').optional().trim().isLength({ min: 2, max: 200 }),
        body('model').optional().trim().isLength({ min: 1, max: 200 }),

        body('location').optional().trim().isLength({ min: 1, max: 200 }),
        body('brand').optional().trim().isLength({ min: 1, max: 200 }),
        body('status').optional().trim().isLength({ min: 1, max: 200 }),
        body('assigned_by').optional().trim().isLength({ min: 1, max: 200 }),
        body('assigned_to').optional().trim().isLength({ min: 1, max: 200 }),
        body('purchase_date')
            .optional()
            .matches(/^\d{4}-\d{2}-\d{2}$/)
            .withMessage('purchase_date must be yyyy-MM-dd'),
        body('purchase_cost').optional().trim().isLength({ min: 1, max: 200 }),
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
            department,
            assets_code,
            model,
            brand,
            mobile_number,
            sim_name,
            location,
            
            status,
            assigned_by,
            assigned_to,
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

        const hoAsset = await HOAssets.findByPk(id);

        if (!hoAsset) {
            return res.status(404).json({
                success: false,
                message: 'Asset not found'
            });
        }

        if (assets_type !== undefined) hoAsset.assets_type = assets_type;
        if (department !== undefined) hoAsset.department = department;
        if (assets_code !== undefined) hoAsset.assets_code = assets_code;
        if (model !== undefined) hoAsset.model = model;
        if (brand !== undefined) hoAsset.brand = brand;
        if (mobile_number !== undefined) hoAsset.mobile_number = mobile_number;
        if (sim_name !== undefined) hoAsset.sim_name = sim_name;
        if (assigned_to !== undefined) hoAsset.assigned_to = assigned_to;
        if (location !== undefined) hoAsset.location = location;
        if (status !== undefined) hoAsset.status = status;
        if (assigned_by !== undefined) hoAsset.assigned_by = assigned_by;
        if (purchase_date !== undefined) hoAsset.purchase_date = purchase_date;
        if (purchase_cost !== undefined) hoAsset.purchase_cost = purchase_cost;
        if (purchased_by !== undefined) hoAsset.purchased_by = purchased_by;
        if (vendor_supplier !== undefined) hoAsset.vendor_supplier = vendor_supplier;
        if (warranty_details !== undefined) hoAsset.warranty_details = warranty_details;
        if (warranty_start_date !== undefined) hoAsset.warranty_start_date = warranty_start_date;
        if (warranty_end_date !== undefined) hoAsset.warranty_end_date = warranty_end_date;

        Object.keys(req.body).forEach(key => {
            if (!['assets_document', 'billing_document', 'warranty_document'].includes(key)) {
                hoAsset[key] = req.body[key];
            }
        });

        // Update files correctly
        if (req.files?.assets_document?.[0]) {
            hoAsset.assets_document = `uploads/assets/${req.files.assets_document[0].filename}`;
        }
        if (req.files?.billing_document?.[0]) {
            hoAsset.billing_document = `uploads/assets/${req.files.billing_document[0].filename}`;
        }
        if (req.files?.warranty_document?.[0]) {
            hoAsset.warranty_document = `uploads/assets/${req.files.warranty_document[0].filename}`;
        }
        // ✅ CASE 1 — Warranty changed to NO
        if (warranty_details === "no" && hoAsset.warranty_end_date) {

            await AssetWarrantyHistory.create({
                asset_id: hoAsset.id,
                old_end_date: hoAsset.warranty_end_date,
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
                asset_id: hoAsset.id,
                old_end_date: old_warranty_end_date,
                new_end_date: new_warranty_end_date,
                change_type: warranty_change_type,
                difference_days: warranty_change_days,
                changed_by: req.user.id
            }, { transaction: t });
        }

        if (warranty_details === "No") {

            hoAsset.warranty_details = "No";
            hoAsset.warranty_start_date = null;
            hoAsset.warranty_end_date = null;
            hoAsset.warranty_change_type = null;
            hoAsset.warranty_change_days = null;

            await AssetWarrantyHistory.destroy({
                where: { asset_id: hoAsset.id },
                transaction: t
            });

        } else if (warranty_details === "Yes") {

            hoAsset.warranty_details = "Yes";

            if (warranty_start_date)
                hoAsset.warranty_start_date = warranty_start_date;

            if (warranty_end_date)
                hoAsset.warranty_end_date = warranty_end_date;

            // If extension or reduction
            if (warranty_change_type && warranty_change_days) {

                hoAsset.warranty_change_type = warranty_change_type;
                hoAsset.warranty_change_days = warranty_change_days;

                await AssetWarrantyHistory.create({
                    asset_id: hoAsset.id,
                    old_end_date: old_warranty_end_date,
                    new_end_date: warranty_end_date,
                    change_type: warranty_change_type,
                    difference_days: warranty_change_days,
                    changed_by: req.user.id
                }, { transaction: t });
            }
        }

        // ✅ Normal asset update
        await hoAsset.save({ transaction: t });
        await t.commit();

        const updatedAsset = await HOAssets.findByPk(id, {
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
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        const Hoasset = await HOAssets.findByPk(id);

        if (!Hoasset) {
            return res.status(404).json({
                success: false,
                message: 'HO Asset not found'
            });
        }

        // ✅ Delete file from uploads folder
        if (Hoasset.assets_document) {
            const filePath = path.join(
                __dirname,
                '..',          // from routes → backend
                Hoasset.assets_document // uploads/assets/filename
            );

            console.log("File path : ", filePath);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }

        await Hoasset.destroy();   // ✅ PERMANENT DELETE

        res.json({
            success: true,
            message: 'HO Asset deleted permanently'
        });
    })
);

module.exports = router;