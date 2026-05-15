const express = require('express');
const router = express.Router();
const { RenewalPlan, Asset, HOAssets, NewUser, ExtractedExpense } = require('../models');
const { Category } = require('../models/Inventory');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const { Op } = require('sequelize');
const upload = require('../utils/expensesUpload');

// Get all eligible assets for renewal (SIM Card and WIFI Router)
router.get('/eligible-assets', auth, asyncHandler(async (req, res) => {
    const { planType } = req.query;
    const isWifi = planType === 'Wifi Router';

    const assetWhere = {
        [Op.or]: [
            { mobile_number: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] } },
            { assets_code: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] } }
        ]
    };

    // If not wifi, only show assets assigned to the current user
    if (!isWifi) {
        assetWhere.assigned_to = req.user.id;
    }

    const categoryWhere = {
        name: {
            [Op.or]: [
                { [Op.like]: '%SIM%' },
                { [Op.like]: '%WIFI%' }
            ]
        }
    };

    // Fetch from Regular Assets
    const regularAssets = await Asset.findAll({
        where: assetWhere,
        include: [{
            model: Category,
            as: 'category',
            where: categoryWhere
        }, {
            model: NewUser,
            as: 'assignedUser',
            attributes: ['id', 'firstName', 'lastName']
        }]
    });

    // Fetch from HO Assets
    const hoAssets = await HOAssets.findAll({
        where: assetWhere,
        include: [{
            model: Category,
            as: 'category',
            where: categoryWhere
        }, {
            model: NewUser,
            as: 'assignedUser',
            attributes: ['id', 'firstName', 'lastName']
        }]
    });

    const combined = [
        ...regularAssets.map(a => ({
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
            assigned_to: a.assignedUser ? `${a.assignedUser.firstName} ${a.assignedUser.lastName}` : 'Unassigned',
            location: a.station_name ? `${a.station_name} (${a.station_code})` : a.location
        })),
        ...hoAssets.map(a => ({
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
            source: 'HOAssets',
            assigned_to: a.assignedUser ? `${a.assignedUser.firstName} ${a.assignedUser.lastName}` : 'Unassigned',
            location: a.location
        }))
    ];

    res.json({
        success: true,
        data: combined
    });
}));

// Get all renewal plans
router.get('/', auth, asyncHandler(async (req, res) => {
    const plans = await RenewalPlan.findAll({
        include: [
            {
                model: Asset,
                as: 'asset',
                include: [{
                    model: NewUser,
                    as: 'assignedUser',
                    attributes: ['firstName', 'lastName']
                }]
            },
            {
                model: HOAssets,
                as: 'hoAsset',
                include: [{
                    model: NewUser,
                    as: 'assignedUser',
                    attributes: ['firstName', 'lastName']
                }]
            }
        ],
        order: [['created_at', 'DESC']]
    });

    // Format data to include assigned_to name and location details
    const formattedPlans = plans.map(plan => {
        let assignedTo = 'N/A';
        let stationName = null;
        let state = null;
        let division = null;
        let department = null;

        if (plan.asset?.assignedUser) {
            assignedTo = `${plan.asset.assignedUser.firstName} ${plan.asset.assignedUser.lastName}`;
        } else if (plan.hoAsset?.assignedUser) {
            assignedTo = `${plan.hoAsset.assignedUser.firstName} ${plan.hoAsset.assignedUser.lastName}`;
        }

        // Station info from Asset table
        if (plan.asset) {
            stationName = plan.asset.station_name || null;
            state = plan.asset.state || null;
            division = plan.asset.division || null;
        }

        // Department info from HOAssets table
        if (plan.hoAsset) {
            department = plan.hoAsset.department || null;
        }

        return {
            ...plan.toJSON(),
            assigned_to_name: assignedTo,
            station_name: stationName,
            state,
            division,
            department
        };
    });

    res.json({
        success: true,
        data: formattedPlans
    });
}));

// Get single renewal plan
router.get('/:id', auth, asyncHandler(async (req, res) => {
    const plan = await RenewalPlan.findByPk(req.params.id, {
        include: ['asset', 'hoAsset']
    });
    if (!plan) {
        return res.status(404).json({
            success: false,
            message: 'Renewal plan not found'
        });
    }
    res.json({
        success: true,
        data: plan
    });
}));

// Create renewal plan (as an ExtractedExpense)
router.post('/', auth, upload.single('bill_document'), asyncHandler(async (req, res) => {
    const { category, date, total_amount, renewal_data, wifi_plan } = req.body;
    const isWifi = category === 'Wifi Router' || !!wifi_plan;
    const file = req.file;

    if (!file) {
        return res.status(400).json({ success: false, message: 'Recharge bill is mandatory' });
    }

    // Determine status based on role/department hierarchy
    const role = req.user.role;
    const dept = req.user.department;
    let normalizedStatus = 'pending_manager';

    if (role === 'CEO' || role === 'ADMIN') {
        normalizedStatus = 'pending_payment';
    } else if (role === 'MANAGER') {
        if (dept === 'Accounts' || dept === 'Sales') {
            normalizedStatus = 'pending_ceo';
        } else {
            normalizedStatus = 'pending_finance';
        }
    } else {
        normalizedStatus = 'pending_manager';
    }

    const expense = await ExtractedExpense.create({
        createdBy: req.user.id,
        category: category || 'Mobile SIM',
        merchant: isWifi ? 'ISP Provider' : 'Mobile Network',
        date: date || new Date().toISOString().split('T')[0],
        totalAmount: parseFloat(total_amount) || 0,
        renewal_data: renewal_data ? (typeof renewal_data === 'string' ? JSON.parse(renewal_data) : renewal_data) : null,
        wifi_plan: wifi_plan ? (typeof wifi_plan === 'string' ? JSON.parse(wifi_plan) : wifi_plan) : null,
        imagePath: `/uploads/expensesFile/${file.filename}`,
        status: normalizedStatus,
        tripPurpose: req.body.tripPurpose || (isWifi ? 'Wifi Router Plan' : 'Mobile Recharge')
    });

    res.status(201).json({
        success: true,
        message: 'Renewal expense submitted successfully',
        data: expense
    });
}));

// Update renewal plan
router.put('/:id', auth, asyncHandler(async (req, res) => {
    const plan = await RenewalPlan.findByPk(req.params.id);
    if (!plan) {
        return res.status(404).json({
            success: false,
            message: 'Renewal plan not found'
        });
    }

    const { asset_id, asset_source, ...otherData } = req.body;
    let finalData = { ...otherData };

    if (asset_source) {
        finalData.asset_source = asset_source;
        if (asset_source === 'HOAssets') {
            finalData.ho_asset_id = asset_id;
            finalData.asset_id = null;
        } else {
            finalData.asset_id = asset_id;
            finalData.ho_asset_id = null;
        }
    }

    await plan.update(finalData);
    res.json({
        success: true,
        data: plan
    });
}));

// Delete renewal plan
router.delete('/:id', auth, asyncHandler(async (req, res) => {
    const plan = await RenewalPlan.findByPk(req.params.id);
    if (!plan) {
        return res.status(404).json({
            success: false,
            message: 'Renewal plan not found'
        });
    }
    await plan.destroy();
    res.json({
        success: true,
        message: 'Renewal plan deleted successfully'
    });
}));

module.exports = router;
