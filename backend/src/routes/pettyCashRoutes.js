const express = require('express');
const router = express.Router();
const { createExpenseValidation } = require('../middleware/validation');
const Expense = require('../models/Expense');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const NewUser = require('../models/NewUser');
const Notification = require('../models/Notification');
const PettyCash = require('../models/PettyCash');

router.post(
    "/create",
    auth,
    asyncHandler(async (req, res) => {

        const {
            transactionType,
            amount,
            category,
            description,
            paidTo,
            date,
            remarks,
            receiptAttachment
        } = req.body;

        const typeMap = {
            opening_balance: "credit",
            replenishment: "credit",
            expense: "debit"
        };

        const type = typeMap[transactionType];

        if (!type) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction type"
            });
        }

        // Opening balance validation
        if (transactionType === "opening_balance") {

            const existing = await PettyCash.findOne({
                where: { transactionType: "opening_balance" }
            });

            if (existing) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Opening balance already exists. Use Replenishment to add funds."
                });
            }
        }

        const isAutoApproved =
            transactionType === "opening_balance" ||
            transactionType === "replenishment";

        // Logic for running balance
        // We find the last entry BY DATE and then BY ID to maintain chronological consistency
        const lastEntry = await PettyCash.findOne({
            order: [
                ["date", "DESC"],
                ["id", "DESC"]
            ]
        });

        let currentBalance = 0;
        if (lastEntry) {
            currentBalance = parseFloat(lastEntry.balance);
        }

        const newBalance = type === "credit" 
            ? currentBalance + parseFloat(amount) 
            : currentBalance - parseFloat(amount);

        const voucherNumber = await PettyCash.generateVoucherNumber();

        const entry = await PettyCash.create({
            voucherNumber,
            type,
            transactionType,
            amount: parseFloat(amount),
            balance: newBalance,

            category:
                category ||
                (transactionType === "opening_balance"
                    ? "opening_balance"
                    : transactionType === "replenishment"
                        ? "replenishment"
                        : category),

            description,
            paidTo,
            date: date || new Date(),
            remarks,
            receiptAttachment,

            createdBy: req.user.id,

            approvalStatus: isAutoApproved ? "approved" : "pending",
            approvedBy: isAutoApproved ? req.user.id : null,
            approvedAt: isAutoApproved ? new Date() : null
        });

        const populated = await PettyCash.findByPk(entry.id, {
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "firstName", "lastName", "email"]
                },
                {
                    model: NewUser,
                    as: "approver",
                    attributes: ["id", "firstName", "lastName", "email"]
                }
            ]
        });

        res.status(201).json({
            success: true,
            message: "Petty cash entry created successfully",
            data: populated
        });

    })
);


