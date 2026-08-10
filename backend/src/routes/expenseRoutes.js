const express = require('express');
const { Op, Sequelize } = require('sequelize');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { createExpenseValidation } = require('../middleware/validation');
const Expense = require('../models/Expense');
const ExtractedExpense = require('../models/ExtractedExpense');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const NewUser = require('../models/NewUser');
const Notification = require('../models/Notification');
const upload = require('../utils/expensesUpload');
const courierBillUploads = require('../utils/courierBillUploads');
const { sendEmail } = require('../utils/emailService');
const { requiresCeoApproval } = require('../services/approvalFlowSettingsService');
const AdvanceRequest = require('../models/AdvanceRequest');
const TravelRequest = require('../models/TravelRequest');
const AccommodationRequest = require('../models/AccommodationRequest');
const MakeMyTripAccountDetail = require('../models/MakeMyTripAccountDetail');
const { sequelize } = require('../config/database');
const { sendPushNotification } = require('../services/fcmService');

/**
 * Utility to notify key stakeholders (CEO, Accounts Manager, Accounts Staff) 
 * and optionally the creator's manager for any major expense action.
 */
const notifyStakeholders = async (expense, actionTitle, actionMessage, creator) => {
    try {
        // CEO and ADMINs
        const ceos = await NewUser.findAll({ where: { role: { [Op.in]: ['CEO', 'ADMIN'] } } });

        // Accounts Manager (Finance Head)
        const accountsManagers = await NewUser.findAll({ where: { department: 'Accounts', role: 'MANAGER' } });

        // Accounts Staff (Finance Staff)
        const accountsStaff = await NewUser.findAll({ where: { department: 'Accounts', role: 'STAFF' } });

        let allRecipients = [...ceos, ...accountsManagers, ...accountsStaff];

        // If creator is STAFF, also notify their department manager
        if (creator && creator.role === 'STAFF' && creator.managerId) {
            const deptManager = await NewUser.findByPk(creator.managerId);
            if (deptManager) allRecipients.push(deptManager);
        }

        // Deduplicate recipients by ID
        const uniqueRecipients = [];
        const seenIds = new Set();
        allRecipients.forEach(r => {
            if (r && r.id && !seenIds.has(r.id) && r.id !== expense.createdBy) {
                uniqueRecipients.push(r);
                seenIds.add(r.id);
            }
        });

        if (uniqueRecipients.length > 0) {
            const bulkNotifs = uniqueRecipients.map(r => ({
                recipientId: r.id,
                type: "expense_broadcast",
                title: actionTitle,
                message: actionMessage,
                entityType: 'Expense',
                entityId: expense.id,
                metadata: { status: expense.status, amount: expense.totalClaim }
            }));
            await Notification.bulkCreate(bulkNotifs);

            const userIdsArray = uniqueRecipients.map(r => r.id);
            if (userIdsArray.length > 0) {
                sendPushNotification({
                    userIds: userIdsArray,
                    title: actionTitle,
                    body: actionMessage,
                    data: { type: 'EXPENSE_UPDATE', expenseId: String(expense.id) }
                }).catch(err => console.error('FCM expense broadcast error', err.message));
            }
        }
    } catch (err) {
        console.error('Error in notifyStakeholders:', err);
    }
};

const parseAmount = (value) => {
    const numeric = Number(value || 0);
    return Number.isFinite(numeric) ? numeric : 0;
};

const normalizeDateKey = (dateVal) => {
    if (!dateVal) return 'N/A';
    const str = String(dateVal).trim();
    const ddmmyyyy = str.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (ddmmyyyy) {
        const [, dd, mm, yyyy] = ddmmyyyy;
        return `${yyyy}-${mm}-${dd}`;
    }

    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
        return parsed.toISOString().slice(0, 10);
    }

    if (str.includes('T')) return str.split('T')[0];
    return str;
};

const mapExpenseSummaryCategory = (rawCategory = '', rawType = '', rawDescription = '') => {
    const cat = String(rawCategory || '').toLowerCase();
    const type = String(rawType || '').toLowerCase();
    const desc = String(rawDescription || '').toLowerCase();

    if (cat.includes('lodging') || cat.includes('hotel') || cat.includes('accommodation') || type.includes('hotel') || type.includes('lodging')) {
        return 'Accommodation';
    }

    if (
        cat.includes('meal') || cat.includes('food') || cat.includes('restaurant') ||
        cat.includes('lunch') || cat.includes('dinner') || cat.includes('breakfast') ||
        cat.includes('water') || cat.includes('snacks') || cat.includes('beverage') ||
        type.includes('meal') || type.includes('food') || type.includes('lunch') ||
        type.includes('dinner') || type.includes('breakfast') || type.includes('water')
    ) {
        return 'Food';
    }

    if (
        cat.includes('air') || cat.includes('flight') || cat.includes('train') ||
        (cat.includes('travel') && !cat.includes('local')) ||
        type.includes('air') || type.includes('flight') || type.includes('train') ||
        desc.includes('flight') || desc.includes('ticket')
    ) {
        if (
            cat.includes('local') || cat.includes('cab') || cat.includes('auto') || cat.includes('metro') || cat.includes('taxi') ||
            type.includes('cab') || type.includes('auto') || type.includes('metro') || type.includes('taxi')
        ) {
            return 'Miscellaneous';
        }
        return 'Travel';
    }

    return 'Miscellaneous';
};

const buildDailyBreakdownFromExtractedRows = (rows = []) => {
    const grouped = new Map();

    rows.forEach((row) => {
        const dateKey = normalizeDateKey(row?.date || row?.startDate || row?.created_at || row?.createdAt);
        if (!grouped.has(dateKey)) {
            grouped.set(dateKey, {
                date: dateKey,
                accommodation: 0,
                food: 0,
                travel: 0,
                misc: 0,
            });
        }

        const entry = grouped.get(dateKey);
        const category = mapExpenseSummaryCategory(
            row?.category || row?.extractedData?.Category,
            row?.extractedData?.type,
            row?.merchant || row?.extractedData?.Description || row?.extractedData?.description
        );
        const amount = parseAmount(row?.totalAmount || row?.amount);

        if (category === 'Accommodation') entry.accommodation += amount;
        else if (category === 'Food') entry.food += amount;
        else if (category === 'Travel') entry.travel += amount;
        else entry.misc += amount;
    });

    return Array.from(grouped.values())
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))
        .map((entry) => ({
            Date: entry.date,
            Accommodation: Number(entry.accommodation.toFixed(2)),
            Food: Number(entry.food.toFixed(2)),
            Travel: Number(entry.travel.toFixed(2)),
            Miscellaneous: Number(entry.misc.toFixed(2)),
            'Daily Total': Number((entry.accommodation + entry.food + entry.travel + entry.misc).toFixed(2)),
        }));
};

const buildDailyBreakdownFromDailyExpenses = (dailyExpenses = []) => {
    const rows = [];

    const extractAmount = (value) => {
        if (Array.isArray(value)) {
            return value.reduce((sum, item) => sum + parseAmount(item?.amount ?? item), 0);
        }
        if (value && typeof value === 'object') {
            return parseAmount(value.amount ?? value.totalAmount ?? 0);
        }
        return parseAmount(value);
    };

    (dailyExpenses || []).forEach((day) => {
        const dateKey = normalizeDateKey(day?.date);
        const expensesMap = day?.expenses && typeof day.expenses === 'object' ? day.expenses : {};
        Object.entries(expensesMap).forEach(([key, val]) => {
            rows.push({
                date: dateKey,
                category: key,
                totalAmount: extractAmount(val),
                extractedData: { Category: key, type: key, Description: key }
            });
        });
    });
    return buildDailyBreakdownFromExtractedRows(rows);
};

const buildExpenseSummaryMetadata = ({
    title,
    city,
    startDate,
    endDate,
    totalClaim,
    advancePaid,
    importedSettlement,
    netAmount,
    status,
}) => ([{
    Title: title || '-',
    City: city || '-',
    'Start Date': normalizeDateKey(startDate),
    'End Date': normalizeDateKey(endDate),
    'Total Claim': Number(parseAmount(totalClaim).toFixed(2)),
    'Advance Paid': Number(parseAmount(advancePaid).toFixed(2)),
    'Pre-paid Requests': Number(parseAmount(importedSettlement).toFixed(2)),
    'Net Amount': Number(parseAmount(netAmount).toFixed(2)),
    Status: status || '-',
}]);
router.post(
    "/batch-save-extracted",
    auth,
    upload.any(),
    asyncHandler(async (req, res) => {
        // ✅ Debug: Check if user is authenticated
        if (!req.user || !req.user.id) {
            console.error('❌ Authentication failed: req.user not set or missing id', {
                user: req.user,
                userId: req.user?.id
            });
            return res.status(401).json({ success: false, message: "Not authenticated. User ID missing." });
        }

        const { batchData, totalClaim, advancePaid, netAmount, importedSettlement, status, tripPurpose, from, to, startDate, endDate, originalStartDate, originalEndDate, originalTripPurpose, isExtended, extensionReason, batchId: existingBatchId } = req.body;
        let parsedBatchData = [];

        // ── NEW: pull the user's current carry-forward balance ──
        const userRecord = await NewUser.findByPk(req.user.id, { attributes: ['id', 'carryForwardBalance'] });
        const priorBalanceDue = parseFloat(userRecord?.carryForwardBalance) || 0;

        // ── NEW: recompute the authoritative net amount ──
        const computedNetAmount =
            (parseFloat(totalClaim) || 0)
            - (parseFloat(advancePaid) || 0)
            - (parseFloat(importedSettlement) || 0)
            - priorBalanceDue;

        const timestamp = new Date().getTime();
        const batchId = existingBatchId || `BATCH_${timestamp}_${Math.floor(Math.random() * 1000)}`;

        const effectiveOrigStart = originalStartDate || startDate || "";
        const effectiveOrigEnd = originalEndDate || endDate || "";
        const effectiveOrigPurpose = originalTripPurpose || tripPurpose || "";
        const calcIsExtended = isExtended === true || isExtended === 'true' || (Boolean(endDate) && Boolean(effectiveOrigEnd) && new Date(endDate) > new Date(effectiveOrigEnd));

        try {
            parsedBatchData = JSON.parse(batchData);
        } catch (err) {
            console.error('❌ JSON Parse Error:', err.message);
            return res.status(400).json({ success: false, message: "Invalid batch data format" });
        }

        // ✅ Debug: Check if batch data is empty
        if (!Array.isArray(parsedBatchData) || parsedBatchData.length === 0) {
            console.warn('⚠️ Warning: Empty batch data received');
            return res.status(400).json({ success: false, message: "Batch data is empty" });
        }

        const files = req.files || [];
        const savedRecords = [];
        const errors = [];

        // ── Determine initial status based on creator's dept + role ──
        let normalizedStatus = status;

        if (status === 'pending' || status === 'pending_manager') {
            const role = req.user.role;
            const dept = req.user.department;

            if (role === 'CEO' || role === 'ADMIN') {
                normalizedStatus = 'pending_payment';
            } else if (role === 'MANAGER') {
                if (dept === 'Accounts' || dept === 'Sales') {
                    // Accounts and Sales managers start at CEO stage
                    normalizedStatus = 'pending_ceo';
                } else {
                    // Other department managers go to Finance Team
                    normalizedStatus = 'pending_finance';
                }
            } else {
                normalizedStatus = 'pending_manager';
            }
        }

        if (existingBatchId && normalizedStatus === 'pending_manager') {
            await ExtractedExpense.update(
                {
                    status: 'pending_manager',
                    tripPurpose: tripPurpose || "Personal Expense",
                    from: from || "",
                    to: to || "",
                    startDate: startDate || "",
                    endDate: endDate || "",
                    originalStartDate: effectiveOrigStart,
                    originalEndDate: effectiveOrigEnd,
                    originalTripPurpose: effectiveOrigPurpose,
                    isExtended: calcIsExtended,
                    extensionReason: extensionReason || null,
                    advancePaid: parseFloat(advancePaid) || 0,
                    totalClaim: parseFloat(totalClaim) || 0,
                    netAmount: parseFloat(netAmount) || 0,
                    importedSettlement: parseFloat(importedSettlement) || 0
                },
                {
                    where: {
                        batchId: existingBatchId,
                        status: 'draft'
                    }
                }
            );
        }

        for (let i = 0; i < parsedBatchData.length; i++) {
            const data = parsedBatchData[i];
            const file = files.find(f => f.fieldname === `file_${i}`);

            // Smart Search for core fields in case labels were renamed by user
            const findValue = (keywords) => {
                const key = Object.keys(data).find(k =>
                    keywords.some(kw => k.toLowerCase().includes(kw))
                );
                return key ? data[key] : null;
            };

            const merchant = data.Merchant || findValue(["store", "shop", "vendor", "supplier", "hotel", "corporation"]);
            const date = data.Date || findValue(["day", "time", "date"]);
            const totalAmt = data["Total Amount"] || findValue(["amount", "fare", "total", "price", "bill", "cost"]);

            // Remove raw_text / frontend-only transient keys before saving to database
            // eslint-disable-next-line no-unused-vars
            const { raw_text, _rawText, _allText, _gst, _queueIndex, _manualIndex, ...cleanExtractedData } = data;

            try {
                const record = await ExtractedExpense.create({
                    createdBy: req.user.id,
                    category: data.Category || findValue(["type", "category"]),
                    merchant: merchant || "Unknown",
                    date: date || "N/A",
                    totalAmount: parseFloat(totalAmt) || 0,
                    batchId: batchId,
                    totalClaim: parseFloat(totalClaim) || 0,
                    advancePaid: parseFloat(advancePaid) || 0,
                    netAmount: parseFloat(netAmount) || 0,
                    previousBalanceDue: priorBalanceDue,
                    importedSettlement: parseFloat(importedSettlement) || 0,
                    tripPurpose: tripPurpose || "Personal Expense",
                    from: from || "",
                    to: to || "",
                    startDate: startDate || "",
                    endDate: endDate || "",
                    originalStartDate: effectiveOrigStart,
                    originalEndDate: effectiveOrigEnd,
                    originalTripPurpose: effectiveOrigPurpose,
                    isExtended: calcIsExtended,
                    extensionReason: extensionReason || null,
                    extractedData: { ...cleanExtractedData },
                    imagePath: file ? `/uploads/expensesFile/${file.filename}` : null,
                    status: normalizedStatus
                });
                savedRecords.push(record);
                console.log(`✅ Record ${i} saved successfully:`, record.id);
            } catch (recordErr) {
                const errorMsg = `Record ${i} failed: ${recordErr.message || recordErr}`;
                console.error(`❌ ${errorMsg}`, {
                    fullError: recordErr,
                    data: data
                });
                errors.push({ index: i, error: recordErr.message });
            }
        }

        // Broad notification for submission
        if (savedRecords.length > 0 && normalizedStatus !== 'draft') {
            const newCarryForward = computedNetAmount < 0 ? Math.abs(computedNetAmount) : 0;
            await NewUser.update(
                { carryForwardBalance: newCarryForward },
                { where: { id: req.user.id } }
            );
            try {
                const owner = await NewUser.findByPk(req.user.id);
                await notifyStakeholders(
                    savedRecords[0],
                    "New Expense Submitted",
                    `${req.user.firstName} ${req.user.lastName} has submitted a new expense report: "${tripPurpose || 'Expense Batch'}" for ₹${(totalClaim || 0).toLocaleString('en-IN')}.`,
                    owner
                );
            } catch (err) {
                console.error('Error in submission broadcast:', err);
            }
        }

        // Direct notifications to creator and creator's manager with Daily Breakdown style metadata
        if (savedRecords.length > 0) {
            try {
                const owner = await NewUser.findByPk(req.user.id);
                const manager = owner?.managerId ? await NewUser.findByPk(owner.managerId) : null;

                const dailyBreakdown = buildDailyBreakdownFromExtractedRows(savedRecords);
                const summaryMetadata = buildExpenseSummaryMetadata({
                    title: tripPurpose || 'Expense Batch',
                    from,
                    to,
                    startDate,
                    endDate,
                    totalClaim,
                    advancePaid,
                    importedSettlement,
                    netAmount,
                    status: normalizedStatus,
                });

                if (owner?.id) {
                    await Notification.create({
                        recipientId: owner.id,
                        type: 'expense_created',
                        title: 'Expense Created Successfully',
                        message: `Your expense "${tripPurpose || 'Expense Batch'}" has been created${normalizedStatus === 'draft' ? ' as draft' : ' and submitted'} successfully.`,
                        expenseId: savedRecords[0].id,
                        metadata: {
                            expenseSummary: summaryMetadata,
                            dailyBreakdown,
                            batchId
                        }
                    });
                }

                if (manager?.id) {
                    await Notification.create({
                        recipientId: manager.id,
                        type: 'expense_created_for_review',
                        title: 'New Expense Created',
                        message: `${owner.firstName} ${owner.lastName} created expense "${tripPurpose || 'Expense Batch'}"${normalizedStatus !== 'draft' ? ' and submitted it for review' : ''}.`,
                        expenseId: savedRecords[0].id,
                        metadata: {
                            employeeName: `${owner.firstName} ${owner.lastName}`,
                            expenseSummary: summaryMetadata,
                            dailyBreakdown,
                            batchId
                        }
                    });
                }
            } catch (notifyErr) {
                console.error('Error in direct expense creation notifications:', notifyErr);
            }
        }

        // ✅ Debug: Response with details
        const responseData = {
            success: savedRecords.length > 0,
            message: savedRecords.length > 0
                ? `${savedRecords.length} expenses saved successfully`
                : (errors.length > 0 ? `Failed to save expenses. Errors: ${errors.map(e => e.error).join(', ')}` : "No records to save"),
            count: savedRecords.length,
            batchId: batchId
        };

        // Include error details if there were any failures
        if (errors.length > 0) {
            responseData.errors = errors;
            console.warn(`⚠️ Batch Save Completed with ${errors.length} errors and ${savedRecords.length} successes`);
        }

        res.status(savedRecords.length > 0 ? 201 : 400).json(responseData);
    })
);

router.get(
    "/carry-forward-balance",
    auth,
    asyncHandler(async (req, res) => {
        const user = await NewUser.findByPk(req.user.id, { attributes: ['id', 'carryForwardBalance'] });
        res.json({ success: true, carryForwardBalance: parseFloat(user?.carryForwardBalance) || 0 });
    })
);

