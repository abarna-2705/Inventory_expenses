const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const NewUser = require('../models/NewUser');
const { Op, fn, col, literal } = require('sequelize');
const { sequelize: db } = require('../config/database');
const ExtractedExpense = require('../models/ExtractedExpense');
const AdvanceRequest = require('../models/AdvanceRequest');

const DIALECT = db.getDialect();
const isSqlite = DIALECT === 'sqlite';

const monthExpression = (column) => {
    if (isSqlite) {
        return fn('strftime', '%Y-%m', col(column));
    }
    return fn('DATE_FORMAT', col(column), '%Y-%m');
};

const getQueryUserIds = async (req, managerMode, adminMode) => {
    const isManagerMode = managerMode === "true";
    const isAdminMode = adminMode === "true";
    const role = req.user.role ? req.user.role.toUpperCase() : "";

    // Highest privileges
    if (["SUPERADMIN", "CEO", "ADMIN", "MANAGER", "ACCOUNTS"].includes(role) || req.user.department === "Accounts") {
        if (isAdminMode || role === "CEO" || role === "ADMIN" || req.user.department === "Accounts") return null;
    }

    if (role === "ADMIN") {
        if (isAdminMode) return null;
        const team = await NewUser.findAll({
            where: { managerId: req.user.id },
            attributes: ["id"]
        });
        return [...team.map(u => u.id), req.user.id];
    }

    if (role === "MANAGER") {
        if (isManagerMode) {
            const team = await NewUser.findAll({
                where: { managerId: req.user.id },
                attributes: ["id"]
            });
            return [...team.map(u => u.id), req.user.id];
        }
        return [req.user.id];
    }

    return [req.user.id];
};

router.get(
    "/analytics",
    auth,
    asyncHandler(async (req, res) => {
        const { managerMode, adminMode } = req.query;

        const userIds = await getQueryUserIds(req, managerMode, adminMode);

        let where = { isDeleted: false };
        if (userIds !== null) {
            where.createdBy = { [Op.in]: userIds };
        }

        try {
            // Summary stats
            const stats = await ExtractedExpense.findAll({
                where,
                attributes: [
                    [fn('COUNT', col('id')), 'totalExpenses'],
                    [fn('SUM', col('total_amount')), 'totalAmount'],
                    [
                        fn('SUM', literal("CASE WHEN status IN ('pending_manager','pending_finance','pending_ceo','pending_payment') THEN 1 ELSE 0 END")),
                        'pendingCount'
                    ],
                    [
                        fn('SUM', literal("CASE WHEN status = 'approved' THEN 1 ELSE 0 END")),
                        'approvedCount'
                    ],
                    [
                        fn('SUM', literal("CASE WHEN status IN ('rejected','on_hold','onHold') THEN 1 ELSE 0 END")),
                        'rejectedCount'
                    ],
                    [
                        fn('SUM', literal("CASE WHEN status = 'approved' THEN total_amount ELSE 0 END")),
                        'approvedAmount'
                    ],
                    [
                        fn('SUM', literal("CASE WHEN status IN ('pending_manager','pending_finance','pending_ceo','pending_payment') THEN total_amount ELSE 0 END")),
                        'pendingAmount'
                    ]
                ],
                raw: true
            });

            const summary = stats[0] || {};
            // Convert strings to numbers
            Object.keys(summary).forEach(key => {
                summary[key] = Number(summary[key] || 0);
            });
            summary.onHoldCount = summary.rejectedCount;
            // Add averageAmount
            summary.averageAmount = summary.totalExpenses > 0 ? summary.totalAmount / summary.totalExpenses : 0;

            // Monthly Trend (last 6 months)
            const sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

            const trendData = await ExtractedExpense.findAll({
                where: {
                    ...where,
                    created_at: { [Op.gte]: sixMonthsAgo }
                },
                attributes: [
                    [monthExpression('created_at'), 'period'],
                    [fn('COUNT', col('id')), 'count'],
                    [fn('SUM', col('total_amount')), 'totalAmount']
                ],
                group: ['period'],
                order: [['period', 'ASC']],
                raw: true
            });

            const monthlyTrend = trendData.map(item => {
                const parts = item.period.split('-');
                return {
                    year: parseInt(parts[0]),
                    month: parseInt(parts[1]),
                    count: Number(item.count || 0),
                    totalAmount: Number(item.totalAmount || 0)
                };
            });

            // Category Breakdown
            const categoryStats = await ExtractedExpense.findAll({
                where,
                attributes: [
                    [fn('COALESCE', col('category'), 'Uncategorized'), '_id'],
                    [fn('SUM', col('total_amount')), 'totalAmount'],
                    [fn('COUNT', col('id')), 'count']
                ],
                group: [fn('COALESCE', col('category'), 'Uncategorized')],
                order: [[literal('totalAmount'), 'DESC']],
                raw: true
            });

            const categoryBreakdown = categoryStats.map(item => ({
                _id: item._id || 'Uncategorized',
                totalAmount: Number(item.totalAmount || 0),
                count: Number(item.count || 0)
            }));

            res.status(200).json({
                success: true,
                analytics: {
                    summary,
                    monthlyTrend,
                    categoryBreakdown
                }
            });

        } catch (error) {
            console.error("Dashboard Analytics Error:", error);
            res.status(500).json({
                success: false,
                message: "Error fetching analytics",
                error: error.message
            });
        }
    })
);

