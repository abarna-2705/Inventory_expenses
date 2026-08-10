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
const AssetAssignmentHistory = require('../models/HOAssetAssignmentHistory');
const HOAssetAssignmentHistory = require('../models/HOAssetAssignmentHistory');
const HOAssetRepairHistory = require('../models/HOAssetRepairHistory');
const { notifyUsers } = require('../services/notificationService');

// ═══════════════════════════════════════════════════════════════════════
//  NOTE ON DATA MODEL:
//  This file assumes HOAssetRepairHistory has the SAME extra columns that
//  AssetRepairHistory has (see assetRoutes.js). If your HOAssetRepairHistory
//  model/migration only has the "simple" fields (repair_status, repair_cost,
//  actual_return_date, expected_return_date, repair_vendor, repair_document,
//  remarks, created_by) you must add the following columns before this
//  workflow will work end‑to‑end:
//
//   created_by_role, manager_approved_by, manager_approved_at,
//   assigned_by_approved_by, assigned_by_approved_at, quotes (JSON),
//   admin_approved_by, admin_approved_at, approved_quote_index,
//   approved_quote_by, approved_quote_at, accounts_pre_approved_by,
//   accounts_pre_approved_at, invoice_document, invoice_uploaded_by,
//   invoice_uploaded_at, accounts_approved_by, accounts_approved_at,
//   rejected_by, rejected_by_name, rejected_reason, rejected_at,
//   accounts_rejected_by, accounts_rejected_at, accounts_rejected_reason,
//   accounts_returned_by, accounts_returned_at, accounts_returned_reason,
//   accounts_returned_by_name, asset_returned_to_user, asset_returned_note,
//   asset_returned_by, asset_returned_at, is_deleted, deleted_by, deleted_at
//
//  Also make sure the HOAssetRepairHistory ⇄ NewUser associations exist with
//  the aliases 'createdByUser' and 'rejectedByUser' (same as
//  AssetRepairHistory), so the GET routes below can include them.
// ═══════════════════════════════════════════════════════════════════════

// ─── Repair workflow helper functions (identical logic to assetRoutes.js) ──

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