// Get Grouped Extracted Drafts
router.get(
    "/extracted-drafts",
    auth,
    asyncHandler(async (req, res) => {
        const drafts = await ExtractedExpense.findAll({
            where: {
                createdBy: req.user.id,
                status: 'draft',
                isDeleted: 'false'
            },
            order: [['created_at', 'DESC']]
        });

        // Group by 1-second window of created_at (as batch proxy) or batchId
        const groups = {};
        drafts.forEach(exp => {
            // If batchId exists, use it. Otherwise, use timestamp truncated to second.
            const groupId = exp.batchId || new Date(exp.created_at).setMilliseconds(0).toString();
            if (!groups[groupId]) {
                groups[groupId] = {
                    id: exp.id,
                    batchId: exp.batchId,
                    createdAt: exp.created_at,
                    updatedAt: exp.updated_at,
                    status: exp.status,
                    totalClaim: parseFloat(exp.totalClaim) || 0,
                    advancePaid: parseFloat(exp.advancePaid) || 0,
                    netAmount: parseFloat(exp.netAmount) || 0,
                    tripPurpose: exp.tripPurpose,
                    from: exp.from,
                    to: exp.to,
                    startDate: exp.startDate,
                    endDate: exp.endDate,
                    originalStartDate: exp.originalStartDate || exp.startDate,
                    originalEndDate: exp.originalEndDate || exp.endDate,
                    originalTripPurpose: exp.originalTripPurpose || exp.tripPurpose,
                    isExtended: exp.isExtended || false,
                    extensionReason: exp.extensionReason || null,
                    items: [],
                    fromCity: null,
                    toCity: null
                };
            }
            groups[groupId].items.push(exp);

            // Collect cities for "From - To"
            const from = exp.extractedData?.From;
            const to = exp.extractedData?.To;
            if (from && !groups[groupId].fromCity) groups[groupId].fromCity = from;
            if (to) groups[groupId].toCity = to;
        });

        res.json({
            success: true,
            drafts: Object.values(groups)
        });
    })
);