router.get(
    "/advance-request-monthly",
    auth,
    asyncHandler(async (req, res) => {
        const { managerMode, adminMode } = req.query;

        const userIds = await getQueryUserIds(req, managerMode, adminMode);

        let where = {
            isDeleted: false,
            status: 'approved',
            totalAmount: { [Op.gt]: 0 },
        };
        if (userIds !== null) {
            where.userId = { [Op.in]: userIds };
        }

        // Last 12 months
        const twelveMonthsAgo = new Date();
        twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
        twelveMonthsAgo.setDate(1);
        twelveMonthsAgo.setHours(0, 0, 0, 0);

        where.created_at = { [Op.gte]: twelveMonthsAgo };

        try {
            const rows = await AdvanceRequest.findAll({
                where,
                attributes: [
                    [monthExpression('created_at'), 'period'],
                    [fn('COUNT', col('id')), 'count'],
                    [fn('SUM', col('total_amount')), 'advanceAmount'],
                    [fn('SUM', col('total_amount')), 'totalAmount'],
                ],
                group: ['period'],
                order: [['period', 'ASC']],
                raw: true,
            });

            const monthlyData = rows.map(item => {
                const parts = item.period.split('-');
                return {
                    year: parseInt(parts[0]),
                    month: parseInt(parts[1]),
                    count: Number(item.count || 0),
                    advanceAmount: Number(item.advanceAmount || 0),
                    totalAmount: Number(item.totalAmount || 0),
                };
            });

            const totalAdvanceAmount = monthlyData.reduce((sum, r) => sum + r.advanceAmount, 0);
            const totalCount = monthlyData.reduce((sum, r) => sum + r.count, 0);

            res.status(200).json({
                success: true,
                monthlyData,
                totalAdvanceAmount,
                totalCount,
            });
        } catch (error) {
            console.error("Advance Request Monthly Error:", error);
            res.status(500).json({
                success: false,
                message: "Error fetching advance request monthly data",
                error: error.message,
            });
        }
    })
);