router.get(
    "/summary",
    auth,
    asyncHandler(async (req, res) => {

        const pettyCashEntries = await PettyCash.findAll();

        let totalCredits = 0;
        let totalDebits = 0;
        let currentBalance = 0;

        pettyCashEntries.forEach(entry => {

            const amount = parseFloat(entry.amount);

            if (entry.type === "credit") {
                totalCredits += amount;
                currentBalance += amount;
            } else {
                totalDebits += amount;
                currentBalance -= amount;
            }

        });

        // Category breakdown
        const categoryMap = {};

        pettyCashEntries
            .filter(e => e.type === "debit")
            .forEach(e => {

                const category = e.category || "Others";
                const amount = parseFloat(e.amount);

                categoryMap[category] =
                    (categoryMap[category] || 0) + amount;

            });

        const categoryBreakdown = Object.entries(categoryMap).map(
            ([category, amount]) => ({
                category,
                amount
            })
        );

        // Monthly trend for the current year
        const currentYear = new Date().getFullYear();
        const monthlyMap = {};
        
        // Initialize all 12 months
        for (let m = 0; m < 12; m++) {
            const key = `${currentYear}-${String(m + 1).padStart(2, "0")}`;
            monthlyMap[key] = { debit: 0, credit: 0, topup: 0, totalVolume: 0 };
        }

        pettyCashEntries.forEach(e => {
            const d = new Date(e.date);
            if (d.getFullYear() === currentYear) {
                const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                const amount = parseFloat(e.amount);
                
                if (e.type === "credit") {
                    if (e.transactionType === "replenishment") {
                        monthlyMap[key].topup += amount;
                    } else {
                        monthlyMap[key].credit += amount;
                    }
                } else {
                    monthlyMap[key].debit += amount;
                }
                // Calculate absolute volume (all movements)
                monthlyMap[key].totalVolume += amount;
            }
        });

        const monthlyTrend = Object.entries(monthlyMap)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([month, stats]) => ({
                month,
                debit: stats.debit,
                credit: stats.credit,
                topup: stats.topup,
                totalVolume: stats.totalVolume,
                profit: (stats.credit + stats.topup) - stats.debit
            }));

        // Weekly Overview (Last 7 days)
        const today = new Date();
        const last7Days = [];
        const moment = require('moment');
        for (let i = 6; i >= 0; i--) {
            const d = moment().subtract(i, 'days');
            const dateStr = d.format('YYYY-MM-DD');
            last7Days.push({ date: dateStr, day: d.format('ddd'), debit: 0, credit: 0, topup: 0 });
        }

        pettyCashEntries.forEach(e => {
            const dateStr = new Date(e.date).toISOString().split("T")[0];
            const dayObj = last7Days.find(d => d.date === dateStr);
            if (dayObj) {
                const amount = parseFloat(e.amount);
                if (e.type === "credit") {
                    if (e.transactionType === "replenishment") dayObj.topup += amount;
                    else dayObj.credit += amount;
                } else {
                    dayObj.debit += amount;
                }
            }
        });

        // Current Month Stats
        const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
        const currentMonthData = monthlyTrend.find(m => m.month === currentMonthKey) || { debit: 0, credit: 0, topup: 0 };

        res.status(200).json({
            success: true,
            summary: {
                currentBalance,
                totalCredits,
                totalDebits,
                transactionCount: pettyCashEntries.length,
                categoryBreakdown,
                monthlyTrend,
                weeklyTrend: last7Days,
                currentMonth: currentMonthData
            }
        });

    })
);


router.get(
    "/",
    auth,
    asyncHandler(async (req, res) => {

        const {
            page = 1,
            limit = 20,
            type,
            category,
            startDate,
            endDate,
            approvalStatus
        } = req.query;

        const { Op } = require("sequelize");

        let where = {};

        // Filters
        if (type) where.type = type;

        if (category) where.category = category;

        if (approvalStatus) where.approvalStatus = approvalStatus;

        if (startDate || endDate) {
            where.date = {};

            if (startDate) {
                where.date[Op.gte] = startDate; // Start of day by default
            }

            if (endDate) {
                where.date[Op.lte] = endDate + " 23:59:59"; // End of day
            }
        }

        const offset = (parseInt(page) - 1) * parseInt(limit);

        const { count, rows } = await PettyCash.findAndCountAll({
            where,
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "firstName", "lastName", "email"]
                },
                {
                    model: NewUser,
                    as: "approver",
                    attributes: ["id", "firstName", "lastName", "email"]
                }
            ],
            order: [["date", "DESC"]],
            limit: parseInt(limit),
            offset
        });

        res.status(200).json({
            success: true,
            count: rows.length,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)),
            entries: rows
        });

    })
);

router.get(
    "/:id",
    auth,
    asyncHandler(async (req, res) => {

        const entry = await PettyCash.findByPk(req.params.id, {
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "firstName", "lastName", "email"]
                },
                {
                    model: NewUser,
                    as: "approver",
                    attributes: ["id", "firstName", "lastName", "email"]
                }
            ]
        });

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Entry not found"
            });
        }

        res.status(200).json({
            success: true,
            entry
        });

    })
);