router.get(
    "/on-hold-expenses",
    auth,
    asyncHandler(async (req, res) => {
        const onHold = await ExtractedExpense.findAll({  // ✅ add include here
            where: {
                status: { [Op.in]: ['on_hold', 'rejected'] },
                isDeleted: false
            },
            include: [
                {
                    model: NewUser,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Group by 1-second window of created_at (as batch proxy) or batchId
        const groups = {};
        onHold.forEach(exp => {
            // If batchId exists, use it. Otherwise, use timestamp truncated to second.
            const groupId = exp.batchId || new Date(exp.created_at).setMilliseconds(0).toString();
            if (!groups[groupId]) {
                groups[groupId] = {
                    id: exp.id,
                    batchId: exp.batchId,
                    createdAt: exp.created_at,
                    updatedAt: exp.updated_at,
                    status: exp.status,
                    totalClaim: parseFloat(exp.totalClaim) || 0,
                    advancePaid: parseFloat(exp.advancePaid) || 0,
                    netAmount: parseFloat(exp.netAmount) || 0,
                    tripPurpose: exp.tripPurpose,
                    from: exp.from,
                    to: exp.to,
                    startDate: exp.startDate,
                    endDate: exp.endDate,
                    originalStartDate: exp.originalStartDate || exp.startDate,
                    originalEndDate: exp.originalEndDate || exp.endDate,
                    originalTripPurpose: exp.originalTripPurpose || exp.tripPurpose,
                    isExtended: exp.isExtended || false,
                    extensionReason: exp.extensionReason || null,
                    creator: {
                        id: exp.creator?.id || null,
                        firstName: exp.creator?.firstName || 'Unknown',  // ✅
                        lastName: exp.creator?.lastName || '',           // ✅
                        email: exp.creator?.email || '',
                        department: exp.creator?.department || '',
                        role: exp.creator?.role || ''
                    },
                    items: [],
                    fromCity: null,
                    toCity: null
                };
            }
            groups[groupId].items.push(exp);

            // Collect cities for "From - To"
            const from = exp.extractedData?.From;
            const to = exp.extractedData?.To;
            if (from && !groups[groupId].fromCity) groups[groupId].fromCity = from;
            if (to) groups[groupId].toCity = to;
        });

        res.json({
            success: true,
            onHold: Object.values(groups)
        });
    })
);

router.get(
    "/matching-requests",
    auth,
    asyncHandler(async (req, res) => {
        const { purpose, city, startDate, endDate, userId: queryUserId } = req.query;
        const targetUserId = queryUserId || req.user.id;

        if (!purpose && !city && !startDate && !endDate) {
            return res.json({
                success: true,
                advanceRequests: [],
                travelRequests: [],
                accommodationRequests: []
            });
        }

        // Search patterns
        const purposePattern = purpose ? `%${purpose}%` : null;
        const cityPattern = city ? `%${city}%` : null;

        // Build AND conditions — only include a clause if the corresponding param was provided
        const buildAndConditions = ({ purposeField, cityCondition, includeDate = true }) => {
            const conditions = [];
            if (purposePattern) {
                conditions.push({ [purposeField]: { [Op.like]: purposePattern } });
            }
            if (cityPattern && cityCondition) {
                conditions.push(cityCondition);
            }
            if (includeDate && startDate && endDate) {
                conditions.push({
                    startDate: { [Op.lte]: endDate },
                    endDate: { [Op.gte]: startDate }
                });
            }
            return conditions;
        };

        // Fetch Approved Advance Requests (purpose + location + date must ALL match)
        const advanceConditions = buildAndConditions({
            purposeField: 'tripPurpose',
            cityCondition: cityPattern ? { location: { [Op.like]: cityPattern } } : null
        });

        const advanceRequests = await AdvanceRequest.findAll({
            where: {
                userId: targetUserId,
                status: 'approved',
                ...(advanceConditions.length > 0 ? { [Op.and]: advanceConditions } : {})
            }
        });

        // Fetch Approved Travel Requests (purpose + location-in-lineItems + date must ALL match)
        const travelConditions = buildAndConditions({
            purposeField: 'tripPurpose',
            cityCondition: cityPattern
                ? Sequelize.where(
                    Sequelize.cast(Sequelize.col('line_items'), 'CHAR'),
                    { [Op.like]: cityPattern }
                )
                : null
        });

        const travelRequests = await TravelRequest.findAll({
            where: {
                userId: targetUserId,
                status: 'approved',
                ...(travelConditions.length > 0 ? { [Op.and]: travelConditions } : {})
            }
        });

        // Fetch Approved Accommodation Requests (purpose + `to` location + date must ALL match)
        const accommodationConditions = buildAndConditions({
            purposeField: 'tripPurpose',
            cityCondition: cityPattern ? { to: { [Op.like]: cityPattern } } : null
        });

        const accommodationRequests = await AccommodationRequest.findAll({
            where: {
                userId: targetUserId,
                status: 'approved',
                ...(accommodationConditions.length > 0 ? { [Op.and]: accommodationConditions } : {})
            }
        });

        res.json({
            success: true,
            advanceRequests,
            travelRequests,
            accommodationRequests
        });
    })
);

router.get(
    "/imported-request-ids",
    auth,
    asyncHandler(async (req, res) => {
        const normalize = (value) => String(value ?? '').trim();
        const usedByType = {
            AdvanceRequest: new Set(),
            TravelRequest: new Set(),
            AccommodationRequest: new Set(),
        };

        const addUsed = (type, id) => {
            const normalizedType = normalize(type);
            const normalizedId = normalize(id);
            if (!normalizedId) return;

            if (normalizedType === 'AdvanceRequest' || normalizedType === 'advance' || normalizedType === 'advance_request') {
                usedByType.AdvanceRequest.add(normalizedId);
                return;
            }
            if (normalizedType === 'TravelRequest' || normalizedType === 'travel' || normalizedType === 'travel_request') {
                usedByType.TravelRequest.add(normalizedId);
                return;
            }
            if (normalizedType === 'AccommodationRequest' || normalizedType === 'accommodation' || normalizedType === 'accommodation_request') {
                usedByType.AccommodationRequest.add(normalizedId);
            }
        };

        const approvedStatuses = ['approved', 'paid'];

        const [approvedLegacyExpenses, approvedExtractedRows] = await Promise.all([
            Expense.findAll({
                where: {
                    userId: req.user.id,
                    status: { [Op.in]: approvedStatuses },
                    isDeleted: { [Op.not]: true }
                },
                attributes: ['id', 'dailyExpenses']
            }),
            ExtractedExpense.findAll({
                where: {
                    createdBy: req.user.id,
                    status: { [Op.in]: approvedStatuses },
                    isDeleted: { [Op.not]: true }
                },
                attributes: ['id', 'extractedData']
            })
        ]);

        // Legacy Expense flow: parse imported metadata from day.extractedItems and day.expenses entries.
        for (const expense of approvedLegacyExpenses) {
            const days = Array.isArray(expense.dailyExpenses) ? expense.dailyExpenses : [];
            for (const day of days) {
                const extractedItems = Array.isArray(day?.extractedItems) ? day.extractedItems : [];
                for (const item of extractedItems) {
                    addUsed(item?.importedFromType, item?.importedFromId);
                }

                const expenseMap = day?.expenses && typeof day.expenses === 'object' ? day.expenses : {};
                for (const value of Object.values(expenseMap)) {
                    if (Array.isArray(value)) {
                        value.forEach((entry) => addUsed(entry?.importedFromType, entry?.importedFromId));
                    } else if (value && typeof value === 'object') {
                        addUsed(value?.importedFromType, value?.importedFromId);
                    }
                }
            }
        }

        // ExtractedExpense flow: imported metadata is stored in extractedData payload.
        for (const row of approvedExtractedRows) {
            const data = row.extractedData && typeof row.extractedData === 'object' ? row.extractedData : {};
            addUsed(data?.importedFromType, data?.importedFromId);
        }

        res.json({
            success: true,
            importedRequestIdsByType: {
                AdvanceRequest: Array.from(usedByType.AdvanceRequest),
                TravelRequest: Array.from(usedByType.TravelRequest),
                AccommodationRequest: Array.from(usedByType.AccommodationRequest),
            }
        });
    })
);

router.get(
    "/make-my-trip-ledger",
    auth,
    asyncHandler(async (req, res) => {
        const role = String(req.user?.role || '').toUpperCase();
        const department = String(req.user?.department || '').toLowerCase();
        const isCEO = role === 'CEO';
        const isFinanceDept = department === 'accounts';
        const isAdmin = role === 'ADMIN';

        if (!isCEO && !isFinanceDept && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: 'Only Finance Department, CEO, and Admin can access MakeMyTrip account details.'
            });
        }

        const latestAccountDetail = await MakeMyTripAccountDetail.findOne({
            order: [['created_at', 'DESC']],
        });
        const latestCreatedByUser = latestAccountDetail?.createdBy
            ? await NewUser.findByPk(latestAccountDetail.createdBy, { attributes: ['firstName', 'lastName'] })
            : null;

        const openingAmount = latestAccountDetail
            ? Number(latestAccountDetail.totalAmount || 0)
            : Number(process.env.MMT_OPENING_BALANCE || 100000);
        const accountDetails = latestAccountDetail
            ? {
                fullName: latestAccountDetail.fullName,
                totalAmount: Number(latestAccountDetail.totalAmount || 0),
                rechargeDate: latestAccountDetail.rechargeDate,
                rechargeScreenshotPath: latestAccountDetail.rechargeScreenshotPath || null,
                createdBy: `${latestCreatedByUser?.firstName || ''} ${latestCreatedByUser?.lastName || ''}`.trim() || '-',
                updatedBy: latestAccountDetail.updatedBy,
                updatedAt: latestAccountDetail.updated_at,
            }
            : {
                fullName: process.env.MMT_ACCOUNT_NAME || 'MakeMyTrip Corporate Account',
                totalAmount: openingAmount,
                rechargeDate: null,
                rechargeScreenshotPath: null,
            };

        const [approvedTravel, approvedAccommodation] = await Promise.all([
            TravelRequest.findAll({
                where: {
                    status: 'approved',
                    isDeleted: { [Op.not]: true }
                },
                include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName'] }],
                order: [['updated_at', 'ASC']]
            }),
            AccommodationRequest.findAll({
                where: {
                    status: { [Op.in]: ['approved', 'confirmed'] },
                    isDeleted: { [Op.not]: true }
                },
                include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName'] }],
                order: [['updated_at', 'ASC']]
            })
        ]);

        const rows = [];

        const getTravelMode = (request) => {
            const lineItems = Array.isArray(request.lineItems)
                ? request.lineItems
                : (typeof request.lineItems === 'string' ? JSON.parse(request.lineItems || '[]') : []);

            const textBlob = lineItems.map((item) => `${item?.category || ''} ${item?.type || ''} ${item?.mode || ''}`).join(' ').toLowerCase();
            if (textBlob.includes('air') || textBlob.includes('flight')) return 'Air Travel';
            if (textBlob.includes('train')) return 'Train Travel';
            if (textBlob.includes('bus')) return 'Bus Travel';
            return 'Travel';
        };

        const getRequestBookingDate = (request) => request.financeApproval?.ticketBookedAt || request.updated_at || request.updatedAt || request.created_at || request.createdAt || null;

        const getTravelRouteValue = (request, key) => {
            const lineItems = Array.isArray(request.lineItems)
                ? request.lineItems
                : (typeof request.lineItems === 'string' ? JSON.parse(request.lineItems || '[]') : []);

            const candidates = key === 'from'
                ? [request.from, request.fromLocation, request.origin, lineItems?.[0]?.from, lineItems?.[0]?.fromLocation, lineItems?.[0]?.origin]
                : [request.to, request.toLocation, request.destination, lineItems?.[0]?.to, lineItems?.[0]?.toLocation, lineItems?.[0]?.destination];

            return candidates.find((value) => String(value || '').trim()) || '-';
        };

        const getAccommodationLineValues = (request, key) => {
            let rawLines = [];
            if (Array.isArray(request.accomLines)) {
                rawLines = request.accomLines;
            } else if (typeof request.accomLines === 'string') {
                try {
                    const parsed = JSON.parse(request.accomLines || '[]');
                    rawLines = Array.isArray(parsed) ? parsed : [];
                } catch (error) {
                    rawLines = [];
                }
            }

            const uniqueValues = [];
            for (const line of rawLines) {
                const value = key === 'location'
                    ? (line?.location || line?.Location)
                    : (line?.hotel_name || line?.hotelName || line?.hotel || line?.name);

                const normalized = String(value || '').trim();
                if (normalized && !uniqueValues.includes(normalized)) {
                    uniqueValues.push(normalized);
                }
            }

            return uniqueValues.length > 0 ? uniqueValues.join(', ') : '-';
        };

        approvedTravel.forEach((request) => {
            rows.push({
                kind: 'TravelRequest',
                requestId: request.id,
                requestCode: request.TRnumber || `TR-${request.id}`,
                passengerName: `${request.requester?.firstName || ''} ${request.requester?.lastName || ''}`.trim() || 'N/A',
                mode: getTravelMode(request),
                bookingDate: getRequestBookingDate(request),
                startDate: request.startDate,
                endDate: request.endDate,
                travelDate: `${request.startDate || '-'} to ${request.endDate || '-'}`,
                from: getTravelRouteValue(request, 'from'),
                to: getTravelRouteValue(request, 'to'),
                amount: Number(request.paymentCleared?.finalAmount || request.totalAmount || 0),
                approvedAt: getRequestBookingDate(request),
            });
        });

        approvedAccommodation.forEach((request) => {
            rows.push({
                kind: 'AccommodationRequest',
                requestId: request.id,
                requestCode: request.requestCode || `ACM-${request.id}`,
                passengerName: `${request.requester?.firstName || ''} ${request.requester?.lastName || ''}`.trim() || 'N/A',
                mode: 'Hotel',
                bookingDate: getRequestBookingDate(request),
                startDate: request.startDate,
                endDate: request.endDate,
                travelDate: `${request.startDate || '-'} to ${request.endDate || '-'}`,
                from: getAccommodationLineValues(request, 'location'),
                to: getAccommodationLineValues(request, 'hotel_name'),
                amount: Number(request.totalAmount || 0),
                approvedAt: getRequestBookingDate(request),
            });
        });

        rows.sort((a, b) => new Date(a.bookingDate || a.approvedAt || 0) - new Date(b.bookingDate || b.approvedAt || 0));

        let runningBalance = openingAmount;
        const ledgerRows = rows.map((row, index) => {
            const amount = Number(row.amount || 0);
            runningBalance -= amount;
            return {
                ...row,
                sno: index + 1,
                amount,
                balanceAfter: runningBalance,
            };
        });

        const totalSpent = ledgerRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);

        res.json({
            success: true,
            openingAmount,
            totalSpent,
            closingBalance: openingAmount - totalSpent,
            accountDetails,
            ledgerRows,
        });
    })
);

router.get(
    "/make-my-trip-account-detail",
    auth,
    asyncHandler(async (req, res) => {
        const role = String(req.user?.role || '').toUpperCase();
        const department = String(req.user?.department || '').toLowerCase();
        const isCEO = role === 'CEO';
        const isFinanceDept = department === 'accounts';
        const isAdmin = role === 'ADMIN';

        if (!isCEO && !isFinanceDept && !isAdmin) {
            return res.status(403).json({ success: false, message: 'Only Finance Department, CEO, and Admin can view MakeMyTrip account details.' });
        }

        const detail = await MakeMyTripAccountDetail.findOne({
            order: [['created_at', 'DESC']],
        });

        if (!detail) {
            return res.json({ success: true, data: null });
        }

        const createdByUser = detail.createdBy
            ? await NewUser.findByPk(detail.createdBy, { attributes: ['firstName', 'lastName'] })
            : null;

        const detailData = {
            ...detail.toJSON(),
            createdBy: `${createdByUser?.firstName || ''} ${createdByUser?.lastName || ''}`.trim() || '-',
        };

        res.json({ success: true, data: detailData });
    })
);

router.get(
    "/make-my-trip-account-history",
    auth,
    asyncHandler(async (req, res) => {
        const role = String(req.user?.role || '').toUpperCase();
        const department = String(req.user?.department || '').toLowerCase();
        const isCEO = role === 'CEO';
        const isFinanceDept = department === 'accounts';
        const isAdmin = role === 'ADMIN';

        if (!isCEO && !isFinanceDept && !isAdmin) {
            return res.status(403).json({ success: false, message: 'Only Finance Department, CEO, and Admin can view MakeMyTrip account details.' });
        }

        const records = await MakeMyTripAccountDetail.findAll({
            order: [['created_at', 'DESC']],
        });

        const createdByIds = [...new Set(records.map((record) => record.createdBy).filter(Boolean))];
        const users = createdByIds.length > 0
            ? await NewUser.findAll({
                where: { id: { [Op.in]: createdByIds } },
                attributes: ['id', 'firstName', 'lastName'],
            })
            : [];

        const userNameById = new Map(users.map((user) => [
            user.id,
            `${user.firstName || ''} ${user.lastName || ''}`.trim() || '-',
        ]));

        const recordsData = records.map((record) => ({
            ...record.toJSON(),
            createdBy: userNameById.get(record.createdBy) || '-',
        }));

        res.json({ success: true, data: recordsData });
    })
);

router.post(
    "/make-my-trip-account-detail",
    auth,
    upload.any(),
    asyncHandler(async (req, res) => {
        const role = String(req.user?.role || '').toUpperCase();
        const department = String(req.user?.department || '').toLowerCase();
        const isFinanceEditor = department === 'accounts' && (role === 'STAFF' || role === 'MANAGER');
        const isAdmin = role === 'ADMIN';

        if (!isFinanceEditor && !isAdmin) {
            return res.status(403).json({ success: false, message: 'Only Finance staff or manager and Admin can create MakeMyTrip account details.' });
        }

        const fullName = String(req.body?.fullName || '').trim();
        const totalAmount = Number(req.body?.totalAmount || 0);
        const rechargeDate = String(req.body?.rechargeDate || '').trim();

        if (!fullName || !totalAmount || totalAmount <= 0 || !rechargeDate) {
            return res.status(400).json({ success: false, message: 'Full Name, Total Amount and Recharge Date are required.' });
        }

        const uploadedScreenshot = Array.isArray(req.files)
            ? req.files.find((file) => String(file.fieldname || '') === 'rechargeScreenshot')
            : null;

        const rechargeScreenshotPath = uploadedScreenshot ? `/uploads/expensesFile/${uploadedScreenshot.filename}` : null;

        const created = await MakeMyTripAccountDetail.create({
            fullName,
            totalAmount,
            rechargeDate,
            rechargeScreenshotPath,
            createdBy: req.user.id,
            updatedBy: req.user.id,
        });

        return res.status(201).json({ success: true, message: 'MakeMyTrip account details saved successfully', data: created });
    })
);

router.post(
    "/create-expense",
    auth,
    upload.any(),
    asyncHandler(async (req, res) => {

        const { title, city, visaNumber, startDate, endDate, status, advancePaid, notes } = req.body;

        let dailyExpenses = req.body.dailyExpenses;

        if (typeof dailyExpenses === "string") {
            dailyExpenses = JSON.parse(dailyExpenses);
        }

        if (!Array.isArray(dailyExpenses)) {
            dailyExpenses = [];
        }

        const files = req.files || [];

        // Map files to attachments with fieldname for sorting
        const allAttachments = files.map(file => ({
            path: `/uploads/expensesFile/${file.filename}`,
            originalName: file.originalname,
            fieldname: file.fieldname
        }));

        // Flatten expenses and calculate daily totals while distributing files
        dailyExpenses = dailyExpenses.map((day, index) => {
            const flat = {};
            let dayTotal = 0;

            for (const [key, value] of Object.entries(day.expenses || {})) {
                if (Array.isArray(value)) {
                    const amt = value.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
                    flat[key] = amt;
                    dayTotal += amt;

                    const details = value
                        .map(e => e.details)
                        .filter(Boolean)
                        .join("; ");

                    if (details) {
                        flat[`${key}Details`] = details;
                    }

                } else {
                    const amt = Number(value) || 0;
                    flat[key] = amt;
                    dayTotal += amt;
                }
            }

            // Get files for this specific day
            const dayFiles = allAttachments
                .filter(a => a.fieldname === `expenseBills_${index}`)
                .map(a => ({ path: a.path, originalName: a.originalName }));

            return {
                ...day,
                expenses: flat,
                dailyTotal: dayTotal,
                billAttachments: dayFiles
            };
        });


        // Calculate totals
        let totalAmount = 0;

        dailyExpenses.forEach(day => {
            totalAmount += (day.dailyTotal || 0);
        });

        const balance = totalAmount - Number(advancePaid || 0);

        // ── Determine initial status based on creator's dept + role ──
        let finalStatus = status;

        if (status === 'pending' || status === 'pending_manager') {
            const role = req.user.role;
            const dept = req.user.department;

            if (role === 'CEO' || role === 'ADMIN') {
                finalStatus = 'pending_payment';
            } else if (role === 'MANAGER') {
                if (dept === 'Accounts' || dept === 'Sales') {
                    // Accounts and Sales managers start at CEO stage
                    finalStatus = 'pending_ceo';
                } else {
                    // Other department managers go to Finance Team
                    finalStatus = 'pending_finance';
                }
            } else {
                finalStatus = 'pending_manager';
            }
        }

        const expense = await Expense.create({
            title,
            city,
            visaNumber,
            userId: req.user.id,
            startDate,
            endDate,
            dailyExpenses,
            totalAmount,
            advancePaid,
            balance,
            attachments: allAttachments.map(a => ({ path: a.path, originalName: a.originalName })),
            notes,
            status: finalStatus
        });

        // ── Notifications ──
        try {
            const user = await NewUser.findByPk(req.user.id);
            const manager = await NewUser.findByPk(user.managerId);
            const dailyBreakdown = buildDailyBreakdownFromDailyExpenses(dailyExpenses);
            const summaryMetadata = buildExpenseSummaryMetadata({
                title,
                city,
                startDate,
                endDate,
                totalClaim: totalAmount,
                advancePaid,
                importedSettlement: 0,
                netAmount: balance,
                status: finalStatus,
            });

            // Notify creator
            await Notification.create({
                recipientId: user.id,
                type: 'expense_created',
                title: 'Expense Created Successfully',
                message: `Your expense "${title || 'Expense Report'}" has been created${finalStatus === 'draft' ? ' as draft' : ' and submitted'} successfully.`,
                expenseId: expense.id,
                metadata: {
                    expenseSummary: summaryMetadata,
                    dailyBreakdown,
                }
            });

            if (manager) {
                // In-App
                await Notification.create({
                    recipientId: manager.id,
                    type: "expense_created",
                    title: "New Expense Report Submitted",
                    message: `${user.firstName} ${user.lastName} has submitted a new expense report: "${title}"`,
                    expenseId: expense.id,
                    metadata: {
                        employeeName: `${user.firstName} ${user.lastName}`,
                        expenseSummary: summaryMetadata,
                        dailyBreakdown
                    }
                });

                // Email
                await sendEmail({
                    to: manager.email,
                    subject: `New Expense Report: ${title}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #0f172a; margin-bottom: 20px;">New Expense Submitted</h2>
                            <p style="color: #475569; font-size: 16px;">Hello ${manager.firstName},</p>
                            <p style="color: #475569; font-size: 16px;"><strong>${user.firstName} ${user.lastName}</strong> has submitted a new expense report for your review.</p>
                            
                            <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                                <p style="margin: 5px 0;"><strong>Title:</strong> ${title}</p>
                                <p style="margin: 5px 0;"><strong>City:</strong> ${city || 'N/A'}</p>
                                <p style="margin: 5px 0;"><strong>Total Amount:</strong> ₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                                <p style="margin: 5px 0;"><strong>Status:</strong> ${finalStatus.replace(/_/g, ' ').toUpperCase()}</p>
                            </div>

                            <p style="color: #475569; font-size: 14px; margin-top: 20px;">Please login to the system to review and approve/return this expense.</p>
                            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 30px 0;" />
                            <p style="color: #94a3b8; font-size: 12px; text-align: center;">This is an automated notification. Please do not reply directly to this email.</p>
                        </div>
                    `
                });
            }
        } catch (notifErr) {
            console.error('Error sending creation notifications:', notifErr);
        }

        res.status(201).json({
            success: true,
            message: 'Expense created successfully',
            data: expense
        });

    })
);

// ─────────────────────────────────────────────────────────────────────────────
// APPROVE   POST /expenses/:id/approve
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/:id/approve',
    auth,
    asyncHandler(async (req, res) => {
        const { comments, transactionRef } = req.body;
        const { role, department } = req.user;

        const expense = await ExtractedExpense.findByPk(req.params.id, {
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'role', 'department'] }]
        });

        if (!expense) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        const creatorDept = expense.creator?.department;
        const isFinanceOrSalesCreator =
            creatorDept === 'Accounts' || creatorDept === 'Sales';
        const shouldRequireCeo = await requiresCeoApproval('Expense', expense.totalClaim || expense.totalAmount || 0);

        const now = new Date();
        let nextStatus = null;
        let updateData = {
            approvedBy: req.user.id,
            approvalDate: now,
            approvalComments: comments || null
        };

        // ── State machine ──
        switch (expense.status) {
            case 'pending_manager':
                // Dept manager must approve — verify approver is in same dept or is ADMIN
                if (
                    (role === 'MANAGER' && department === creatorDept) ||
                    role === 'ADMIN' || role === 'CEO'
                ) {
                    nextStatus = isFinanceOrSalesCreator ? (shouldRequireCeo ? 'pending_ceo' : 'pending_payment') : 'pending_finance';
                    updateData.managerApproval = {
                        approvedBy: req.user.id,
                        approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                        approvedAt: now,
                        comments: comments || null
                    };
                } else {
                    return res.status(403).json({
                        success: false,
                        message: 'Only the department manager can approve at this stage'
                    });
                }
                break;

            case 'pending_finance':
                // Accounts STAFF (Finance) approves
                if (
                    (role === 'STAFF' && department === 'Accounts') ||
                    role === 'ADMIN'
                ) {
                    nextStatus = shouldRequireCeo ? 'pending_ceo' : 'pending_payment';
                    updateData.financeApproval = {
                        approvedBy: req.user.id,
                        approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                        approvedAt: now,
                        comments: comments || null
                    };
                } else {
                    return res.status(403).json({
                        success: false,
                        message: 'Only Accounts staff (Finance) can approve at this stage'
                    });
                }
                break;

            case 'pending_ceo':
                // CEO approves
                if (role === 'CEO' || role === 'ADMIN') {
                    nextStatus = 'pending_payment';
                    updateData.ceoApproval = {
                        approvedBy: req.user.id,
                        approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                        approvedAt: now,
                        comments: comments || null
                    };
                } else {
                    return res.status(403).json({
                        success: false,
                        message: 'Only CEO can approve at this stage'
                    });
                }
                break;

            case 'pending_payment':
                // Accounts MANAGER (Finance Head) clears payment
                if (
                    (role === 'MANAGER' && department === 'Accounts') ||
                    role === 'ADMIN'
                ) {
                    nextStatus = 'approved';
                    updateData.paymentCleared = {
                        clearedBy: req.user.id,
                        clearedByName: `${req.user.firstName} ${req.user.lastName}`,
                        clearedAt: now,
                        transactionRef: transactionRef || null,
                        comments: comments || null
                    };
                } else {
                    return res.status(403).json({
                        success: false,
                        message: 'Only Accounts Manager (Finance Head) can clear payment'
                    });
                }
                break;

            default:
                return res.status(400).json({
                    success: false,
                    message: `Cannot approve an expense with status: ${expense.status}`
                });
        }

        // Update all active expenses in the batch (exclude rejected ones from status bumps)
        await ExtractedExpense.update(
            { ...updateData, status: nextStatus },
            { where: { batchId: expense.batchId, status: { [Op.ne]: 'rejected' } } }
        );

        const batchRows = await ExtractedExpense.findAll({
            where: { batchId: expense.batchId },
            attributes: [
                'id', 'tripPurpose', 'from', 'to', 'startDate', 'endDate', 'date', 'category', 'totalAmount',
                'totalClaim', 'advancePaid', 'importedSettlement', 'netAmount', 'status'
            ]
        });

        const representativeRow = batchRows[0] || expense;
        const dailyBreakdown = buildDailyBreakdownFromExtractedRows(batchRows);
        const summaryMetadata = buildExpenseSummaryMetadata({
            title: representativeRow.tripPurpose,
            from: representativeRow.from,
            to: representativeRow.to,
            startDate: representativeRow.startDate,
            endDate: representativeRow.endDate,
            totalClaim: representativeRow.totalClaim,
            advancePaid: representativeRow.advancePaid,
            importedSettlement: representativeRow.importedSettlement,
            netAmount: representativeRow.netAmount,
            status: nextStatus,
        });

        // ── Notifications ──
        try {
            const owner = await NewUser.findByPk(expense.createdBy);
            const approver = await NewUser.findByPk(req.user.id);
            const isBillPendingForAccounts = nextStatus === 'pending_payment' && expense.billSent !== 'Sent';

            // 1. Notify Next Stage Approvers
            let nextRecipients = [];
            if (nextStatus === 'pending_finance') {
                nextRecipients = await NewUser.findAll({ where: { department: 'Accounts', role: 'STAFF' } });
            } else if (nextStatus === 'pending_ceo') {
                nextRecipients = await NewUser.findAll({ where: { role: { [Op.in]: ['CEO', 'ADMIN'] } } });
            } else if (nextStatus === 'pending_payment') {
                nextRecipients = await NewUser.findAll({ where: { department: 'Accounts', role: 'MANAGER' } });
            }

            if (nextRecipients.length > 0) {
                const bulkNotifs = nextRecipients.map(r => ({
                    recipientId: r.id,
                    type: "expense_approval_needed",
                    title: "Expense Approval Needed",
                    message: `${approver.firstName} ${approver.lastName} has approved "${expense.tripPurpose || 'Expense Batch'}" and it now requires your review.`,
                    entityType: 'Expense',
                    entityId: expense.id,
                    metadata: { stage: nextStatus, amount: expense.totalClaim }
                }));
                await Notification.bulkCreate(bulkNotifs);

                // Email next recipients (only first one or all? Let's do all for now but cautiously)
                for (const recipient of nextRecipients) {
                    await sendEmail({
                        to: recipient.email,
                        subject: `Action Required: Expense Approval (${expense.tripPurpose || 'Expense Batch'})`,
                        html: `
                            <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                                <h2 style="color: #0f172a; margin-bottom: 20px;">Approval Needed</h2>
                                <p style="color: #475569; font-size: 16px;">Hello ${recipient.firstName},</p>
                                <p style="color: #475569; font-size: 16px;">A new expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has been approved by <strong>${approver.firstName} ${approver.lastName}</strong> and is now pending your review.</p>
                                
                                <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                                    <p style="margin: 5px 0;"><strong>Employee:</strong> ${owner.firstName} ${owner.lastName}</p>
                                    <p style="margin: 5px 0;"><strong>Total Amount:</strong> ₹${(expense.totalClaim || 0).toLocaleString('en-IN')}</p>
                                    <p style="margin: 5px 0;"><strong>Comments:</strong> ${comments || 'None'}</p>
                                </div>

                                <p style="color: #475569; font-size: 14px; margin-top: 20px;">Please login to take action.</p>
                            </div>
                        `
                    });
                }
            }

            // 2. Notify Owner
            await Notification.create({
                recipientId: owner.id,
                type: "expense_status_update",
                title: nextStatus === 'approved' ? "Expense Received Fully" : "Expense Status Updated",
                message: nextStatus === 'approved'
                    ? `Good news! Your expense "${expense.tripPurpose || 'Expense Batch'}" is received fully and payment has been cleared.`
                    : `Your expense "${expense.tripPurpose || 'Expense Batch'}" has been approved by ${approver.firstName} and is now at the ${nextStatus.replace(/_/g, ' ')} stage.`,
                entityType: 'Expense',
                entityId: expense.id,
                metadata: {
                    status: nextStatus,
                    approver: approver.firstName,
                    expenseSummary: summaryMetadata,
                    dailyBreakdown
                }
            });

            await sendEmail({
                to: owner.email,
                subject: nextStatus === 'approved' ? `Expense Received Fully: ${expense.tripPurpose || 'Expense Batch'}` : `Status Update: ${expense.tripPurpose || 'Expense Batch'}`,
                html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: ${nextStatus === 'approved' ? '#10b981' : '#3b82f6'};">${nextStatus === 'approved' ? 'Expense Received Fully' : 'Status Updated'}</h2>
                        <p>Hello ${owner.firstName},</p>
                        <p>Your expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has been ${nextStatus === 'approved' ? 'received fully and payment is cleared' : 'moved to the next stage'}.</p>
                        
                        <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                            <p><strong>Current Status:</strong> ${nextStatus.replace(/_/g, ' ').toUpperCase()}</p>
                            <p><strong>Approved By:</strong> ${approver.firstName} ${approver.lastName}</p>
                            ${comments ? `<p><strong>Comments:</strong> ${comments}</p>` : ''}
                        </div>
                    </div>
                `
            });

            if (isBillPendingForAccounts) {
                await Notification.create({
                    recipientId: owner.id,
                    type: "expense_bill_reminder",
                    title: "Bill Not Sent To Accounts Team",
                    message: `Your bill is not yet sent to the Accounts Team. Please send the bill to complete the payment process for "${expense.tripPurpose || 'Expense Batch'}".`,
                    entityType: 'Expense',
                    entityId: expense.id,
                    metadata: {
                        status: nextStatus,
                        billSent: expense.billSent || 'Not Sent',
                        approver: approver.firstName
                    }
                });

                await sendEmail({
                    to: owner.email,
                    subject: `Action Required: Send Bill To Accounts Team (${expense.tripPurpose || 'Expense Batch'})`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #f59e0b; margin-bottom: 20px;">Bill Pending Submission</h2>
                            <p>Hello ${owner.firstName},</p>
                            <p>Your expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has moved to the <strong>PENDING PAYMENT</strong> stage.</p>
                            <p>However, your bill is still marked as <strong>Not Sent</strong>.</p>

                            <div style="background-color: #fff7ed; padding: 15px; border-radius: 6px; margin: 20px 0; border: 1px solid #fed7aa;">
                                <p style="margin: 5px 0;"><strong>Status:</strong> PENDING PAYMENT</p>
                                <p style="margin: 5px 0;"><strong>Bill Status:</strong> Not Sent</p>
                                <p style="margin: 5px 0;"><strong>Action Required:</strong> Please send the bill to the Accounts Team. Payment can only be completed after the bill is sent.</p>
                            </div>

                            <p>Please login to the portal and update the bill sent status once the bill has been shared with the Accounts Team.</p>
                        </div>
                    `
                });
            }

            // 3. Broad Broadcast (CEO, Accounts, etc)
            await notifyStakeholders(
                expense,
                nextStatus === 'approved' ? "Expense Fully Approved" : "Expense Approval Update",
                `${approver.firstName} ${approver.lastName} has approved "${expense.tripPurpose || 'Expense Batch'}". Current stage: ${nextStatus.replace(/_/g, ' ').toUpperCase()}.`,
                owner
            );

        } catch (notifErr) {
            console.error('Error sending approval notifications:', notifErr);
        }

        res.status(200).json({
            success: true,
            message: 'Expense batch approved successfully',
            nextStatus,
            batchId: expense.batchId
        });
    })
);