router.get('/next-asset-code', auth, asyncHandler(async (req, res) => {
    try {
        const hoCodes = await HOAssets.findAll({ attributes: ['assets_code'], raw: true });

        let maxSuffix = 0;
        hoCodes.forEach(item => {
            if (item.assets_code && item.assets_code.startsWith('NMC_AST_EMP_')) {
                const match = item.assets_code.match(/(\d+)$/);
                if (match) {
                    const num = parseInt(match[1], 10);
                    if (num > maxSuffix) maxSuffix = num;
                }
            }
        });

        const nextId = maxSuffix + 1;
        const nextCode = `NMC_AST_EMP_${String(nextId).padStart(3, '0')}`;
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
        body('remarks').optional().trim(),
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
            remarks,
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
            remarks,
            status,
            assigned_to: users,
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
                },
                {
                    model: HOAssetAssignmentHistory,
                    as: 'assignmentHistory',
                    include: [
                        { model: NewUser, as: 'oldUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
                        { model: NewUser, as: 'newUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
                        { model: NewUser, as: 'changedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
                    ],
                    order: [['transferred_at', 'DESC']]
                },
                {
                    model: HOAssetRepairHistory,
                    as: 'repairHistory',
                    separate: true,
                    where: req.user.role === 'CEO' ? undefined : { is_deleted: false },
                    order: [['sent_date', 'DESC']],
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
    asyncHandler(async (req, res) => {
        const {
            page = 1,
            limit = 1000,
            search,
            sortBy = 'createdAt',
            sortOrder = 'DESC'
        } = req.query;

        const parsedLimit = Math.min(parseInt(limit, 10) || 1000, 5000);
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
                { remarks: { [Op.like]: `%${search}%` } },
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
                },
                {
                    model: HOAssetAssignmentHistory,
                    as: 'assignmentHistory',
                    include: [
                        { model: NewUser, as: 'oldUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
                        { model: NewUser, as: 'newUser', attributes: ['id', 'firstName', 'lastName', 'department'] },
                        { model: NewUser, as: 'changedByUser', attributes: ['id', 'firstName', 'lastName', 'department'] }
                    ],
                    order: [['transferred_at', 'DESC']]
                },
                {
                    model: HOAssetRepairHistory,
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

        const asset = await HOAssets.findByPk(id);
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

        const repair = await HOAssetRepairHistory.create({
            asset_id: id,
            asset_source: 'HOAssets',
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
                    entityType: 'HOAssetRepair',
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
    const repair = await HOAssetRepairHistory.findByPk(repairId);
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

        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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
        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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

    const repair = await HOAssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    repair.repair_status = 'Rejected';
    repair.rejected_by = req.user.id;
    repair.rejected_by_name = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();
    repair.rejected_reason = reason.trim();
    repair.rejected_at = new Date();
    await repair.save();

    const asset = await HOAssets.findByPk(id);
    const raisedByUser = await NewUser.findByPk(repair.created_by);
    if (raisedByUser) {
        try {
            await notifyUsers({
                users: [raisedByUser],
                type: 'ASSET_REPAIR_REJECTED',
                title: 'Repair Request Rejected',
                message: `Your repair request for asset ${asset?.assets_code || id} has been rejected by ${req.user.firstName || 'Manager'}. Reason: ${reason.trim()}`,
                entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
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
        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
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
            const asset = await HOAssets.findByPk(id);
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
            const asset = await HOAssets.findByPk(id);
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

        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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
//  REPAIR WORKFLOW — Accounts Manager Pre-Approves (before invoice)
// ═══════════════════════════════════════════════════════════════════════
router.put('/:id/repair/:repairId/accounts-pre-approve', auth, requireMinRole('manager'),
    asyncHandler(async (req, res) => {
        const { id, repairId } = req.params;

        const dept = (req.user.department || '').toLowerCase();
        const isAccountsManager = req.user.role === 'MANAGER' && (dept.includes('account') || dept.includes('finance'));
        if (!isAccountsManager) {
            return res.status(403).json({ success: false, message: 'Only the Accounts/Finance Manager can pre-approve at this stage.' });
        }

        const repair = await HOAssetRepairHistory.findByPk(repairId);
        if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });
        if (repair.repair_status !== 'Accounts Pre-Approval') {
            return res.status(400).json({ success: false, message: 'Repair is not at Accounts Pre-Approval stage.' });
        }

        repair.accounts_pre_approved_by = req.user.id;
        repair.accounts_pre_approved_at = new Date();
        repair.repair_status = 'Invoice Pending';
        await repair.save();

        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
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
        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
        if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });
        if (repair.repair_status !== 'Accounts Final Approval') {
            return res.status(400).json({ success: false, message: 'Repair is not at Accounts Final Approval stage.' });
        }

        repair.accounts_approved_by = req.user.id;
        repair.accounts_approved_at = new Date();
        repair.repair_status = 'Pending Return';
        await repair.save();

        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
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

        const asset = await HOAssets.findByPk(id);
        const raisedByUser = await NewUser.findByPk(repair.created_by);
        if (raisedByUser) {
            try {
                await notifyUsers({
                    users: [raisedByUser],
                    type: 'ASSET_REPAIR_REJECTED',
                    title: 'Repair Request Rejected',
                    message: `Your repair request for asset ${asset?.assets_code || id} has been rejected by Accounts Manager. Reason: ${reason.trim()}`,
                    entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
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

        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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

        const repair = await HOAssetRepairHistory.findByPk(repairId);
        if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

        repair.asset_returned_to_user = asset_returned_to_user === true || asset_returned_to_user === 'true';
        repair.asset_returned_note = asset_returned_note || null;
        repair.asset_returned_by = req.user.id;
        repair.asset_returned_at = new Date();
        repair.repair_status = 'Returned';
        await repair.save();

        // Update asset status: returned to user → Assigned, kept in store → Available
        const asset = await HOAssets.findByPk(id);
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
                    entityType: 'HOAssetRepair',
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
//  REPAIR WORKFLOW — Soft delete (creator only) / Hard delete (CEO only)
// ═══════════════════════════════════════════════════════════════════════
router.delete('/:id/repair/:repairId/soft-delete', auth, asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;
    const repair = await HOAssetRepairHistory.findByPk(repairId);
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
    const stillActiveRepair = await HOAssetRepairHistory.findOne({
        where: {
            asset_id: id,
            is_deleted: false,
            repair_status: { [Op.notIn]: ['Returned', 'Unrepairable', 'Rejected'] }
        }
    });
    if (!stillActiveRepair) {
        const asset = await HOAssets.findByPk(id);
        if (asset && asset.status === 'In Repair') {
            asset.status = 'Available';
            await asset.save();
        }
    }

    res.json({ success: true, message: 'Repair request removed from your view.' });
}));

router.delete('/:id/repair/:repairId', auth, requireMinRole('ceo'), asyncHandler(async (req, res) => {
    const { id, repairId } = req.params;
    const repair = await HOAssetRepairHistory.findByPk(repairId);
    if (!repair) return res.status(404).json({ success: false, message: 'Repair record not found' });

    await repair.destroy();

    // ✅ Reset asset status if no other active (non-final) repair remains
    const stillActiveRepair = await HOAssetRepairHistory.findOne({
        where: { asset_id: id, repair_status: { [require('sequelize').Op.notIn]: ['Returned', 'Unrepairable', 'Rejected'] } }
    });
    if (!stillActiveRepair) {
        const asset = await HOAssets.findByPk(id);
        if (asset && asset.status === 'In Repair') {
            asset.status = 'Available'; // or 'Assigned' if you'd rather default to that
            await asset.save();
        }
    }

    res.json({ success: true, message: 'Repair request permanently deleted.' });
}));


//update assets
router.put('/:id',
    auth,
    requireMinRole('manager', 'ceo', 'admin', 'staff'),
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
        body('remarks').optional().trim().isLength({ min: 1, max: 200 }),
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
        const { old_assigned_to } = req.body;

        const {
            assets_type,
            department,
            assets_code,
            model,
            brand,
            remarks,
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
        if (remarks !== undefined) hoAsset.remarks = remarks;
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

        // ✅ Track Assignment Transfer (Person A -> Person B)
        if (assigned_to && old_assigned_to && String(assigned_to) !== String(old_assigned_to)) {
            if (req.user.role === 'STAFF') {
                await t.rollback();
                return res.status(403).json({ success: false, message: 'Staff are not authorized to perform user transfers.' });
            }
            await HOAssetAssignmentHistory.create({
                asset_id: hoAsset.id,
                asset_source: 'HOAssets',
                old_assigned_to: old_assigned_to,
                new_assigned_to: assigned_to,
                changed_by: req.user.id,
                remarks: req.body.transfer_remarks || null
            }, { transaction: t });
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