router.put(
    "/:id",
    auth,
    asyncHandler(async (req, res) => {

        const entry = await PettyCash.findByPk(req.params.id);

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Entry not found"
            });
        }

        // Prevent editing approved entry
        if (
            entry.approvalStatus === "approved" &&
            !["finance_head", "admin", "superadmin"].includes(req.user.role)
        ) {
            return res.status(403).json({
                success: false,
                message: "Cannot edit an approved entry"
            });
        }

        const allowedFields = [
            "amount",
            "category",
            "description",
            "paidTo",
            "date",
            "remarks",
            "receiptAttachment"
        ];

        const updateData = {};

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        });

        await entry.update(updateData);

        const updatedEntry = await PettyCash.findByPk(req.params.id, {
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "firstName", "lastName", "email"]
                },
                {
                    model: NewUser,
                    as: "approver",
                    attributes: ["id", "firstName", "lastName", "email"]
                }
            ]
        });

        res.status(200).json({
            success: true,
            message: "Petty cash entry updated successfully",
            entry: updatedEntry
        });

    })
);

router.delete(
    "/:id",
    auth,
    asyncHandler(async (req, res) => {

        const entry = await PettyCash.findByPk(req.params.id);

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Entry not found"
            });
        }

        await entry.destroy();

        res.status(200).json({
            success: true,
            message: "Entry deleted successfully"
        });

    })
);

router.post(
    "/approve/:id",
    auth,
    asyncHandler(async (req, res) => {

        const entry = await PettyCash.findByPk(req.params.id);

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Entry not found"
            });
        }

        if (entry.approvalStatus !== "pending") {
            return res.status(400).json({
                success: false,
                message: `Entry is already ${entry.approvalStatus}`
            });
        }

        await entry.update({
            approvalStatus: "approved",
            approvedBy: req.user.id,
            approvedAt: new Date()
        });

        const updatedEntry = await PettyCash.findByPk(req.params.id, {
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "firstName", "lastName", "email"]
                },
                {
                    model: NewUser,
                    as: "approver",
                    attributes: ["id", "firstName", "lastName", "email"]
                }
            ]
        });

        res.status(200).json({
            success: true,
            message: "Entry approved successfully",
            entry: updatedEntry
        });

    })
);

router.post(
    "/reject/:id",
    auth,
    asyncHandler(async (req, res) => {

        const entry = await PettyCash.findByPk(req.params.id);

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Entry not found"
            });
        }

        if (entry.approvalStatus !== "pending") {
            return res.status(400).json({
                success: false,
                message: `Entry is already ${entry.approvalStatus}`
            });
        }

        await entry.update({
            approvalStatus: "rejected",
            rejectionReason: req.body.reason || ""
        });

        const updatedEntry = await PettyCash.findByPk(req.params.id, {
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "firstName", "lastName", "email"]
                },
                {
                    model: NewUser,
                    as: "approver",
                    attributes: ["id", "firstName", "lastName", "email"]
                }
            ]
        });

        res.status(200).json({
            success: true,
            message: "Entry rejected successfully",
            entry: updatedEntry
        });

    })
);

router.post(
    "/recalculate-balances",
    auth,
    asyncHandler(async (req, res) => {
        // Only allow admins or CEOs to trigger a recalculation
        if (!['ADMIN', 'CEO'].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized to recalculate balances"
            });
        }

        // Fetch all entries in chronological order
        const entries = await PettyCash.findAll({
            order: [
                ["date", "ASC"],
                ["id", "ASC"]
            ]
        });

        let runningBalance = 0;
        const updates = [];

        for (const entry of entries) {
            const amt = parseFloat(entry.amount);
            if (entry.type === 'credit') {
                runningBalance += amt;
            } else {
                runningBalance -= amt;
            }

            // Store the update
            entry.balance = runningBalance;
            updates.push(entry.save());
        }

        await Promise.all(updates);

        res.status(200).json({
            success: true,
            message: `Successfully recalculated balances for ${entries.length} entries`,
            currentBalance: runningBalance
        });
    })
);

module.exports = router;