router.put(
    '/:id/bill-sent',
    auth,
    courierBillUploads.single('courierBill'),
    asyncHandler(async (req, res) => {
        const { billSent, trackId } = req.body;

        if (!['Sent', 'Not Sent'].includes(billSent)) {
            return res.status(400).json({
                success: false,
                message: 'billSent must be either Sent or Not Sent'
            });
        }

        const expense = await ExtractedExpense.findByPk(req.params.id);
        if (!expense) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const updateData = { billSent };

        if (billSent === 'Sent') {
            if (req.file) {
                updateData.courierBillPath = `/uploads/CourierBills/${req.file.filename}`; // camelCase
            }
            updateData.trackId = trackId && trackId.trim() ? trackId.trim() : null; // camelCase
        } else {
            updateData.courier_bill_path = null; // snake_case
            updateData.track_id = null; // snake_case
        }

        const where = expense.batchId ? { batchId: expense.batchId } : { id: expense.id };

        await ExtractedExpense.update(updateData, { where });

        return res.status(200).json({
            success: true,
            message: 'Bill sent status updated',
            billSent,
            courierBillPath: updateData.courier_bill_path,
            trackId: updateData.track_id
        });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// onHold / ON HOLD   POST /expenses/:id/onHold
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/:id/onHold',
    auth,
    asyncHandler(async (req, res) => {
        const { comments } = req.body;
        const { role, department } = req.user;

        const expense = await ExtractedExpense.findByPk(req.params.id, {
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'role', 'department'] }]
        });
        if (!expense) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        const pendingStatuses = [
            'pending_manager', 'pending_finance', 'pending_ceo', 'pending_payment'
        ];
        if (!pendingStatuses.includes(expense.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot put on hold an expense with status: ${expense.status}`
            });
        }

        // Only authorised approvers at the current stage can onHold
        const canAct =
            role === 'ADMIN' || role === 'CEO' ||
            (expense.status === 'pending_manager' && role === 'MANAGER' && department === expense.creator?.department) ||
            (expense.status === 'pending_finance' && role === 'STAFF' && department === 'Accounts') ||
            (expense.status === 'pending_ceo' && role === 'CEO') ||
            (expense.status === 'pending_payment' && role === 'MANAGER' && department === 'Accounts');

        if (!canAct) {
            return res.status(403).json({ success: false, message: 'Not authorized to onHold at this stage' });
        }

        const now = new Date();
        const stageComments = comments || null;
        let updateData = {
            status: 'on_hold',
            approvalComments: stageComments,
            approvedBy: req.user.id,
            approvalDate: now
        };

        const holdData = {
            status: 'on_hold',
            heldBy: req.user.id,
            heldByName: `${req.user.firstName} ${req.user.lastName}`,
            heldAt: now,
            comments: stageComments
        };

        if (expense.status === 'pending_manager') {
            updateData.managerApproval = holdData;
        } else if (expense.status === 'pending_finance') {
            updateData.financeApproval = holdData;
        } else if (expense.status === 'pending_ceo') {
            updateData.ceoApproval = holdData;
        } else if (expense.status === 'pending_payment') {
            updateData.paymentCleared = holdData;
        }

        await ExtractedExpense.update(
            updateData,
            { where: { batchId: expense.batchId, status: { [Op.ne]: 'rejected' } } }
        );

        // ── Notifications ──
        try {
            const owner = await NewUser.findByPk(expense.createdBy);
            const approver = await NewUser.findByPk(req.user.id);

            await Notification.create({
                recipientId: owner.id,
                type: "expense_on_hold",
                title: "Expense Put On Hold",
                message: `Your expense "${expense.tripPurpose || 'Expense Batch'}" has been put on hold by ${approver.firstName}. Reason: ${comments || 'No comments provided.'}`,
                expenseId: expense.id,
                metadata: { status: 'on_hold', approver: approver.firstName, comments: comments }
            });

            await sendEmail({
                to: owner.email,
                subject: `Update: Expense Put On Hold (${expense.tripPurpose || 'Expense Batch'})`,
                html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #f59e0b;">Expense On Hold</h2>
                        <p>Hello ${owner.firstName},</p>
                        <p>Your expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has been put on hold for further clarification or review.</p>
                        
                        <div style="background-color: #fff7ed; padding: 15px; border-radius: 6px; margin: 20px 0; border: 1px solid #ffedd5;">
                            <p><strong>Action By:</strong> ${approver.firstName} ${approver.lastName}</p>
                            <p><strong>Comments/Reason:</strong> ${comments || 'No comments provided.'}</p>
                        </div>
                        <p>Please check the portal for more details or contact the approver.</p>
                    </div>
                `
            });

            // ── Broad Notification ──
            await notifyStakeholders(
                expense,
                "Expense Put On Hold",
                `${req.user.firstName} ${req.user.lastName} has put the expense "${expense.tripPurpose || 'Expense Batch'}" on hold. Reason: ${comments || 'None'}.`,
                owner
            );
        } catch (notifErr) {
            console.error('Error sending onHold notifications:', notifErr);
        }

        res.status(200).json({
            success: true,
            message: 'Expense batch put on hold',
            batchId: expense.batchId
        });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// REJECT EXPENSE   POST /expenses/:id/reject
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/:id/reject',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        const expense = await ExtractedExpense.findByPk(id, {
            include: [
                { model: User, as: 'creator' }
            ]
        });

        if (!expense) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        if (expense.isDeleted) {
            return res.status(400).json({
                success: false,
                message: 'Cannot modify a deleted expense'
            });
        }

        const isAuthorized = ['SUPERADMIN', 'ADMIN', 'CEO', 'MANAGER'].includes(req.user.role) || req.user.department === 'Accounts';
        if (!isAuthorized) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to reject expenses'
            });
        }

        expense.status = 'rejected';
        expense.rejectedBy = req.user.id;
        expense.rejectedOn = new Date();
        expense.rejectedReason = reason;

        await expense.save();

        try {
            const owner = expense.creator;
            await notifyStakeholders(
                expense,
                "Expense Rejected",
                `Your expense "${expense.tripPurpose || 'Expense Batch'}" has been rejected by ${req.user.firstName}. Reason: ${reason || 'None'}.`,
                owner
            );
        } catch (notifErr) {
            console.error('Error sending reject notifications:', notifErr);
        }

        res.status(200).json({
            success: true,
            message: 'Expense rejected',
            batchId: expense.batchId
        });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// APPROVE FROM HOLD   POST /expenses/:id/approveFromHold
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/:id/approveFromHold',
    auth,
    asyncHandler(async (req, res) => {
        const { comments } = req.body;
        const { role, department, id: userId } = req.user;

        if (!comments || !comments.trim()) {
            return res.status(400).json({ success: false, message: 'A reason is required to approve this expense from hold.' });
        }

        const expense = await ExtractedExpense.findByPk(req.params.id, {
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'role', 'department'] }]
        });
        if (!expense) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        if (expense.status !== 'on_hold') {
            return res.status(400).json({
                success: false,
                message: `Only on-hold expenses can be approved this way. Current status: ${expense.status}`
            });
        }

        if (expense.createdBy === userId) {
            return res.status(403).json({ success: false, message: 'You cannot approve your own expense.' });
        }

        // Only the person who put it on hold should be able to resume it
        if (expense.approvedBy && expense.approvedBy !== userId && role !== 'ADMIN') {
            return res.status(403).json({ success: false, message: 'Only the person who put this expense on hold can approve it.' });
        }

        const creatorDept = expense.creator?.department;
        const isFinanceOrSalesCreator = creatorDept === 'Accounts' || creatorDept === 'Sales';

        let nextStatus = null;

        if (role === 'MANAGER' && department === 'Accounts') {
            nextStatus = 'approved';
        } else if (role === 'CEO') {
            nextStatus = 'pending_payment';
        } else if (role === 'STAFF' && department === 'Accounts') {
            nextStatus = 'pending_ceo';
        } else if (role === 'MANAGER' && department === creatorDept) {
            nextStatus = isFinanceOrSalesCreator ? 'pending_ceo' : 'pending_finance';
        } else {
            // Default Admin fallback
            nextStatus = isFinanceOrSalesCreator ? 'pending_ceo' : 'pending_finance';
        }

        const now = new Date();
        const stageComments = comments.trim();
        let updateData = {
            status: nextStatus,
            approvalComments: stageComments,
            approvedBy: userId,
            approvalDate: now
        };

        const parseJson = (field) => {
            if (!field) return null;
            if (typeof field === 'string') {
                try { return JSON.parse(field); } catch (e) { return null; }
            }
            return field;
        };

        const managerApp = parseJson(expense.managerApproval);
        const financeApp = parseJson(expense.financeApproval);
        const ceoApp = parseJson(expense.ceoApproval);
        const pCleared = parseJson(expense.paymentCleared);

        if (managerApp && managerApp.status === 'on_hold') {
            updateData.managerApproval = {
                status: 'approved',
                approvedBy: userId,
                approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                approvedAt: now,
                comments: stageComments,
                onHold: {
                    heldBy: managerApp.heldBy,
                    heldByName: managerApp.heldByName,
                    heldAt: managerApp.heldAt,
                    comments: managerApp.comments
                }
            };
        } else if (financeApp && financeApp.status === 'on_hold') {
            updateData.financeApproval = {
                status: 'approved',
                approvedBy: userId,
                approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                approvedAt: now,
                comments: stageComments,
                onHold: {
                    heldBy: financeApp.heldBy,
                    heldByName: financeApp.heldByName,
                    heldAt: financeApp.heldAt,
                    comments: financeApp.comments
                }
            };
        } else if (ceoApp && ceoApp.status === 'on_hold') {
            updateData.ceoApproval = {
                status: 'approved',
                approvedBy: userId,
                approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                approvedAt: now,
                comments: stageComments,
                onHold: {
                    heldBy: ceoApp.heldBy,
                    heldByName: ceoApp.heldByName,
                    heldAt: ceoApp.heldAt,
                    comments: ceoApp.comments
                }
            };
        } else if (pCleared && pCleared.status === 'on_hold') {
            updateData.paymentCleared = {
                status: 'approved',
                clearedBy: userId,
                clearedByName: `${req.user.firstName} ${req.user.lastName}`,
                clearedAt: now,
                comments: stageComments,
                onHold: {
                    heldBy: pCleared.heldBy,
                    heldByName: pCleared.heldByName,
                    heldAt: pCleared.heldAt,
                    comments: pCleared.comments
                }
            };
        } else {
            const holdMetadata = {
                heldBy: expense.approvedBy || userId,
                heldByName: 'Reviewer',
                heldAt: expense.approvalDate || now,
                comments: expense.approvalComments || 'Resumed'
            };

            if (role === 'MANAGER' && department === creatorDept) {
                updateData.managerApproval = {
                    status: 'approved',
                    approvedBy: userId,
                    approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                    approvedAt: now,
                    comments: stageComments,
                    onHold: holdMetadata
                };
            } else if (role === 'STAFF' && department === 'Accounts') {
                updateData.financeApproval = {
                    status: 'approved',
                    approvedBy: userId,
                    approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                    approvedAt: now,
                    comments: stageComments,
                    onHold: holdMetadata
                };
            } else if (role === 'CEO') {
                updateData.ceoApproval = {
                    status: 'approved',
                    approvedBy: userId,
                    approvedByName: `${req.user.firstName} ${req.user.lastName}`,
                    approvedAt: now,
                    comments: stageComments,
                    onHold: holdMetadata
                };
            } else if (role === 'MANAGER' && department === 'Accounts') {
                updateData.paymentCleared = {
                    status: 'approved',
                    clearedBy: userId,
                    clearedByName: `${req.user.firstName} ${req.user.lastName}`,
                    clearedAt: now,
                    comments: stageComments,
                    onHold: holdMetadata
                };
            }
        }

        await ExtractedExpense.update(
            updateData,
            { where: { batchId: expense.batchId, status: { [Op.ne]: 'rejected' } } }
        );

        try {
            const owner = await NewUser.findByPk(expense.createdBy);
            const approver = await NewUser.findByPk(userId);

            await Notification.create({
                recipientId: owner.id,
                type: 'expense_resumed',
                title: 'Expense Approved From Hold',
                message: `Your expense "${expense.tripPurpose || 'Expense Batch'}" has been approved and moved forward by ${approver.firstName}. Reason: ${comments}`,
                expenseId: expense.id,
                metadata: { status: nextStatus, approver: approver.firstName, comments }
            });

            await sendEmail({
                to: owner.email,
                subject: `Update: Expense Resumed (${expense.tripPurpose || 'Expense Batch'})`,
                html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #10b981;">Expense Approved From Hold</h2>
                        <p>Hello ${owner.firstName},</p>
                        <p>Your expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has been reviewed and moved forward.</p>
                        <div style="background-color: #f0fdf4; padding: 15px; border-radius: 6px; margin: 20px 0; border: 1px solid #dcfce7;">
                            <p><strong>Action By:</strong> ${approver.firstName} ${approver.lastName}</p>
                            <p><strong>Reason:</strong> ${comments}</p>
                        </div>
                    </div>
                `
            });

            await notifyStakeholders(
                expense,
                'Expense Approved From Hold',
                `${req.user.firstName} ${req.user.lastName} approved "${expense.tripPurpose || 'Expense Batch'}" and moved it forward. Reason: ${comments}.`,
                owner
            );
        } catch (notifErr) {
            console.error('Error sending approveFromHold notifications:', notifErr);
        }

        res.status(200).json({ success: true, message: 'Expense moved forward', batchId: expense.batchId, newStatus: nextStatus });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// REJECT EXPENSE   POST /expenses/:id/reject
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/:id/reject',
    auth,
    asyncHandler(async (req, res) => {
        const { comments } = req.body;
        const { id: userId, firstName, lastName, role } = req.user;

        if (!comments?.trim()) {
            return res.status(400).json({ success: false, message: 'Rejection reason is required' });
        }

        const expense = await ExtractedExpense.findByPk(req.params.id, {
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'email', 'firstName'] }]
        });
        if (!expense) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        if (expense.status === 'paid' || expense.status === 'rejected') {
            return res.status(400).json({ success: false, message: `Cannot reject an expense that is already ${expense.status}` });
        }

        await ExtractedExpense.update(
            {
                status: 'rejected',
                rejectedBy: userId,
                rejectedOn: new Date(),
                rejectedReason: comments.trim()
            },
            { where: { batchId: expense.batchId } }
        );

        try {
            const owner = await NewUser.findByPk(expense.createdBy);

            await Notification.create({
                recipientId: owner.id,
                type: 'expense_rejected',
                title: 'Expense Rejected',
                message: `Your expense "${expense.tripPurpose || 'Expense Batch'}" was rejected by ${firstName} ${lastName}. Reason: ${comments.trim()}`,
                expenseId: expense.id,
                metadata: { status: 'rejected', rejectedBy: firstName, comments: comments.trim() }
            });

            if (owner.email) {
                await sendEmail({
                    to: owner.email,
                    subject: `Expense Rejected: ${expense.tripPurpose || 'Expense Batch'}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #ef4444;">Expense Rejected</h2>
                            <p>Hello ${owner.firstName},</p>
                            <p>Your expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has been rejected.</p>
                            <div style="background-color: #fef2f2; padding: 15px; border-radius: 6px; margin: 20px 0; border: 1px solid #fee2e2;">
                                <p><strong>Rejected By:</strong> ${firstName} ${lastName}</p>
                                <p><strong>Reason:</strong> ${comments.trim()}</p>
                            </div>
                        </div>
                    `
                }).catch(err => console.warn('Could not send reject email:', err));
            }

            await notifyStakeholders(
                expense,
                'Expense Rejected',
                `${firstName} ${lastName} rejected "${expense.tripPurpose || 'Expense Batch'}". Reason: ${comments.trim()}.`,
                owner
            ).catch(() => { });
        } catch (notifErr) {
            console.error('Error sending reject notifications:', notifErr);
        }

        res.status(200).json({ success: true, message: 'Expense rejected successfully', batchId: expense.batchId });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// RETURN FOR CORRECTION   POST /expenses/:id/return
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/:id/return',
    auth,
    asyncHandler(async (req, res) => {
        const { comments } = req.body;
        const { role, department } = req.user;

        if (!comments?.trim()) {
            return res.status(400).json({ success: false, message: 'Return comments are required' });
        }

        const expense = await ExtractedExpense.findByPk(req.params.id, {
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'role', 'department'] }]
        });
        if (!expense) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        const pendingStatuses = [
            'pending_manager', 'pending_finance', 'pending_ceo', 'pending_payment'
        ];
        if (!pendingStatuses.includes(expense.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot return an expense with status: ${expense.status}`
            });
        }

        const canAct =
            role === 'ADMIN' || role === 'CEO' ||
            (expense.status === 'pending_manager' && role === 'MANAGER' && department === expense.creator?.department) ||
            (expense.status === 'pending_finance' && role === 'STAFF' && department === 'Accounts') ||
            (expense.status === 'pending_ceo' && role === 'CEO') ||
            (expense.status === 'pending_payment' && role === 'MANAGER' && department === 'Accounts');

        if (!canAct) {
            return res.status(403).json({ success: false, message: 'Not authorized to return at this stage' });
        }

        await ExtractedExpense.update(
            {
                status: 'returned',
                returnComments: comments.trim(),
                returnedBy: req.user.id,
                returnedAt: new Date()
            },
            { where: { batchId: expense.batchId } }
        );

        // ── Notifications ──
        try {
            const owner = await NewUser.findByPk(expense.createdBy);
            const approver = await NewUser.findByPk(req.user.id);

            await Notification.create({
                recipientId: owner.id,
                type: "expense_returned",
                title: "Expense Returned for Correction",
                message: `Your expense "${expense.tripPurpose || 'Expense Batch'}" has been returned by ${approver.firstName}. Please correct: ${comments}`,
                expenseId: expense.id,
                metadata: { status: 'returned', approver: approver.firstName, comments: comments }
            });

            await sendEmail({
                to: owner.email,
                subject: `Action Required: Expense Returned (${expense.tripPurpose || 'Expense Batch'})`,
                html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #ef4444;">Expense Returned</h2>
                        <p>Hello ${owner.firstName},</p>
                        <p>Your expense report <strong>"${expense.tripPurpose || 'Expense Batch'}"</strong> has been returned for correction by <strong>${approver.firstName} ${approver.lastName}</strong>.</p>
                        
                        <div style="background-color: #fef2f2; padding: 15px; border-radius: 6px; margin: 20px 0; border: 1px solid #fee2e2;">
                            <p><strong>Correction Needed:</strong> ${comments}</p>
                        </div>
                        <p>Please update the expense and resubmit it for approval.</p>
                    </div>
                `
            });

            // ── Broad Notification ──
            await notifyStakeholders(
                expense,
                "Expense Returned",
                `${req.user.firstName} ${req.user.lastName} has returned the expense "${expense.tripPurpose || 'Expense Batch'}" for correction. Comments: ${comments}.`,
                owner
            );
        } catch (notifErr) {
            console.error('Error sending return notifications:', notifErr);
        }

        res.status(200).json({
            success: true,
            message: 'Expense batch returned for correction',
            batchId: expense.batchId
        });
    })
);


router.get(
    "/",
    auth,
    asyncHandler(async (req, res) => {
        const {
            status,
            startDate,
            endDate,
            userId,
            page = 1,
            limit = 20,
            onlyExtracted
        } = req.query;

        // --- Fetch Legacy ---
        let legacyRows = [];
        if (onlyExtracted !== 'true') {
            let whereLegacy = { isDeleted: false };
            if (req.user.role === "CEO" || req.user.role === "ADMIN") {
                if (userId) whereLegacy.createdBy = userId;
            } else if (req.user.department === "Accounts") {
                if (userId) whereLegacy.createdBy = userId;
            } else if (req.user.role === "MANAGER") {
                whereLegacy['$creator.department$'] = req.user.department;
                if (userId) whereLegacy.createdBy = userId;
            } else {
                whereLegacy.createdBy = req.user.id;
            }

            if (status) whereLegacy.status = status;
            if (startDate) whereLegacy.startDate = { [Op.gte]: startDate };
            if (endDate) whereLegacy.endDate = { [Op.lte]: endDate };

            legacyRows = await ExtractedExpense.findAll({
                where: whereLegacy,
                include: [
                    { model: NewUser, as: "creator", attributes: ["id", "firstName", "lastName", "email", "department"] }
                ],
                order: [["created_at", "DESC"]]
            });
        }

        // --- Fetch Extracted ---
        let whereExtracted = { isDeleted: false, status: { [Op.ne]: 'draft' } };
        if (req.user.role === "CEO" || req.user.role === "ADMIN") {
            if (userId) whereExtracted.createdBy = userId;
        } else if (req.user.department === "Accounts") {
            if (userId) whereExtracted.createdBy = userId;
        } else if (req.user.role === "MANAGER") {
            whereExtracted['$creator.department$'] = req.user.department;
            if (userId) whereExtracted.createdBy = userId;
        } else {
            whereExtracted.createdBy = req.user.id;
        }

        if (status) whereExtracted.status = status;
        if (startDate) whereExtracted.startDate = { [Op.gte]: startDate };
        if (endDate) whereExtracted.endDate = { [Op.lte]: endDate };

        const extractedRows = await ExtractedExpense.findAll({
            where: whereExtracted,
            include: [
                { model: NewUser, as: "creator", attributes: ["id", "firstName", "lastName", "email", "department"] },
                { model: NewUser, as: "approver", attributes: ["id", "firstName", "lastName", "role"] },
                { model: NewUser, as: "returner", attributes: ["id", "firstName", "lastName", "role"] }
            ],
            order: [["created_at", "DESC"]]
        });

        // --- Group Extracted ---

        const mapCategory = (raw) => {
            if (!raw) return 'Other';
            const r = raw.toLowerCase().replace(/[\s_\-\/]/g, '').trim();

            // Transportation
            if (['airtravel', 'autorickshaw', 'bustravel', 'traintravel'].includes(r)) return 'Transportation';

            // Food
            if (['breakfast', 'dinner', 'juice', 'lunch', 'snacks', 'teacoffee', 'tea', 'coffee', 'waterbottle'].includes(r)) return 'Food';

            // Accommodation
            if (['hotelroomrent', 'hotel', 'lodging', 'accommodation'].includes(r)) return 'Accommodation';

            // Local Travel
            if (['auto', 'bike', 'bus', 'cab', 'cabolaуberrapido', 'cabólauberrapido', 'localtrain', 'metro', 'taxi'].includes(r)) return 'Local Travel';

            // Miscellaneous
            if (['courier', 'stationary', 'stationery', 'entertainment', 'internetcharges'].includes(r)) return 'Miscellaneous';

            // Other
            if (['other', 'petrol', 'parking', 'toll'].includes(r)) return 'Other';

            return 'Other';
        };

        const groups = {};
        extractedRows.forEach(exp => {
            const groupId = exp.batchId || `SINGLE_${exp.id}`;
            if (!groups[groupId]) {
                groups[groupId] = {
                    id: exp.id,
                    batchId: exp.batchId,
                    title: exp.tripPurpose,
                    tripPurpose: exp.tripPurpose,
                    from: exp.from,
                    to: exp.to,
                    startDate: exp.startDate,
                    endDate: exp.endDate,
                    totalAmount: parseFloat(exp.totalClaim) || 0,
                    advancePaid: parseFloat(exp.advancePaid) || 0,
                    netAmount: parseFloat(exp.netAmount) || 0,
                    user: exp.creator,
                    status: exp.status,
                    created_at: exp.created_at,
                    isExtracted: true,
                    approvalComments: exp.approvalComments,
                    approvalDate: exp.approvalDate,
                    returnComments: exp.returnComments,
                    returnedAt: exp.returnedAt,
                    returnedBy: exp.returnedBy,
                    approver: exp.approver ? {
                        id: exp.approver.id,
                        firstName: exp.approver.firstName,
                        lastName: exp.approver.lastName,
                        role: exp.approver.role
                    } : null,
                    returner: exp.returner ? {
                        id: exp.returner.id,
                        firstName: exp.returner.firstName,
                        lastName: exp.returner.lastName,
                        role: exp.returner.role
                    } : null,
                    // ✅ NEW file adds this, OLD file does NOT
                    categoryAmounts: { Transportation: 0, Food: 0, Accommodation: 0, 'Local Travel': 0, Miscellaneous: 0, Other: 0 }
                };
            }
            // ✅ NEW file accumulates category amounts, OLD file does NOT
            const cat = mapCategory(exp.category);
            groups[groupId].categoryAmounts[cat] += parseFloat(exp.totalAmount) || 0;
        });

        const allExpenses = [...legacyRows, ...Object.values(groups)].sort((a, b) =>
            new Date(b.created_at) - new Date(a.created_at)
        );

        const pageNumber = parseInt(page);
        const limitNumber = parseInt(limit);
        const offset = (pageNumber - 1) * limitNumber;
        const rows = allExpenses.slice(offset, offset + limitNumber);

        res.status(200).json({
            success: true,
            total: allExpenses.length,
            count: rows.length,
            page: pageNumber,
            pages: Math.ceil(allExpenses.length / limitNumber),
            expenses: rows
        });
    })
);

router.get(
    "/overall-request",
    auth,
    asyncHandler(async (req, res) => {
        const { userId, page = 1, limit = 20 } = req.query;

        // Same role-based visibility rules as the ExtractedExpense route:
        // CEO/ADMIN and Accounts can see everyone (optionally filtered by userId),
        // MANAGER is scoped to their department, everyone else sees only their own.
        // NOTE: All three request models (AdvanceRequest, TravelRequest, AccommodationRequest)
        // use `userId` (not `createdBy`) as their FK, and the association alias is `requester`.
        const buildWhere = () => {
            const where = { isDeleted: false, status: "approved" };
            if (req.user.role === "CEO" || req.user.role === "ADMIN") {
                if (userId) where.userId = userId;
            } else if (req.user.department === "Accounts") {
                if (userId) where.userId = userId;
            } else if (req.user.role === "MANAGER") {
                where["$requester.department$"] = req.user.department;
                if (userId) where.userId = userId;
            } else {
                where.userId = req.user.id;
            }
            return where;
        };

        const creatorAdvInclude = [
            {
                model: NewUser,
                as: "requester",
                attributes: ["id", "firstName", "lastName", "email", "department"],
            },
        ];

        const creatorTRInclude = [
            {
                model: NewUser,
                as: "requester",
                attributes: ["id", "firstName", "lastName", "email", "department"],
            }
        ];

        const creatorAccInclude = [
            {
                model: NewUser,
                as: "requester",
                attributes: ["id", "firstName", "lastName", "email", "department"],
            }
        ];


        // Fetch all three approved request types in parallel.
        const [advanceRows, travelRows, accommodationRows] = await Promise.all([
            AdvanceRequest.findAll({
                where: buildWhere(),
                include: creatorAdvInclude,
                order: [["created_at", "DESC"]],
            }),
            TravelRequest.findAll({
                where: buildWhere(),
                include: creatorTRInclude,
                order: [["created_at", "DESC"]],
            }),
            AccommodationRequest.findAll({
                where: buildWhere(),
                include: creatorAccInclude,
                order: [["created_at", "DESC"]],
            }),
        ]);

        // Merge the three sets into one row per trip, keyed by tripId.
        // Falls back to a composite key if a record has no tripId, so it
        // still shows up as its own row rather than getting silently merged.
        const groups = {};

        const upsertGroup = (record, amountField) => {
            // Use userId as the grouping key since all three models use userId (not tripId).
            // Group by userId + tripPurpose + startDate to keep trips from different users separate.
            const key = record.tripId
                ? `TRIP_${record.tripId}`
                : `USER_${record.userId}_${record.tripPurpose || 'x'}_${record.startDate || ''}`;

            if (!groups[key]) {
                groups[key] = {
                    id: key,
                    userId: record.userId,
                    // Association is `as: 'requester'` — NOT `creator`
                    userName: record.requester
                        ? `${record.requester.firstName || ""} ${record.requester.lastName || ""}`.trim() || "Unknown"
                        : "Unknown",
                    dept: record.requester?.department || record.department || "-",
                    tripPurpose: record.tripPurpose || "-",
                    from: record.from || record.location || "-",
                    to: record.to || record.location || "-",
                    startDate: record.startDate,
                    endDate: record.endDate,
                    advanceReq: 0,
                    travelReq: 0,
                    accommodationReq: 0,
                };
            }

            groups[key][amountField] += parseFloat(record.totalAmount) || 0;

            // Backfill trip-level metadata in case one of the three request
            // types is missing it but another has it.
            if (groups[key].tripPurpose === "-" && record.tripPurpose) groups[key].tripPurpose = record.tripPurpose;
            if (groups[key].from === "-" && record.from) groups[key].from = record.from;
            if (groups[key].to === "-" && record.to) groups[key].to = record.to;
            if (!groups[key].startDate && record.startDate) groups[key].startDate = record.startDate;
            if (!groups[key].endDate && record.endDate) groups[key].endDate = record.endDate;
        };

        advanceRows.forEach((r) => upsertGroup(r, "advanceReq"));
        travelRows.forEach((r) => upsertGroup(r, "travelReq"));
        accommodationRows.forEach((r) => upsertGroup(r, "accommodationReq"));

        const allRequests = Object.values(groups).sort(
            (a, b) => new Date(b.startDate) - new Date(a.startDate)
        );

        const pageNumber = parseInt(page);
        const limitNumber = parseInt(limit);
        const offset = (pageNumber - 1) * limitNumber;
        const rows = allRequests.slice(offset, offset + limitNumber);

        res.status(200).json({
            success: true,
            total: allRequests.length,
            count: rows.length,
            page: pageNumber,
            pages: Math.ceil(allRequests.length / limitNumber),
            requests: rows,
        });
    })
);

router.get(
    "/extracted",
    auth,
    asyncHandler(async (req, res) => {
        const {
            status,
            startDate,
            endDate,
            userId,
            page = 1,
            limit = 20,
        } = req.query;

        // --- Role-based visibility (same rules as your main "/" route) ---
        let whereExtracted = { isDeleted: false, status: { [Op.ne]: 'draft' } };

        if (req.user.role === "CEO" || req.user.role === "ADMIN") {
            if (userId) whereExtracted.createdBy = userId;
        } else if (req.user.department === "Accounts") {
            if (userId) whereExtracted.createdBy = userId;
        } else if (req.user.role === "MANAGER") {
            whereExtracted['$creator.department$'] = req.user.department;
            if (userId) whereExtracted.createdBy = userId;
        } else {
            whereExtracted.createdBy = req.user.id;
        }

        if (status) whereExtracted.status = status;
        if (startDate) whereExtracted.startDate = { [Op.gte]: startDate };
        if (endDate) whereExtracted.endDate = { [Op.lte]: endDate };

        const extractedRows = await ExtractedExpense.findAll({
            where: whereExtracted,
            include: [
                { model: NewUser, as: "creator", attributes: ["id", "firstName", "lastName", "email", "department"] },
                { model: NewUser, as: "approver", attributes: ["id", "firstName", "lastName", "role"] },
                { model: NewUser, as: "returner", attributes: ["id", "firstName", "lastName", "role"] },
            ],
            order: [["created_at", "DESC"]],
        });

        // --- Category mapping (unchanged from your existing route) ---
        const mapCategory = (raw) => {
            if (!raw) return 'Other';
            const r = raw.toLowerCase().replace(/[\s_\-\/]/g, '').trim();

            if (['airtravel', 'autorickshaw', 'bustravel', 'traintravel'].includes(r)) return 'Transportation';
            if (['breakfast', 'dinner', 'juice', 'lunch', 'snacks', 'teacoffee', 'tea', 'coffee', 'waterbottle'].includes(r)) return 'Food';
            if (['hotelroomrent', 'hotel', 'lodging', 'accommodation'].includes(r)) return 'Accommodation';
            if (['auto', 'bike', 'bus', 'cab', 'cabolaуberrapido', 'cabólauberrapido', 'localtrain', 'metro', 'taxi'].includes(r)) return 'Local Travel';
            if (['courier', 'stationary', 'stationery', 'entertainment', 'internetcharges'].includes(r)) return 'Miscellaneous';
            if (['other', 'petrol', 'parking', 'toll'].includes(r)) return 'Other';

            return 'Other';
        };

        // --- Group by batchId (single-row expenses get their own group) ---
        const groups = {};
        extractedRows.forEach(exp => {
            const groupId = exp.batchId || `SINGLE_${exp.id}`;
            if (!groups[groupId]) {
                groups[groupId] = {
                    id: exp.id,
                    batchId: exp.batchId,
                    title: exp.tripPurpose,
                    tripPurpose: exp.tripPurpose,
                    from: exp.from,
                    to: exp.to,
                    startDate: exp.startDate,
                    endDate: exp.endDate,
                    totalAmount: parseFloat(exp.totalClaim) || 0,
                    advancePaid: parseFloat(exp.advancePaid) || 0,
                    netAmount: parseFloat(exp.netAmount) || 0,
                    user: exp.creator,
                    status: exp.status,
                    created_at: exp.created_at,
                    isExtracted: true,
                    approvalComments: exp.approvalComments,
                    approvalDate: exp.approvalDate,
                    returnComments: exp.returnComments,
                    returnedAt: exp.returnedAt,
                    returnedBy: exp.returnedBy,
                    approver: exp.approver ? {
                        id: exp.approver.id,
                        firstName: exp.approver.firstName,
                        lastName: exp.approver.lastName,
                        role: exp.approver.role,
                    } : null,
                    returner: exp.returner ? {
                        id: exp.returner.id,
                        firstName: exp.returner.firstName,
                        lastName: exp.returner.lastName,
                        role: exp.returner.role,
                    } : null,
                    categoryAmounts: { Transportation: 0, Food: 0, Accommodation: 0, 'Local Travel': 0, Miscellaneous: 0, Other: 0 },
                };
            }
            const cat = mapCategory(exp.category);
            groups[groupId].categoryAmounts[cat] += parseFloat(exp.totalAmount) || 0;
        });

        const allExpenses = Object.values(groups).sort((a, b) =>
            new Date(b.created_at) - new Date(a.created_at)
        );

        // --- Paginate the grouped (not raw) results ---
        const pageNumber = parseInt(page);
        const limitNumber = parseInt(limit);
        const offset = (pageNumber - 1) * limitNumber;
        const rows = allExpenses.slice(offset, offset + limitNumber);

        res.status(200).json({
            success: true,
            total: allExpenses.length,
            count: rows.length,
            page: pageNumber,
            pages: Math.ceil(allExpenses.length / limitNumber) || 1,
            expenses: rows,
        });
    })
);

router.delete(
    "/:id",
    auth,
    asyncHandler(async (req, res) => {

        const { reason } = req.body;

        // Only fetch the columns we need — avoids any association alias issues
        let mainRecord = await ExtractedExpense.findOne({
            where: { id: req.params.id },
            attributes: ["id", "batchId", "createdBy", "status", "isDeleted", "tripPurpose", "totalClaim"]
        });

        let isExtracted = true;
        let expense = mainRecord;

        if (!expense) {
            // Check legacy Expense table
            expense = await Expense.findByPk(req.params.id);
            isExtracted = false;
        }

        if (!expense) {
            return res.status(404).json({
                success: false,
                message: "Expense not found"
            });
        }

        const ownerId = isExtracted ? expense.createdBy : expense.userId;

        if (
            String(ownerId) !== String(req.user.id) &&
            req.user.role !== "ADMIN" && req.user.role !== "CEO"
        ) {
            return res.status(403).json({
                success: false,
                message: "Not authorized to delete this expense"
            });
        }

        if (isExtracted) {
            // Soft delete all items in the batch
            await ExtractedExpense.update(
                {
                    isDeleted: true,
                    deletedBy: req.user.id,
                    deletedAt: new Date(),
                    deletedReason: reason || "No reason provided"
                },
                {
                    where: { batchId: expense.batchId }
                }
            );
        } else {
            // Legacy delete
            await Expense.update(
                {
                    isDeleted: true,
                    deletedBy: req.user.id,
                    deletedAt: new Date(),
                    deletedReason: reason || "No reason provided"
                },
                {
                    where: { id: req.params.id }
                }
            );
        }



        // Notify admins if deleted by non-admin
        if (req.user.role !== "ADMIN" && req.user.role !== "CEO") {
            try {
                const admins = await NewUser.findAll({
                    where: {
                        role: { [Op.in]: ["ADMIN", "CEO"] },
                        isApproved: true
                    }
                });

                if (admins.length > 0) {
                    const fullName = `${req.user.firstName} ${req.user.lastName}`;
                    const notifications = admins.map(a => ({
                        recipientId: a.id,
                        type: "expense_deleted",
                        title: "Expense Deleted",
                        message: `${fullName} (${req.user.role}) has deleted an expense: ${expense.title}`,
                        expenseId: expense.id,
                        metadata: {
                            deletedByName: fullName,
                            expensePurpose: expense.tripPurpose,
                            expenseAmount: expense.totalClaim || 0,
                            deletedReason: reason || "No reason provided"
                        }
                    }));

                    await Notification.bulkCreate(notifications);

                    // Email Admins
                    for (const admin of admins) {
                        await sendEmail({
                            to: admin.email,
                            subject: `Expense Deleted: ${expense.title}`,
                            html: `
                                <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                                    <h2 style="color: #64748b;">Expense Deleted</h2>
                                    <p>Hello ${admin.firstName},</p>
                                    <p>The following expense has been deleted by <strong>${fullName}</strong>:</p>
                                    <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                                        <p><strong>Title:</strong> ${expense.tripPurpose}</p>
                                        <p><strong>Amount:</strong> ₹${(expense.totalClaim || 0).toLocaleString('en-IN')}</p>
                                        <p><strong>Reason:</strong> ${reason || "No reason provided"}</p>
                                    </div>
                                </div>
                            `
                        });
                    }
                }
            } catch (err) {
                console.error("Error sending delete notifications:", err);
            }
        }

        res.status(200).json({
            success: true,
            message: "Expense deleted successfully"
        });

    })
);

router.get(
    "/deleted",
    auth,
    asyncHandler(async (req, res) => {
        const {
            status,
            startDate,
            endDate,
            userId,
            page = 1,
            limit = 20,
            managerMode,
            adminMode,
            onlyExtracted
        } = req.query;

        const isManagerMode = managerMode === "true";
        const isAdminMode = adminMode === "true";

        if (onlyExtracted === 'true') {
            // Fetch only from ExtractedExpense
            let whereExtracted = { isDeleted: true };

            // ROLE LOGIC for ExtractedExpense
            if (req.user.role === "CEO") {
                if (userId) whereExtracted.createdBy = userId;
            } else if (req.user.role === "ADMIN") {
                if (isAdminMode) {
                    if (userId) whereExtracted.createdBy = userId;
                } else {
                    const team = await NewUser.findAll({
                        where: { managerId: req.user.id }
                    });
                    const teamIds = team.map(u => u.id);
                    whereExtracted.createdBy = {
                        [Op.in]: [...teamIds, req.user.id]
                    };
                }
            } else if (req.user.department === "Accounts") {
                if (userId) whereExtracted.createdBy = userId;
            } else if (req.user.role === "MANAGER") {
                if (isManagerMode) {
                    const team = await NewUser.findAll({
                        where: { managerId: req.user.id }
                    });
                    const teamIds = team.map(u => u.id);
                    whereExtracted.createdBy = {
                        [Op.in]: [...teamIds, req.user.id]
                    };
                } else {
                    whereExtracted.createdBy = req.user.id;
                }
            } else {
                whereExtracted.createdBy = req.user.id;
            }

            // FILTERS
            if (status) whereExtracted.status = status;
            if (startDate) whereExtracted.startDate = { [Op.gte]: startDate };
            if (endDate) whereExtracted.endDate = { [Op.lte]: endDate };

            const extractedRows = await ExtractedExpense.findAll({
                where: whereExtracted,
                include: [
                    { model: NewUser, as: "creator", attributes: ["id", "firstName", "lastName", "email", "role"] },
                    { model: NewUser, as: "deleter", attributes: ["id", "firstName", "lastName", "role"] }
                ],
                order: [["deletedAt", "DESC"]]
            });

            // Group by batchId
            const groups = {};
            extractedRows.forEach(exp => {
                const groupId = exp.batchId || `SINGLE_${exp.id}`;
                if (!groups[groupId]) {
                    groups[groupId] = {
                        id: exp.id,
                        batchId: exp.batchId,
                        title: exp.tripPurpose,
                        tripPurpose: exp.tripPurpose,
                        from: exp.from,
                        to: exp.to,
                        startDate: exp.startDate,
                        endDate: exp.endDate,
                        totalAmount: parseFloat(exp.totalClaim) || 0,
                        user: exp.creator,
                        status: exp.status,
                        deletedAt: exp.deletedAt,
                        deletedBy: exp.deletedBy,
                        deletedReason: exp.deletedReason,
                        deleter: exp.deleter ? {
                            id: exp.deleter.id,
                            firstName: exp.deleter.firstName,
                            lastName: exp.deleter.lastName,
                            role: exp.deleter.role
                        } : null,
                        approvalComments: exp.approvalComments,
                        returnComments: exp.returnComments,
                        isExtracted: true
                    };
                }
            });

            const allExpenses = Object.values(groups);
            const offset = (parseInt(page) - 1) * parseInt(limit);
            const rows = allExpenses.slice(offset, offset + parseInt(limit));

            res.status(200).json({
                success: true,
                count: rows.length,
                total: allExpenses.length,
                page: parseInt(page),
                pages: Math.ceil(allExpenses.length / parseInt(limit)),
                expenses: rows
            });
        } else {
            // Original logic for legacy expenses
            let where = { isDeleted: true };

            // ROLE LOGIC
            // FINANCE STAFF
            if (req.user.role === "STAFF" && req.user.department === "Accounts") {

                if (userId) where.userId = userId;

            }
            // FINANCE HEAD
            else if (req.user.role === "MANAGER" && req.user.department === "Accounts") {

                if (userId) where.userId = userId;

            } else if (req.user.role === "CEO") {

                if (userId) where.userId = userId;

            } else if (req.user.role === "ADMIN") {

                if (isAdminMode) {

                    if (userId) where.userId = userId;

                } else {

                    const team = await NewUser.findAll({
                        where: { managerId: req.user.id }
                    });

                    const teamIds = team.map(u => u.id);

                    where.userId = {
                        [Op.in]: [...teamIds, req.user.id]
                    };

                }

            } else if (req.user.role === "MANAGER") {

                if (isManagerMode) {

                    const team = await NewUser.findAll({
                        where: { managerId: req.user.id }
                    });

                    const teamIds = team.map(u => u.id);

                    where.userId = {
                        [Op.in]: [...teamIds, req.user.id]
                    };

                } else {

                    where.userId = req.user.id;

                }

            } else {

                where.userId = req.user.id;

            }

            // FILTERS
            if (status) where.status = status;

            if (startDate) {
                where.startDate = { [Op.gte]: startDate };
            }

            if (endDate) {
                where.endDate = { [Op.lte]: endDate };
            }

            const offset = (parseInt(page) - 1) * parseInt(limit);

            const { count, rows } = await Expense.findAndCountAll({
                where,
                include: [
                    {
                        model: NewUser,
                        as: "user",
                        attributes: ["id", "firstName", "lastName", "email", "role"]
                    }
                ],
                order: [["deletedAt", "DESC"]],
                limit: parseInt(limit),
                offset
            });

            res.status(200).json({
                success: true,
                count: rows.length,
                total: count,
                page: parseInt(page),
                pages: Math.ceil(count / parseInt(limit)),
                expenses: rows
            });
        }
    })
);

router.put(
    "/restore/:id",
    auth,
    asyncHandler(async (req, res) => {

        const expense = await ExtractedExpense.findByPk(req.params.id);

        if (!expense) {
            return res.status(404).json({
                success: false,
                message: "Expense not found"
            });
        }

        if (!expense.isDeleted) {
            return res.status(400).json({
                success: false,
                message: "Expense is not deleted"
            });
        }

        // Restore ALL records in the same batch
        const batchId = expense.batchId;
        if (batchId) {
            await ExtractedExpense.update(
                {
                    isDeleted: false,
                    deletedBy: null,
                    deletedAt: null,
                    deletedReason: null
                },
                { where: { batchId } }
            );
        } else {
            // Single record (no batch)
            expense.isDeleted = false;
            expense.deletedBy = null;
            expense.deletedAt = null;
            expense.deletedReason = null;
            await expense.save();
        }

        // ── Notifications ──
        try {
            const owner = await NewUser.findByPk(expense.createdBy || expense.userId);
            const restorer = await NewUser.findByPk(req.user.id);

            if (owner) {
                await Notification.create({
                    recipientId: owner.id,
                    type: "expense_restored",
                    title: "Expense Restored",
                    message: `Your expense "${expense.tripPurpose || expense.title}" has been restored by ${restorer?.firstName || 'Admin'}.`,
                    expenseId: expense.id,
                    metadata: { status: expense.status, restorer: restorer?.firstName }
                });

                await sendEmail({
                    to: owner.email,
                    subject: `Expense Restored: ${expense.tripPurpose || expense.title}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #0ea5e9;">Expense Restored</h2>
                            <p>Hello ${owner.firstName},</p>
                            <p>Your expense report <strong>"${expense.tripPurpose || expense.title}"</strong> has been restored by <strong>${restorer?.firstName} ${restorer?.lastName}</strong>.</p>
                            <p>It is now back in the list and its status is <strong>${expense.status.replace(/_/g, ' ').toUpperCase()}</strong>.</p>
                        </div>
                    `
                });
            }
        } catch (notifErr) {
            console.error('Error sending restore notifications:', notifErr);
        }

        res.status(200).json({
            success: true,
            message: "Expense batch restored successfully",
            status: expense.status
        });

    })
);

router.put(
    "/update/:id",
    auth,
    asyncHandler(async (req, res) => {

        const getInitialApprovalStatus = (creatorRole, creatorDept) => {
            const role = String(creatorRole || '').toUpperCase();
            const dept = String(creatorDept || '');

            if (role === 'CEO' || role === 'ADMIN') return 'pending_payment';
            if (role === 'MANAGER') {
                return (dept === 'Accounts' || dept === 'Sales') ? 'pending_ceo' : 'pending_finance';
            }
            return 'pending_manager';
        };

        // Determine which model to use based on status
        let expense;
        let Model;

        // First, try to find in ExtractedExpense (for draft expenses)
        expense = await ExtractedExpense.findByPk(req.params.id, {
            include: [{ model: NewUser, as: "creator", attributes: ["id", "role", "department", "managerId"] }]
        });

        if (expense) {
            Model = ExtractedExpense;
        } else {
            // If not found in ExtractedExpense, try Expense logic (legacy)
            expense = await Expense.findByPk(req.params.id, {
                include: [{ model: NewUser, as: "user", attributes: ["id", "role", "department", "managerId"] }]
            });
            Model = Expense;
        }

        // 1️⃣ Check existence
        if (!expense) {
            return res.status(404).json({
                success: false,
                message: "Expense not found"
            });
        }

        // 2️⃣ Authorization
        const ownerId = expense.createdBy || expense.userId;
        const creator = expense.creator || expense.user;

        const isOwner = String(ownerId) === String(req.user.id);
        const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'CEO';
        const isDeptManager = req.user.role === 'MANAGER' && creator && req.user.department === creator.department;

        if (!isOwner && !isAdmin && !isDeptManager) {
            return res.status(403).json({
                success: false,
                message: "Not authorized to update this expense"
            });
        }

        // 3️⃣ Restrict update based on status
        const editableStatuses = [
            'draft',
            'returned',
            'on_hold',
            'pending_manager',
            'pending_finance',
            'pending_ceo',
            'pending_payment'
        ];

        if (!editableStatuses.includes(expense.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot update expense - it is currently ${expense.status.replace(/_/g, " ")}`
            });
        }

        // 4️⃣ Status checks
        const wasReturned = expense.status === "returned";

        const updateData = { ...req.body };
        const creatorRole = creator?.role || req.user.role;
        const creatorDept = creator?.department || req.user.department;
        const resetStatus = getInitialApprovalStatus(creatorRole, creatorDept);

        // If a non-draft expense is edited, restart approval from creator's first stage.
        if (expense.status !== 'draft') {
            updateData.status = resetStatus;
        } else {
            // Draft can remain draft unless user explicitly submits.
            // Check if status is 'pending' or starts with 'pending_' (e.g. pending_manager, pending_finance)
            if (updateData.status && (updateData.status === 'pending' || updateData.status.startsWith('pending_'))) {
                updateData.status = resetStatus;
            } else {
                updateData.status = 'draft';
            }
        }

        // 5️⃣ Handle Updates based on Model Type
        if (Model === ExtractedExpense) {
            const batchId = expense.batchId;
            let totalClaimValue = 0;
            let dailyExpenses = req.body.dailyExpenses;

            const normalizeDateKey = (dateVal) => {
                if (!dateVal) return '';
                const str = String(dateVal);

                // DD-MM-YYYY
                const ddmmyyyy = str.match(/^(\d{2})-(\d{2})-(\d{4})$/);
                if (ddmmyyyy) {
                    const [, dd, mm, yyyy] = ddmmyyyy;
                    return `${yyyy}-${mm}-${dd}`;
                }

                // ISO or parseable date
                const parsed = new Date(str);
                if (!isNaN(parsed.getTime())) {
                    return parsed.toISOString().slice(0, 10);
                }

                // fallback for strings like yyyy-mm-ddT...
                if (str.includes('T')) return str.split('T')[0];
                return str;
            };

            if (typeof dailyExpenses === "string") {
                try {
                    dailyExpenses = JSON.parse(dailyExpenses);
                } catch (e) {
                    dailyExpenses = null;
                }
            }

            // Build bill path buckets by date (and category) from incoming dailyExpenses.
            const uploadsDir = path.join(process.cwd(), 'uploads', 'expensesFile');
            if (!fs.existsSync(uploadsDir)) {
                fs.mkdirSync(uploadsDir, { recursive: true });
            }

            const billBucketsByDate = new Map();
            const billIndexByDate = new Map();
            const billCategoryIndexByDate = new Map();
            if (Array.isArray(dailyExpenses)) {
                for (const day of dailyExpenses) {
                    const dateKey = normalizeDateKey(day?.date);
                    if (!dateKey) continue;

                    const attachments = Array.isArray(day?.billAttachments) ? day.billAttachments : [];
                    const bucket = {
                        all: [],
                        byCategory: new Map()
                    };

                    for (const att of attachments) {
                        let attachmentPath = att?.imagePath || att?.image_path || att?.path || null;
                        if (att?.imagePath) {
                            const attCategory = att?.category ? String(att.category).trim() : null;
                            const meta = { imagePath: att.imagePath, category: attCategory };
                            bucket.all.push(meta);
                            if (attCategory) {
                                const catList = bucket.byCategory.get(attCategory) || [];
                                catList.push(meta);
                                bucket.byCategory.set(attCategory, catList);
                            }
                            continue;
                        }

                        const dataUrl = att?.url;
                        if (!attachmentPath && (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:'))) continue;

                        if (!attachmentPath) {
                            const match = dataUrl.match(/^data:(.+?);base64,(.+)$/);
                            if (!match) continue;

                            const mimeType = match[1] || 'application/octet-stream';
                            const base64Data = match[2];
                            const ext = mimeType.includes('/') ? mimeType.split('/')[1] : 'bin';
                            const baseName = String(att?.filename || `bill-${Date.now()}`)
                                .replace(/\.[^/.]+$/, '')
                                .replace(/\s+/g, '_')
                                .replace(/[^a-zA-Z0-9._-]/g, '');
                            const safeName = baseName || `bill-${Date.now()}`;
                            const fileName = `${Date.now()}-${Math.floor(Math.random() * 1e9)}-${safeName}.${ext}`;
                            const filePath = path.join(uploadsDir, fileName);

                            try {
                                fs.writeFileSync(filePath, base64Data, 'base64');
                                attachmentPath = `/uploads/expensesFile/${fileName}`;
                            } catch (err) {
                                console.error('Failed to save bill attachment', err);
                                attachmentPath = null;
                            }
                        }

                        if (!attachmentPath) continue;

                        const attCategory = att?.category ? String(att.category).trim() : null;
                        const meta = { imagePath: attachmentPath, category: attCategory };
                        bucket.all.push(meta);
                        if (attCategory) {
                            const catList = bucket.byCategory.get(attCategory) || [];
                            catList.push(meta);
                            bucket.byCategory.set(attCategory, catList);
                        }
                    }

                    if (bucket.all.length > 0) {
                        billBucketsByDate.set(dateKey, bucket);
                    }
                }
            }

            if (Array.isArray(dailyExpenses)) {
                // Update or Create each item in the batch based on dailyExpenses array from frontend
                for (const day of dailyExpenses) {
                    const categories = day.expenses || {};

                    for (const [categoryKey, categoryValue] of Object.entries(categories)) {
                        // categoryValue can be an array of objects or a single value
                        const items = Array.isArray(categoryValue) ? categoryValue : [{ amount: categoryValue }];

                        for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
                            const item = items[itemIndex];
                            const itemAmount = parseFloat(item.amount || item) || 0;
                            if (itemAmount === 0 && !item.id) continue; // Skip empty new items

                            totalClaimValue += itemAmount;

                            const entryDate = item.date || day.date;
                            const dateKey = normalizeDateKey(entryDate);
                            const dateBillBucket = billBucketsByDate.get(dateKey);

                            let selectedBill = null;
                            const normalizedCategory = categoryKey ? String(categoryKey).trim() : '';

                            if (dateBillBucket && normalizedCategory) {
                                const categoryBills = dateBillBucket.byCategory.get(normalizedCategory) || [];
                                if (categoryBills.length > 0) {
                                    let categoryIdxMap = billCategoryIndexByDate.get(dateKey);
                                    if (!categoryIdxMap) {
                                        categoryIdxMap = new Map();
                                        billCategoryIndexByDate.set(dateKey, categoryIdxMap);
                                    }
                                    const categoryIdx = categoryIdxMap.get(normalizedCategory) || 0;
                                    selectedBill = categoryBills[Math.min(categoryIdx, categoryBills.length - 1)] || null;
                                    categoryIdxMap.set(normalizedCategory, categoryIdx + 1);
                                }
                            }

                            if (!selectedBill && dateBillBucket) {
                                const allBills = dateBillBucket.all || [];
                                const currentBillIndex = billIndexByDate.get(dateKey) || 0;
                                selectedBill = allBills[Math.min(currentBillIndex, allBills.length - 1)] || null;
                                if (allBills.length > 0) {
                                    billIndexByDate.set(dateKey, currentBillIndex + 1);
                                }
                            }

                            const itemUpdateData = {
                                category: categoryKey,
                                merchant: item.details || item.merchant || 'Unknown',
                                date: entryDate,
                                totalAmount: itemAmount,
                                extractedData: {
                                    ...item,
                                    Category: categoryKey,
                                    Description: item.details || item.description,
                                    Date: entryDate,
                                    BillCategory: selectedBill?.category || categoryKey,
                                    totalAmount: itemAmount
                                }
                            };

                            if (selectedBill?.imagePath) {
                                itemUpdateData.imagePath = selectedBill.imagePath;
                            }

                            if (item.id && !String(item.id).startsWith('custom-')) {
                                // Update existing record
                                await ExtractedExpense.update(itemUpdateData, {
                                    where: { id: item.id }
                                });
                            } else {
                                // Create new record for this batch
                                await ExtractedExpense.create({
                                    ...itemUpdateData,
                                    batchId: batchId,
                                    createdBy: req.user.id,
                                    status: updateData.status || expense.status,
                                    tripPurpose: updateData.title || updateData.tripPurpose || expense.tripPurpose,
                                    from: updateData.from || expense.from,
                                    to: updateData.to || expense.to,
                                    startDate: updateData.startDate || expense.startDate,
                                    endDate: updateData.endDate || expense.endDate,
                                    advancePaid: parseFloat(updateData.advancePaid) || expense.advancePaid || 0,
                                    totalClaim: totalClaimValue,
                                    netAmount: totalClaimValue - (parseFloat(updateData.advancePaid) || 0)
                                });
                            }
                        }
                    }
                }
            } else {
                // If dailyExpenses not provided, just sum up current database items
                const currentItems = await ExtractedExpense.findAll({ where: { batchId } });
                totalClaimValue = currentItems.reduce((sum, item) => sum + (parseFloat(item.totalAmount) || 0), 0);
            }

            const finalAdvancePaid = parseFloat(updateData.advancePaid) || 0;
            const finalImportedSettlement = parseFloat(updateData.importedSettlement) || expense.importedSettlement || 0;
            const finalNetAmount = totalClaimValue - (finalAdvancePaid + finalImportedSettlement);

            const incomingItemIds = new Set();
            if (Array.isArray(dailyExpenses)) {
                for (const day of dailyExpenses) {
                    for (const categoryValue of Object.values(day.expenses || {})) {
                        const items = Array.isArray(categoryValue) ? categoryValue : [];
                        for (const item of items) {
                            if (item?.id && !String(item.id).startsWith('custom-') && !String(item.id).startsWith('imp-')) {
                                incomingItemIds.add(String(item.id));
                            }
                        }
                    }
                }
            }

            const existingBatchRows = await ExtractedExpense.findAll({
                where: { batchId },
                attributes: ['id', 'imagePath']
            });

            const rowsToDelete = existingBatchRows.filter(row => !incomingItemIds.has(String(row.id)));

            for (const row of rowsToDelete) {
                if (row.imagePath) {
                    const filePath = path.join(process.cwd(), row.imagePath.replace(/^\//, ''));
                    fs.unlink(filePath, () => { }); // best-effort cleanup, ignore errors
                }
            }

            if (rowsToDelete.length > 0) {
                await ExtractedExpense.destroy({ where: { id: rowsToDelete.map(r => r.id) } });
            }

            // Update common fields for ALL records in the batch (Atomic replacement to prevent duplication)
            const batchUpdateData = {
                tripPurpose: updateData.title || updateData.tripPurpose || expense.tripPurpose,
                from: updateData.from || expense.from,
                to: updateData.to || expense.to,
                startDate: updateData.startDate || expense.startDate,
                endDate: updateData.endDate || expense.endDate,
                advancePaid: finalAdvancePaid,
                importedSettlement: finalImportedSettlement,
                totalClaim: totalClaimValue,
                netAmount: finalNetAmount,
                notes: updateData.notes || expense.notes,
                status: updateData.status || expense.status
            };

            await ExtractedExpense.update(batchUpdateData, {
                where: { batchId: batchId }
            });

        } else {
            // Legacy Expense model update
            await Model.update(updateData, { where: { id: req.params.id } });
        }

        // Fetch the updated expense for response
        const updatedExpense = await Model.findByPk(req.params.id);

        // 6️⃣ Notifications (only if returned → pending)
        if (wasReturned && String(updateData.status || '').startsWith('pending')) {
            const user = await NewUser.findByPk(req.user.id);
            const mgrId = user?.managerId;
            const manager = mgrId ? await NewUser.findByPk(mgrId) : null;

            if (mgrId && manager) {
                await Notification.create({
                    recipientId: mgrId,
                    type: "expense_resubmitted",
                    title: "Expense Resubmitted After Correction",
                    message: `${user.firstName} ${user.lastName} has resubmitted the corrected expense "${updateData.title || expense.title || "Untitled"}"`,
                    expenseId: expense.id,
                    metadata: {
                        employeeName: user.firstName + " " + user.lastName,
                        expensePurpose: updateData.title || expense.title,
                        expenseAmount: updatedExpense.totalClaim || updatedExpense.totalAmount || 0
                    }
                });

                await sendEmail({
                    to: manager.email,
                    subject: `Expense Resubmitted: ${updateData.title || expense.title}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #0f172a;">Expense Resubmitted</h2>
                            <p>Hello ${manager.firstName},</p>
                            <p><strong>${user.firstName} ${user.lastName}</strong> has corrected and resubmitted the expense report <strong>"${updateData.title || expense.title}"</strong> for your review.</p>
                            <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                                <p><strong>Total Amount:</strong> ₹${(updatedExpense.totalClaim || updatedExpense.totalAmount || 0).toLocaleString('en-IN')}</p>
                                <p><strong>Status:</strong> PENDING MANAGER</p>
                            </div>
                            <p>Please login to the system to review this expense.</p>
                        </div>
                    `
                });
            }
        }

        // 7️⃣ Response
        res.status(200).json({
            success: true,
            message: "Expense updated successfully",
            expense: updatedExpense
        });

    })
);