router.get(
    "/advance-analytics",
    auth,
    asyncHandler(async (req, res) => {
        const { managerMode, adminMode } = req.query;
        const userIds = await getQueryUserIds(req, managerMode, adminMode);

        const currentYear = new Date().getFullYear();
        let where = {
            isDeleted: false,
            status: 'approved',
            [Op.or]: [
                { startDate: { [Op.gte]: new Date(`${currentYear}-01-01`) } },
                { created_at: { [Op.gte]: new Date(`${currentYear}-01-01`) } }
            ]
        };
        if (userIds !== null) {
            where.userId = { [Op.in]: userIds };
        }

        const requests = await AdvanceRequest.findAll({
            where,
            include: [{
                model: NewUser,
                as: 'requester',
                attributes: ['id', 'firstName', 'lastName']
            }],
            order: [['created_at', 'ASC']],
        });

        // Process data for charts
        const monthlyUserTrend = {}; // { 'YYYY-MM': { 'User Name': { amount: 0, count: 0 } } }
        const categoryDistribution = {}; // { 'User Name': { 'Category': amount } }

        requests.forEach(req => {
            // Group by startDate (Trip Date) as requested by user, fallback to created_at
            const date = new Date(req.startDate || req.created_at);
            const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const userName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
            const amount = parseFloat(req.totalAmount) || 0;

            // Trend
            if (!monthlyUserTrend[period]) monthlyUserTrend[period] = {};
            if (!monthlyUserTrend[period][userName]) monthlyUserTrend[period][userName] = { amount: 0, count: 0 };
            monthlyUserTrend[period][userName].amount += amount;
            monthlyUserTrend[period][userName].count += 1;

            // Category (Purpose)
            if (!categoryDistribution[userName]) categoryDistribution[userName] = {};
            
            let purposeLines = [];
            try {
                purposeLines = typeof req.purposeLines === 'string' ? JSON.parse(req.purposeLines) : (req.purposeLines || []);
            } catch (e) {
                purposeLines = [];
            }
            
            if (Array.isArray(purposeLines)) {
                purposeLines.forEach(line => {
                    const category = line.purpose || 'Other';
                    const lineAmount = parseFloat(line.amount) || 0;
                    categoryDistribution[userName][category] = (categoryDistribution[userName][category] || 0) + lineAmount;
                });
            }
        });

        res.status(200).json({
            success: true,
            data: {
                monthlyUserTrend,
                categoryDistribution
            }
        });
    })
);

router.get(
    "/travel-analytics",
    auth,
    asyncHandler(async (req, res) => {
        const { managerMode, adminMode } = req.query;
        const userIds = await getQueryUserIds(req, managerMode, adminMode);

        const currentYear = new Date().getFullYear();
        let where = {
            isDeleted: false,
            status: 'approved',
            [Op.or]: [
                { startDate: { [Op.gte]: new Date(`${currentYear}-01-01`) } },
                { created_at: { [Op.gte]: new Date(`${currentYear}-01-01`) } }
            ]
        };
        if (userIds !== null) {
            where.userId = { [Op.in]: userIds };
        }

        const requests = await require('../models/TravelRequest').findAll({
            where,
            include: [{
                model: NewUser,
                as: 'requester',
                attributes: ['id', 'firstName', 'lastName']
            }],
            order: [['created_at', 'ASC']],
        });

        // Process data for charts
        const monthlyUserTrend = {}; // { 'YYYY-MM': { 'User Name': { amount: 0, count: 0 } } }
        const categoryDistribution = {}; // { 'User Name': { 'Category': amount } }

        requests.forEach(req => {
            // Group by startDate (Trip Date) fallback to created_at
            const date = new Date(req.startDate || req.created_at);
            const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const userName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
            const amount = parseFloat(req.totalAmount) || 0;

            // Trend
            if (!monthlyUserTrend[period]) monthlyUserTrend[period] = {};
            if (!monthlyUserTrend[period][userName]) monthlyUserTrend[period][userName] = { amount: 0, count: 0 };
            monthlyUserTrend[period][userName].amount += amount;
            monthlyUserTrend[period][userName].count += 1;

            // Category Distribution
            if (!categoryDistribution[userName]) categoryDistribution[userName] = {};
            
            let lineItems = [];
            try {
                lineItems = typeof req.lineItems === 'string' ? JSON.parse(req.lineItems) : (req.lineItems || []);
            } catch (e) {
                lineItems = [];
            }
            
            if (Array.isArray(lineItems)) {
                lineItems.forEach(line => {
                    const category = line.category || 'Other';
                    const lineAmount = parseFloat(line.amount) || 0;
                    categoryDistribution[userName][category] = (categoryDistribution[userName][category] || 0) + lineAmount;
                });
            }
        });

        res.status(200).json({
            success: true,
            data: {
                monthlyUserTrend,
                categoryDistribution
            }
        });
    })
);