router.delete(
    "/permanent/:id",
    auth,
    asyncHandler(async (req, res) => {

        // Try ExtractedExpense first (new flow)
        let expense = await ExtractedExpense.findByPk(req.params.id);
        let isExtracted = true;

        if (!expense) {
            expense = await Expense.findByPk(req.params.id);
            isExtracted = false;
        }

        if (!expense) {
            return res.status(404).json({
                success: false,
                message: "Expense not found"
            });
        }

        if (!expense.isDeleted) {
            return res.status(400).json({
                success: false,
                message: "Expense must be soft-deleted first before permanent deletion"
            });
        }

        if (isExtracted && expense.batchId) {
            // Destroy all records in the batch
            await ExtractedExpense.destroy({ where: { batchId: expense.batchId } });
        } else {
            await expense.destroy();
        }

        // ── Notifications ──
        try {
            const ownerId = expense.createdBy || expense.userId;
            const owner = ownerId ? await NewUser.findByPk(ownerId) : null;
            const deletor = await NewUser.findByPk(req.user.id);

            if (owner) {
                await Notification.create({
                    recipientId: owner.id,
                    type: "expense_permanent_delete",
                    title: "Expense Permanently Deleted",
                    message: `Your expense "${expense.tripPurpose || expense.title}" has been permanently deleted from the system by ${deletor?.firstName || 'Admin'}.`,
                    expenseId: null,
                    metadata: { title: expense.tripPurpose || expense.title, amount: expense.totalClaim || expense.totalAmount }
                });

                await sendEmail({
                    to: owner.email,
                    subject: `Permanently Deleted: ${expense.tripPurpose || expense.title}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #475569;">Permanent Deletion</h2>
                            <p>Hello ${owner.firstName},</p>
                            <p>Notice: Your expense report <strong>"${expense.tripPurpose || expense.title}"</strong> has been permanently deleted from the system.</p>
                            <p>This action was performed by <strong>${deletor?.firstName} ${deletor?.lastName}</strong>.</p>
                        </div>
                    `
                });
            }
        } catch (notifErr) {
            console.error('Error sending permanent delete notifications:', notifErr);
        }

        res.status(200).json({
            success: true,
            message: "Expense permanently deleted"
        });

    })
);