router.get(
    "/accommodation-analytics",
    auth,
    asyncHandler(async (req, res) => {
        const { managerMode, adminMode } = req.query;
        const userIds = await getQueryUserIds(req, managerMode, adminMode);

        const currentYear = new Date().getFullYear();
        let where = {
            isDeleted: false,
        };
        
        // Filter by current year
        where[Op.or] = [
            { startDate: { [Op.gte]: new Date(`${currentYear}-01-01`) } },
            { created_at: { [Op.gte]: new Date(`${currentYear}-01-01`) } }
        ];

        if (userIds !== null) {
            where.userId = { [Op.in]: userIds };
        }

        const requests = await require('../models/AccommodationRequest').findAll({
            where,
            include: [{
                model: NewUser,
                as: 'requester',
                attributes: ['id', 'firstName', 'lastName']
            }],
            order: [['created_at', 'ASC']],
        });

        // Process data for charts
        const monthlyUserTrend = {}; // { 'YYYY-MM': { 'User Name': { amount: 0, count: 0 } } }
        const statusDistribution = {}; // { 'User Name': { 'Status': amount } }

        requests.forEach(req => {
            const userName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
            const amount = parseFloat(req.totalAmount) || 0;
            const status = req.status || 'draft';

            // Trend (Only for Approved/Confirmed)
            if (status === 'approved' || status === 'confirmed') {
                const date = new Date(req.startDate || req.created_at);
                const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                
                if (!monthlyUserTrend[period]) monthlyUserTrend[period] = {};
                if (!monthlyUserTrend[period][userName]) monthlyUserTrend[period][userName] = { amount: 0, count: 0 };
                monthlyUserTrend[period][userName].amount += amount;
                monthlyUserTrend[period][userName].count += 1;
            }

            // Status Distribution (All statuses as requested)
            if (!statusDistribution[userName]) statusDistribution[userName] = {};
            
            // Normalize status for display
            let statusLabel = 'Other';
            if (status === 'approved' || status === 'confirmed') statusLabel = 'Approved';
            else if (status.includes('pending')) statusLabel = 'Pending';
            else if (status === 'rejected') statusLabel = 'Rejected';
            else if (status === 'returned') statusLabel = 'Returned';
            else if (status === 'draft') statusLabel = 'Draft';

            statusDistribution[userName][statusLabel] = (statusDistribution[userName][statusLabel] || 0) + amount;
        });

        res.status(200).json({
            success: true,
            data: {
                monthlyUserTrend,
                statusDistribution
            }
        });
    })
);

router.get(
    "/recent-activities",
    auth,
    asyncHandler(async (req, res) => {
        const userIds = await getQueryUserIds(req, req.query.managerMode, req.query.adminMode);
        const limit = parseInt(req.query.limit) || 10;

        let where = { isDeleted: false };
        if (userIds !== null) {
            where.createdBy = { [Op.in]: userIds };
        }

        const activities = await ExtractedExpense.findAll({
            where,
            include: [{
                model: NewUser,
                as: 'creator',
                attributes: ['id', 'firstName', 'lastName', 'email', 'department']
            }],
            order: [['updated_at', 'DESC']],
            limit: limit
        });

        const formattedActivities = activities.map(r => ({
            id: String(r.id),
            title: r.tripPurpose || r.merchant || 'Expense',
            status: r.status,
            totalAmount: Number(r.totalClaim ?? r.totalAmount ?? 0),
            startDate: r.startDate,
            endDate: r.endDate,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
            userId: {
                id: String(r.creator?.id),
                name: r.creator ? `${r.creator.firstName} ${r.creator.lastName}` : 'Unknown',
                email: r.creator?.email,
                department: r.creator?.department
            }
        }));

        res.status(200).json({
            success: true,
            activities: formattedActivities
        });
    })
);