router.get(
    "/my-expenses",
    auth,
    asyncHandler(async (req, res) => {
        const { page = 1, limit = 20, onlyExtracted } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        let allExpenses = [];

        if (onlyExtracted === 'true') {
            // Fetch only Extracted Expenses (non-draft)
            const extractedExpenses = await ExtractedExpense.findAll({
                where: {
                    createdBy: req.user.id,
                    isDeleted: false,
                    status: { [Op.ne]: 'draft' }
                },
                include: [
                    {
                        model: NewUser,
                        as: "creator",
                        attributes: ["id", "firstName", "lastName", "role"]
                    }
                ],
                order: [["created_at", "DESC"]]
            });

            // Group Extracted Expenses by batchId
            const groups = {};
            extractedExpenses.forEach(exp => {
                const groupId = exp.batchId || `SINGLE_${exp.id}`;
                if (!groups[groupId]) {
                    groups[groupId] = {
                        id: exp.id, // Primary ID for the batch
                        batchId: exp.batchId,
                        title: exp.tripPurpose,
                        tripPurpose: exp.tripPurpose,
                        from: exp.from,
                        to: exp.to,
                        startDate: exp.startDate,
                        endDate: exp.endDate,
                        totalAmount: parseFloat(exp.totalClaim) || 0,
                        advancePaid: parseFloat(exp.advancePaid) || 0,
                        netAmount: parseFloat(exp.netAmount) || 0,
                        status: exp.status,
                        created_at: exp.created_at,
                        updated_at: exp.updated_at,
                        user: exp.creator,
                        isExtracted: true,
                        billSent: exp.billSent,
                        courierBillPath: exp.courierBillPath,
                        trackId: exp.trackId
                    };
                }
            });

            allExpenses = Object.values(groups);
        } else {
            // Fetch Legacy Expenses
            const legacyExpenses = await Expense.findAll({
                where: {
                    userId: req.user.id,
                    isDeleted: false
                },
                include: [
                    {
                        model: NewUser,
                        as: "user",
                        attributes: ["id", "firstName", "lastName", "role"]
                    }
                ],
                order: [["created_at", "DESC"]]
            });

            // Fetch Extracted Expenses (non-draft)
            const extractedExpenses = await ExtractedExpense.findAll({
                where: {
                    createdBy: req.user.id,
                    isDeleted: false,
                    status: { [Op.ne]: 'draft' }
                },
                include: [
                    {
                        model: NewUser,
                        as: "creator",
                        attributes: ["id", "firstName", "lastName", "role"]
                    }
                ],
                order: [["created_at", "DESC"]]
            });

            // Group Extracted Expenses by batchId
            const groups = {};
            extractedExpenses.forEach(exp => {
                const groupId = exp.batchId || `SINGLE_${exp.id}`;
                if (!groups[groupId]) {
                    groups[groupId] = {
                        id: exp.id, // Primary ID for the batch
                        batchId: exp.batchId,
                        title: exp.tripPurpose,
                        tripPurpose: exp.tripPurpose,
                        from: exp.from,
                        to: exp.to,
                        startDate: exp.startDate,
                        endDate: exp.endDate,
                        totalAmount: parseFloat(exp.totalClaim) || 0,
                        advancePaid: parseFloat(exp.advancePaid) || 0,
                        netAmount: parseFloat(exp.netAmount) || 0,
                        status: exp.status,
                        created_at: exp.created_at,
                        updated_at: exp.updated_at,
                        user: exp.creator,
                        isExtracted: true,
                        billSent: exp.billSent,
                        courierBillPath: exp.courierBillPath,
                        trackId: exp.trackId
                    };
                }
            });

            const groupedExtracted = Object.values(groups);

            // Combine and Sort
            allExpenses = [...legacyExpenses, ...groupedExtracted];
        }

        allExpenses.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        // Manual pagination for combined results
        const total = allExpenses.length;
        const rows = allExpenses.slice(offset, offset + parseInt(limit));

        res.status(200).json({
            success: true,
            count: rows.length,
            total: total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit)),
            expenses: rows,
        });
    })
);


router.get(
    "/batch/:batchId",
    auth,
    asyncHandler(async (req, res) => {
        const batchId = req.params.batchId;
        const expenses = await ExtractedExpense.findAll({
            where: {
                batchId,
                isDeleted: false
            },
            include: [
                {
                    model: NewUser,
                    as: 'creator',
                    attributes: ['id', 'username', 'email', 'role', 'department', 'firstName', 'lastName']
                }
            ],
            order: [['date', 'ASC']]
        });

        if (!expenses || expenses.length === 0) {
            return res.status(404).json({ success: false, message: 'Expense batch not found' });
        }

        const parsedExpenses = expenses.map(item => {
            const plainItem = item.get({ plain: true });
            if (typeof plainItem.extractedData === 'string') {
                try {
                    plainItem.extractedData = JSON.parse(plainItem.extractedData);
                } catch (e) {
                    plainItem.extractedData = {};
                }
            }
            return plainItem;
        });

        const representation = parsedExpenses[0];

        return res.json({
            success: true,
            expenses: parsedExpenses,
            batch: {
                batchId: representation.batchId,
                tripPurpose: representation.tripPurpose,
                from: representation.from,
                to: representation.to,
                startDate: representation.startDate,
                endDate: representation.endDate,
                advancePaid: parseFloat(representation.advancePaid) || 0,
                totalClaim: parseFloat(representation.totalClaim) || 0,
                netAmount: parseFloat(representation.netAmount) || 0,
                status: representation.status,
                extractedData: representation.extractedData,
                managerApproval: representation.managerApproval,
                financeApproval: representation.financeApproval,
                ceoApproval: representation.ceoApproval,
                paymentCleared: representation.paymentCleared,
                approvalComments: representation.approvalComments,
                returnComments: representation.returnComments,
                billSent: representation.billSent,
                categoryAmounts: {
                    Transportation: 0,
                    Food: 0,
                    Accommodation: 0,
                    'Local Travel': 0,
                    Miscellaneous: 0,
                    Other: 0
                }
            }
        });
    })
);

router.get(
    "/getExpenses/:id",
    auth,
    asyncHandler(async (req, res) => {
        // First try to find the record in ExtractedExpense (AI flow)
        let mainRecord = await ExtractedExpense.findByPk(req.params.id, {
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "username", "email", "role", "department", "firstName", "lastName"]
                }
            ]
        });

        let expenseData = null;

        if (mainRecord) {
            // Fetch the whole batch. If this record is deleted, include deleted items
            // so deleted reports still show full summary + daily breakdown in MyExpenses view.
            const batchWhere = mainRecord.batchId
                ? { batchId: mainRecord.batchId }
                : { id: mainRecord.id };

            if (mainRecord.isDeleted) {
                batchWhere.isDeleted = true;
            } else {
                batchWhere.isDeleted = false;
            }

            const batchItems = await ExtractedExpense.findAll({
                where: batchWhere,
                order: [['date', 'ASC']]
            });

            // Reconstruct as a batch-style expense for the UI
            // Map the "creator" association to "user" to match UI expectation
            const creator = mainRecord.creator ? mainRecord.creator.get({ plain: true }) : null;

            // Transform items into dailyExpenses structure
            const dailyGroups = {};
            batchItems.forEach(item => {
                const dateKey = item.date || 'N/A';
                if (!dailyGroups[dateKey]) {
                    dailyGroups[dateKey] = {
                        date: item.date,
                        expenses: {},
                        extractedItems: [],
                        dailyTotal: 0,
                        billAttachments: []
                    };
                }

                const amount = parseFloat(item.totalAmount) || 0;
                let exd = {};
                try {
                    if (typeof item.extractedData === 'string') {
                        exd = JSON.parse(item.extractedData);
                    } else if (item.extractedData && typeof item.extractedData === 'object') {
                        exd = item.extractedData;
                    }
                } catch (error) {
                    console.error('Error parsing extractedData for item', item.id, error);
                    exd = {};
                }

                // Helper function to find field value case-insensitively
                const findField = (obj, possibleNames) => {
                    for (const name of possibleNames) {
                        if (obj[name] !== undefined) return obj[name];
                        if (obj[name.toLowerCase()] !== undefined) return obj[name.toLowerCase()];
                        if (obj[name.toUpperCase()] !== undefined) return obj[name.toUpperCase()];
                    }
                    return null;
                };

                // Build a clean item detail from the extractedData and top-level fields
                const itemDetail = {
                    ...exd, // Spread all raw AI data so nothing is lost
                    id: item.id,
                    category: item.category || exd.Category || exd.category || 'Other',
                    type: exd.Type || exd.type || '',
                    date: item.date || exd.Date || exd.date || '',
                    from: exd.From || exd.from || exd.Source || exd.source || item.from || '',
                    to: exd.To || exd.to || exd.Destination || exd.destination || item.to || '',
                    totalAmount: amount,
                    description: findField(exd, ['Description', 'description', 'desc']) || item.merchant || 'No description available',
                    BillSource: findField(exd, ['BillSource', 'billsource', 'billSource']) || 'No',
                    imagePath: item.imagePath || '',
                    TravelRoute: findField(exd, ['Travel Route', 'travelroute', 'travelRoute', 'TravelRoute', 'route', 'Route']) || '',
                    // Item-level approval status — used by MyExpenses.js to show rejected bills in red
                    _itemStatus: item.status || 'draft',
                    _rejectedReason: item.rejectedReason || '',
                    _isDeclined: item.status === 'rejected',
                    isDeleted: item.isDeleted,
                };

                dailyGroups[dateKey].extractedItems.push(itemDetail);

                // Only count non-rejected items towards category/daily totals
                if (item.status !== 'rejected') {
                    dailyGroups[dateKey].expenses[item.category] = (dailyGroups[dateKey].expenses[item.category] || 0) + amount;
                    dailyGroups[dateKey].dailyTotal += amount;
                }

                if (item.imagePath) {
                    const existingAttachment = dailyGroups[dateKey].billAttachments.find(
                        (attachment) => attachment.imagePath === item.imagePath
                    );

                    if (!existingAttachment) {
                        dailyGroups[dateKey].billAttachments.push({
                            imagePath: item.imagePath,
                            originalName: item.merchant || 'bill_image',
                            category: findField(exd, ['BillCategory', 'billCategory']) || item.category || null
                        });
                    }
                }
            });

            expenseData = {
                id: mainRecord.id,
                batchId: mainRecord.batchId,
                title: mainRecord.tripPurpose, // UI uses title
                tripPurpose: mainRecord.tripPurpose,
                category: mainRecord.category, // needed for isRenewal detection
                date: mainRecord.date,           // recharge/billing date for renewals
                from: mainRecord.from,
                to: mainRecord.to,
                startDate: mainRecord.startDate,
                endDate: mainRecord.endDate,
                totalAmount: parseFloat(mainRecord.totalAmount) || parseFloat(mainRecord.totalClaim) || 0,
                totalClaim: parseFloat(mainRecord.totalClaim) || 0,
                advancePaid: parseFloat(mainRecord.advancePaid) || 0,
                importedSettlement: parseFloat(mainRecord.importedSettlement) || 0,
                netAmount: parseFloat(mainRecord.netAmount) || 0,
                previousBalanceDue: parseFloat(mainRecord.previousBalanceDue) || 0,
                status: mainRecord.status,
                notes: mainRecord.notes,
                imagePath: mainRecord.imagePath,
                createdAt: mainRecord.createdAt,
                // Renewal metadata fields
                renewal_data: mainRecord.renewal_data,
                wifi_plan: mainRecord.wifi_plan,
                dailyExpenses: Object.values(dailyGroups),
                user: creator, // Map creator -> user
                userId: mainRecord.createdBy,
                // Approval fields
                managerApproval: mainRecord.managerApproval,
                financeApproval: mainRecord.financeApproval,
                ceoApproval: mainRecord.ceoApproval,
                paymentCleared: mainRecord.paymentCleared,
                returnComments: mainRecord.returnComments,
                returnedAt: mainRecord.returnedAt,
                approvalComments: mainRecord.approvalComments,
                approvalDate: mainRecord.approvalDate
            };
        } else {
            // Fallback to legacy Expense table if not found in ExtractedExpense
            const legacyExpense = await Expense.findByPk(req.params.id, {
                include: [
                    {
                        model: NewUser,
                        as: "user",
                        attributes: ["id", "username", "email", "role", "department", "firstName", "lastName"]
                    }
                ]
            });

            if (!legacyExpense) {
                return res.status(404).json({ success: false, message: "Expense not found" });
            }
            expenseData = legacyExpense.get({ plain: true });
        }

        // --- Role checks ---
        const isFinance = req.user.role === "STAFF" && req.user.department === "Accounts";
        const isFinanceHead = req.user.role === "MANAGER" && req.user.department === "Accounts";
        const isManagerOrAdmin = ["MANAGER", "ADMIN", "CEO"].includes(req.user.role);

        if (
            String(expenseData.userId || expenseData.createdBy) !== String(req.user.id) &&
            !isManagerOrAdmin && !isFinance && !isFinanceHead
        ) {
            return res.status(403).json({ success: false, message: "Not authorized to view this expense" });
        }

        // --- Resolve Names for all Approval Stages ---
        const approverIds = new Set();
        ['managerApproval', 'financeApproval', 'ceoApproval', 'paymentCleared'].forEach(field => {
            const val = expenseData[field];
            if (val) {
                try {
                    const parsed = typeof val === 'string' ? JSON.parse(val) : val;
                    if (parsed.approvedBy) approverIds.add(parsed.approvedBy);
                    if (parsed.clearedBy) approverIds.add(parsed.clearedBy);
                } catch (e) { /* ignore */ }
            }
        });

        const approvers = await NewUser.findAll({
            where: { id: Array.from(approverIds) },
            attributes: ['id', 'firstName', 'lastName']
        });

        const approverMap = {};
        approvers.forEach(u => {
            approverMap[u.id] = `${u.firstName} ${u.lastName}`;
        });

        ['managerApproval', 'financeApproval', 'ceoApproval', 'paymentCleared'].forEach(field => {
            if (expenseData[field]) {
                try {
                    const parsed = typeof expenseData[field] === 'string' ? JSON.parse(expenseData[field]) : expenseData[field];
                    const id = parsed.approvedBy || parsed.clearedBy;
                    if (id && approverMap[id]) {
                        parsed.approvedByName = approverMap[id];
                        parsed.clearedByName = approverMap[id];
                    }
                    expenseData[field] = parsed;
                } catch (e) { /* ignore */ }
            }
        });

        res.status(200).json({
            success: true,
            expense: expenseData
        });
    })
);