router.get(
    "/stage-counts",
    auth,
    asyncHandler(async (req, res) => {
        // Auth: required (CEO/ADMIN/Finance(Accounts) only)
        const role = req.user.role ? req.user.role.toUpperCase() : "";
        const isFinance = req.user.department === 'Accounts';
        if (!["CEO", "ADMIN"].includes(role) && !isFinance) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        const stages = [
            'pending_manager', 'pending_finance',
            'pending_ceo', 'pending_payment'
        ];

        const counts = await ExtractedExpense.findAll({
            where: {
                isDeleted: false,
                status: { [Op.in]: stages }
            },
            attributes: [
                'status',
                [fn('COUNT', col('id')), 'count'],
                [fn('SUM', col('total_amount')), 'totalAmount']
            ],
            group: ['status'],
            raw: true
        });

        // Initialize with zeros
        const result = {
            total_in_pipeline: { count: 0, totalAmount: 0 }
        };
        stages.forEach(s => {
            result[s] = { count: 0, totalAmount: 0 };
        });

        counts.forEach(c => {
            result[c.status] = {
                count: Number(c.count || 0),
                totalAmount: Number(c.totalAmount || 0)
            };
            result.total_in_pipeline.count += Number(c.count || 0);
            result.total_in_pipeline.totalAmount += Number(c.totalAmount || 0);
        });

        res.status(200).json({ success: true, ...result });
    })
);

router.get(
    "/by-department",
    auth,
    asyncHandler(async (req, res) => {
        // Auth: required (CEO/ADMIN only)
        const role = req.user.role ? req.user.role.toUpperCase() : "";
        if (!["CEO", "ADMIN"].includes(role)) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        const deptStats = await ExtractedExpense.findAll({
            where: {
                isDeleted: false,
                status: { [Op.in]: ['approved', 'pending_payment'] }
            },
            include: [{
                model: NewUser,
                as: 'creator',
                attributes: ['department']
            }],
            attributes: [
                [col('creator.department'), 'department'],
                [fn('SUM', col('total_amount')), 'totalAmount'],
                [fn('COUNT', col('ExtractedExpense.id')), 'count'],
                [fn('AVG', col('total_amount')), 'avgAmount']
            ],
            group: [col('creator.department')],
            order: [[literal('totalAmount'), 'DESC']],
            raw: true
        });

        const formatted = deptStats.map(d => ({
            department: d['department'] || 'General',
            totalAmount: Number(d.totalAmount || 0),
            count: Number(d.count || 0),
            avgAmount: Number(d.avgAmount || 0)
        }));

        res.status(200).json({ success: true, data: formatted });
    })
);

router.get(
    "/top-spenders",
    auth,
    asyncHandler(async (req, res) => {
        // Auth: required (CEO/ADMIN only)
        const role = req.user.role ? req.user.role.toUpperCase() : "";
        if (!["CEO", "ADMIN"].includes(role)) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        const limit = parseInt(req.query.limit) || 5;

        const spenders = await ExtractedExpense.findAll({
            where: {
                isDeleted: false,
                status: { [Op.notIn]: ['draft', 'rejected'] }
            },
            include: [{
                model: NewUser,
                as: 'creator',
                attributes: ['id', 'firstName', 'lastName', 'email', 'department']
            }],
            attributes: [
                'createdBy',
                [fn('SUM', col('total_amount')), 'totalAmount'],
                [fn('COUNT', col('ExtractedExpense.id')), 'count'],
                [fn('AVG', col('total_amount')), 'avgAmount']
            ],
            group: ['createdBy', 'creator.id'],
            order: [[literal('totalAmount'), 'DESC']],
            limit: limit,
            raw: true
        });

        const formatted = spenders.map(s => ({
            userId: s.createdBy,
            name: `${s['creator.firstName']} ${s['creator.lastName']}`,
            email: s['creator.email'],
            department: s['creator.department'],
            expenseCount: Number(s.count || 0),
            totalAmount: Number(s.totalAmount || 0),
            avgAmount: Number(s.avgAmount || 0)
        }));

        res.status(200).json({ success: true, data: formatted });
    })
);

module.exports = router;