router.get(
    "/pending",
    auth,
    asyncHandler(async (req, res) => {

        const { page = 1, limit = 20 } = req.query;
        const role = req.user.role;
        const department = req.user.department;

        let where = {};
        where.isDeleted = false;

        if (role === "CEO") {
            where.status = "pending_ceo";
        }
        else if (department === "Accounts" && role === "MANAGER") {
            where.status = "pending_payment";
        }
        else if (department === "Accounts" && role === "STAFF") {
            where.status = "pending_finance";
        }
        else if (role === "MANAGER") {
            where.status = "pending_manager";
            where['$creator.department$'] = department;
        }
        else if (role === "ADMIN") {
            // ADMIN sees all pending statuses
            where.status = { [Op.in]: ["pending_manager", "pending_finance", "pending_ceo", "pending_payment"] };
        }
        else {
            where.createdBy = req.user.id;
            where.status = { [Op.in]: ["pending_manager", "pending_finance", "pending_ceo", "pending_payment"] };
        }

        // ── mapCategory helper (same as GET /) ──
        const mapCategory = (raw) => {
            if (!raw) return 'Other';
            const r = raw.toLowerCase().replace(/[\s_\-\/]/g, '').trim();

            if (['airtravel', 'autorickshaw', 'bustravel', 'traintravel'].includes(r)) return 'Transportation';
            if (['breakfast', 'dinner', 'juice', 'lunch', 'snacks', 'teacoffee', 'tea', 'coffee', 'waterbottle'].includes(r)) return 'Food';
            if (['hotelroomrent', 'hotel', 'lodging', 'accommodation'].includes(r)) return 'Accommodation';
            if (r.startsWith('cab') || ['auto', 'bike', 'bus', 'localtrain', 'metro', 'taxi'].includes(r)) return 'Local Travel';
            if (['courier', 'stationary', 'stationery', 'entertainment', 'internetcharges'].includes(r)) return 'Miscellaneous';
            if (['other', 'petrol', 'parking', 'toll'].includes(r)) return 'Other';

            return 'Other';
        };

        // Fetch ALL matching rows (no limit yet — needed for grouping)
        const allRows = await ExtractedExpense.findAll({
            where,
            include: [
                {
                    model: NewUser,
                    as: "creator",
                    attributes: ["id", "username", "email", "department", "role", "firstName", "lastName"]
                }
            ],
            order: [["created_at", "DESC"]]
        });

        // ── Group by batchId (same logic as GET /) ──
        const groups = {};
        allRows.forEach(exp => {
            const groupId = exp.batchId || `SINGLE_${exp.id}`;
            if (!groups[groupId]) {
                groups[groupId] = {
                    id: exp.id,
                    batchId: exp.batchId,
                    title: exp.tripPurpose,
                    tripPurpose: exp.tripPurpose,
                    from: exp.from,
                    to: exp.to,
                    startDate: exp.startDate,
                    endDate: exp.endDate,
                    totalAmount: parseFloat(exp.totalClaim) || 0,
                    advancePaid: parseFloat(exp.advancePaid) || 0,
                    netAmount: parseFloat(exp.netAmount) || 0,
                    user: exp.creator,
                    status: exp.status,
                    created_at: exp.created_at,
                    isExtracted: true,
                    // Approval fields
                    managerApproval: exp.managerApproval,
                    financeApproval: exp.financeApproval,
                    ceoApproval: exp.ceoApproval,
                    paymentCleared: exp.paymentCleared,
                    approvalComments: exp.approvalComments,
                    returnComments: exp.returnComments,
                    billSent: exp.billSent,
                    categoryAmounts: {
                        Transportation: 0,
                        Food: 0,
                        Accommodation: 0,
                        'Local Travel': 0,
                        Miscellaneous: 0,
                        Other: 0
                    }
                };
            }
            // Accumulate category amounts
            const cat = mapCategory(exp.category);
            groups[groupId].categoryAmounts[cat] += parseFloat(exp.totalAmount) || 0;
        });

        // ── Manual pagination on grouped results ──
        const allGroups = Object.values(groups);
        const pageNumber = parseInt(page);
        const limitNumber = parseInt(limit);
        const offset = (pageNumber - 1) * limitNumber;
        const rows = allGroups.slice(offset, offset + limitNumber);

        res.status(200).json({
            success: true,
            count: rows.length,
            total: allGroups.length,
            page: pageNumber,
            pages: Math.ceil(allGroups.length / limitNumber),
            expenses: rows
        });
    })
);

router.get(
    '/status-counts',
    auth,
    asyncHandler(async (req, res) => {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        try {
            const role = (req.user.role || '').toUpperCase();
            const dept = (req.user.department || '').toLowerCase();
            const isAccounts = dept === 'accounts' || dept === 'finance';

            const PENDING_STATUSES = ['pending_manager', 'pending_finance', 'pending_ceo', 'pending_payment'];

            // Resolve department user IDs once, only needed for MANAGER
            let deptUserIds = null;
            if (role === 'MANAGER') {
                const deptUsers = await NewUser.findAll({
                    where: { department: req.user.department },
                    attributes: ['id'],
                });
                deptUserIds = deptUsers.map((u) => u.id);
            }

            // --- Scope for returned / onHold (broad visibility, unchanged) ---
            let scopeWhere = { isDeleted: false };
            if (role === 'CEO' || role === 'ADMIN' || isAccounts) {
                // see all
            } else if (role === 'MANAGER') {
                scopeWhere.createdBy = { [Op.in]: deptUserIds.length ? deptUserIds : [0] };
            } else {
                scopeWhere.createdBy = req.user.id;
            }

            // --- Pending logic: stage-specific per role ---
            let pendingWhere = { isDeleted: false };
            let pendingStatus;

            if (isAccounts) {
                // Accounts/Finance handle both the finance-review AND payment stage, across everyone
                pendingStatus = { [Op.in]: ['pending_finance', 'pending_payment'] };
            } else if (role === 'CEO') {
                // CEO: only their stage, across everyone
                pendingStatus = 'pending_ceo';
            } else if (role === 'ADMIN') {
                // Assumption: admin sees the full pending backlog, all stages, all users
                pendingStatus = { [Op.in]: PENDING_STATUSES };
            } else if (role === 'MANAGER') {
                // Manager: only their stage, scoped to their own department's expenses
                pendingStatus = 'pending_manager';
                pendingWhere.createdBy = { [Op.in]: deptUserIds.length ? deptUserIds : [0] };
            } else {
                // Regular staff (any other department): their own expenses, any pending stage
                pendingStatus = { [Op.in]: PENDING_STATUSES };
                pendingWhere.createdBy = req.user.id;
            }

            const [pending, returned, onHold] = await Promise.all([
                ExtractedExpense.count({ where: { ...pendingWhere, status: pendingStatus } }),
                ExtractedExpense.count({ where: { ...scopeWhere, status: 'returned' } }),
                ExtractedExpense.count({ where: { ...scopeWhere, status: 'on_hold' } }),
            ]);

            return res.status(200).json({
                success: true,
                data: { pending, returned, onHold },
            });
        } catch (error) {
            console.error('Error fetching expense status counts:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch status counts',
                error: error.message,
            });
        }
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// GET REJECTED EXPENSES
// ─────────────────────────────────────────────────────────────────────────────
router.get(
    '/rejected',
    auth,
    asyncHandler(async (req, res) => {
        const { role, department, id: userId } = req.user;
        const isAccounts = department && department.toLowerCase() === 'accounts';

        let whereClause = { status: 'rejected', isDeleted: false };
        let deptUserIds = [];
        if (role === 'MANAGER' && !isAccounts) {
            const users = await NewUser.findAll({ where: { department }, attributes: ['id'] });
            deptUserIds = users.map(u => u.id);
            if (!deptUserIds.includes(userId)) deptUserIds.push(userId);
            whereClause.createdBy = { [Op.in]: deptUserIds };
        } else if (role === 'STAFF' && !isAccounts) {
            whereClause.createdBy = userId;
        }
        // CEO or Accounts: see all defaults

        const expenses = await ExtractedExpense.findAll({
            where: whereClause,
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'username', 'email', 'role', 'department', 'firstName', 'lastName'] }],
            order: [['updated_at', 'DESC']]
        });

        const rejectorIds = [...new Set(expenses.map(e => e.rejectedBy).filter(Boolean))];
        let rejectedByMap = {};
        if (rejectorIds.length > 0) {
            const rejectedByUsers = await NewUser.findAll({
                where: { id: { [Op.in]: rejectorIds } },
                attributes: ['id', 'firstName', 'lastName']
            });
            rejectedByUsers.forEach(u => {
                rejectedByMap[u.id] = { firstName: u.firstName, lastName: u.lastName };
            });
        }

        const result = expenses.map(e => {
            const exp = e.toJSON();
            if (exp.rejectedBy && rejectedByMap[exp.rejectedBy]) {
                exp.rejector = rejectedByMap[exp.rejectedBy];
            }
            return exp;
        });

        res.json({ success: true, expenses: result });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// GET BATCH BY BATCH ID   GET /expenses/batch/:batchId
// Returns all individual expense line items belonging to a batch
// ─────────────────────────────────────────────────────────────────────────────
router.get(
    '/batch/:batchId',
    auth,
    asyncHandler(async (req, res) => {
        const { batchId } = req.params;
        if (!batchId) {
            return res.status(400).json({ success: false, message: 'batchId is required' });
        }

        const rows = await ExtractedExpense.findAll({
            where: { batchId, isDeleted: false },
            include: [
                {
                    model: NewUser,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName', 'email', 'department']
                }
            ],
            order: [['created_at', 'ASC']]
        });

        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'No expenses found for this batch' });
        }

        return res.status(200).json({ success: true, expenses: rows });
    })
);

// ─────────────────────────────────────────────────────────────────────────────
// DECLINE INDIVIDUAL BILLS   POST /expenses/decline-bills
// Marks specific expense items as rejected and notifies the creator
// ─────────────────────────────────────────────────────────────────────────────
router.post(
    '/decline-bills',
    auth,
    asyncHandler(async (req, res) => {
        const { billIds, reason } = req.body;
        const { id: approverId, firstName: approverFirst, lastName: approverLast, role: approverRole, department: approverDept } = req.user;

        if (!Array.isArray(billIds) || billIds.length === 0) {
            return res.status(400).json({ success: false, message: 'billIds array is required' });
        }

        // ── Authorization: only the direct department MANAGER of the bill creator may decline ──
        const firstBill = await ExtractedExpense.findByPk(billIds[0], {
            include: [{ model: NewUser, as: 'creator', attributes: ['id', 'department'] }]
        });

        if (!firstBill) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        const creatorDept = firstBill.creator?.department;
        const isCreatorsManager = approverRole === 'MANAGER' && approverDept && creatorDept && approverDept === creatorDept && approverDept !== 'Accounts';

        if (!isCreatorsManager) {
            return res.status(403).json({ success: false, message: 'Only the direct manager of the expense creator can decline individual bills.' });
        }

        const now = new Date();
        const declineReason = reason || 'Not approved by manager during review';
        const errors = [];
        const processed = [];

        for (const billId of billIds) {
            try {
                const expense = await ExtractedExpense.findByPk(billId, {
                    include: [
                        {
                            model: NewUser,
                            as: 'creator',
                            attributes: ['id', 'firstName', 'lastName', 'email']
                        }
                    ]
                });

                if (!expense) {
                    errors.push({ id: billId, error: 'Expense not found' });
                    continue;
                }

                // Mark as rejected (individual bill — NOT full batch)
                await ExtractedExpense.update(
                    {
                        status: 'rejected',
                        rejectedBy: approverId,
                        rejectedOn: now,
                        rejectedReason: declineReason
                    },
                    { where: { id: billId } }
                );

                // Build a human-readable location string from extractedData
                const extractedData = expense.extractedData || {};
                const fromLoc = extractedData.From || extractedData.from || extractedData.fromLocation || '';
                const toLoc = extractedData.To || extractedData.to || extractedData.toLocation || expense.to || '';
                const locationStr = fromLoc && toLoc
                    ? `${fromLoc} to ${toLoc}`
                    : (toLoc || fromLoc || expense.to || 'N/A');

                const startDateStr = expense.startDate || 'N/A';
                const endDateStr = expense.endDate || 'N/A';
                const categoryStr = expense.category || extractedData.Category || 'Expense';
                const typeStr = extractedData.type || extractedData.Type || extractedData.Description || expense.merchant || categoryStr;
                const totalAmtStr = `₹${Number(expense.totalAmount || 0).toLocaleString('en-IN')}`;

                const notifMessage = `Your expense of ${categoryStr} - ${typeStr} - ${totalAmtStr} doesn't approve the bill in your trip expenses of ${startDateStr} - ${endDateStr} - ${locationStr}`;

                // In-app notification to creator
                const owner = expense.creator;
                if (owner?.id) {
                    await Notification.create({
                        recipientId: owner.id,
                        actorId: approverId,
                        type: 'expense_bill_declined',
                        title: 'Expense Bill Not Approved',
                        message: notifMessage,
                        expenseId: expense.id,
                        metadata: {
                            category: categoryStr,
                            type: typeStr,
                            totalAmount: expense.totalAmount,
                            startDate: startDateStr,
                            endDate: endDateStr,
                            location: locationStr,
                            declinedBy: `${approverFirst} ${approverLast}`,
                            reason: declineReason
                        }
                    });

                    // Email notification to creator
                    if (owner.email) {
                        await sendEmail({
                            to: owner.email,
                            subject: `Expense Bill Not Approved: ${categoryStr} - ${typeStr}`,
                            html: `
                                <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff;">
                                    <div style="background: linear-gradient(135deg, #ef4444, #dc2626); padding: 20px 24px; border-radius: 8px; margin-bottom: 24px;">
                                        <h2 style="color: #fff; margin: 0; font-size: 20px; font-weight: 800;">Expense Bill Not Approved</h2>
                                    </div>
                                    <p style="color: #475569; font-size: 15px;">Hello <strong>${owner.firstName}</strong>,</p>
                                    <p style="color: #475569; font-size: 15px;">${notifMessage}</p>
                                    <div style="background-color: #fef2f2; padding: 16px; border-radius: 8px; margin: 20px 0; border: 1px solid #fee2e2;">
                                        <table style="width: 100%; border-collapse: collapse;">
                                            <tr><td style="padding: 4px 0; color: #64748b; font-size: 13px; width: 140px;"><strong>Category:</strong></td><td style="color: #1e293b; font-size: 13px;">${categoryStr}</td></tr>
                                            <tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;"><strong>Type:</strong></td><td style="color: #1e293b; font-size: 13px;">${typeStr}</td></tr>
                                            <tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;"><strong>Amount:</strong></td><td style="color: #ef4444; font-size: 14px; font-weight: 700;">${totalAmtStr}</td></tr>
                                            <tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;"><strong>Trip Dates:</strong></td><td style="color: #1e293b; font-size: 13px;">${startDateStr} — ${endDateStr}</td></tr>
                                            <tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;"><strong>Location:</strong></td><td style="color: #1e293b; font-size: 13px;">${locationStr}</td></tr>
                                            <tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;"><strong>Declined By:</strong></td><td style="color: #1e293b; font-size: 13px;">${approverFirst} ${approverLast}</td></tr>
                                            ${declineReason ? `<tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;"><strong>Reason:</strong></td><td style="color: #1e293b; font-size: 13px;">${declineReason}</td></tr>` : ''}
                                        </table>
                                    </div>
                                    <p style="color: #94a3b8; font-size: 12px; margin-top: 24px; text-align: center;">This is an automated notification. Please contact your manager for clarification.</p>
                                </div>
                            `
                        }).catch(err => console.warn(`Could not send decline email for bill ${billId}:`, err.message));
                    }
                }

                processed.push({ id: billId, batchId: expense.batchId });
            } catch (err) {
                console.error(`Error declining bill ${billId}:`, err.message);
                errors.push({ id: billId, error: err.message });
            }
        }

        // ── Recalculate batch totals after declines ───────────────────────────
        // Collect all unique batchIds from the processed bills so we can
        // recompute totalAmount and totalClaim for each affected batch.
        const affectedBatchIds = [...new Set(
            processed.filter(p => p.batchId).map(p => p.batchId)
        )];

        for (const batchId of affectedBatchIds) {
            try {
                const remainingItems = await ExtractedExpense.findAll({
                    where: { batchId, isDeleted: false }
                });

                const newTotal = remainingItems.reduce((sum, item) => {
                    if (item.status === 'rejected') return sum;
                    return sum + (parseFloat(item.totalAmount) || 0);
                }, 0);

                const representativeItem = remainingItems.find(i => i.status !== 'rejected') || remainingItems[0];
                const advancePaid = parseFloat(representativeItem?.advancePaid) || 0;
                const importedSettlement = parseFloat(representativeItem?.importedSettlement) || 0;
                const newNet = newTotal - advancePaid - importedSettlement;

                // Update ALL items in the batch with the new totals so every
                // approval-level view (finance, CEO, payment) reflects the correct amount.
                await ExtractedExpense.update(
                    { totalClaim: newTotal, netAmount: newNet > 0 ? newNet : 0 },
                    { where: { batchId, isDeleted: false, status: { [Op.ne]: 'rejected' } } }
                );
            } catch (recalcErr) {
                console.error(`Error recalculating totals for batch ${batchId}:`, recalcErr.message);
            }
        }

        return res.status(200).json({
            success: true,
            message: `${processed.length} bill(s) declined successfully${errors.length ? `, ${errors.length} failed` : ''}`,
            processed: processed.map(p => p.id || p),
            errors: errors.length ? errors : undefined
        });
    })
);

router.get(
    "/approved-users",
    auth,
    asyncHandler(async (req, res) => {
        const users = await NewUser.findAll({
            attributes: ['id', 'firstName', 'lastName', 'department', 'role'],
            order: [['firstName', 'ASC'], ['lastName', 'ASC']]
        });

        res.json({ success: true, users });
    })
);


module.exports = router;
