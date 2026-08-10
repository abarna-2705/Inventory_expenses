const express = require('express');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { sendEmail } = require('../utils/emailService');
const Supplier = require('../models/Supplier');
const { asyncHandler } = require('../middleware/errorHandler');
const { supplierAuthValidations, checkValidationResult } = require('../middleware/validation');
const { supplierAuth } = require('../middleware/auth');
const { notifySuperAdmins, NotificationTypes, resolveActorLabel } = require('../services/notificationService');
const { sendPushNotification } = require('../services/fcmService');
const Department = require('../models/Department');
const upload = require('../utils/supplierProfileUpload');
const NewUser = require('../models/NewUser');
const Payment = require('../models/Payment');
const SupplierCategories = require('../models/SupplierCategories');
const SupplierDepartment = require('../models/SupplierDepartment');
const { PurchaseOrderApproval, PurchaseOrder, PurchaseOrderItem } = require('../models/Procurement');
const { body, validationResult } = require('express-validator');
const Invoice = require('../models/Invoice');
const path = require('path');
const fs = require('fs').promises;
const logger = require('../utils/logger');
const generateInvoiceNumber = require('../utils/generateInvoiceNumber');
const multer = require('multer');
const { PurchaseRequestItem } = require('../models/Procurement');
const { PurchaseRequestApproval } = require('../models/Procurement');

const router = express.Router();

const getFrontendBaseUrl = () => {
    return (
        process.env.FRONTEND_URL
        || process.env.CLIENT_URL
        || process.env.APP_URL
        || 'http://localhost:3000'
    );
};

const getResetSecret = () => {
    if (!process.env.JWT_SECRET) {
        throw new Error('Missing JWT secret configuration');
    }
    return process.env.JWT_SECRET;
};

// Configure multer for invoice uploads
const invoiceUploadsDir = path.join(__dirname, '../../uploads/invoices');
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/SupQuotesDoc/');
    },
    filename: function (req, file, cb) {
        const uniqueName = `quote-${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});
const invoiceStorage = multer.diskStorage({
    destination: async (req, file, cb) => {
        try {
            await fs.mkdir(invoiceUploadsDir, { recursive: true });
            cb(null, invoiceUploadsDir);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext);
        cb(null, `${name}-${uniqueSuffix}${ext}`);
    }
});

const invoiceFileFilter = (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only PDF and image files are allowed'), false);
    }
};

const invoiceUpload = multer({
    storage: invoiceStorage,
    fileFilter: invoiceFileFilter,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

router.get(
    '/categories',
    asyncHandler(async (req, res) => {
        const categories = await SupplierCategories.findAll({
            attributes: ['id', 'name']
        });
        res.json({
            success: true,
            data: { supplierCategories: categories }
        });
    })
);

router.get(
    '/supplier_department',
    asyncHandler(async (req, res) => {
        const department = await SupplierDepartment.findAll({
            attributes: ['id', 'dept_name']
        });
        res.json({
            success: true,
            data: { supplierDepartment: department }
        });
    })
);

router.post(
    '/register',
    supplierAuthValidations.register,
    checkValidationResult,
    asyncHandler(async (req, res) => {
        const {
            name,
            ownerName,
            category,
            department,
            contactNumber,
            phone,
            alternateContactPerson,
            temporaryPhone,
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
            password
        } = req.body;

        // 1️⃣ Check existing user
        const existingSupplier = await Supplier.findOne({
            where: {
                [Op.or]: [{ email }, { name }]
            }
        });

        if (existingSupplier) {
            const conflictField = existingSupplier.email === email ? 'Email' : 'Name';
            return res.status(409).json({
                success: false,
                message: `${conflictField} already in use`
            });
        }

        // Sanitize numeric fields: empty string → null to avoid MySQL "Incorrect decimal value" error
        const sanitizeNum = (val) => (val !== undefined && val !== null && String(val).trim() !== '' ? val : null);

        // 3️⃣ Create user
        const supplier = await Supplier.create({
            name,
            ownerName,
            category,
            ...(department ? { department } : {}),
            contactNumber,
            phone,
            alternateContactPerson,
            temporaryPhone,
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
            creditLimit: sanitizeNum(creditLimit),
            rating: sanitizeNum(rating),
            password,
        });

        const safeSupplier = supplier.toJSON();

        // Notify all CEO users about the new supplier registration
        try {
            const ceos = await NewUser.findAll({ where: { role: 'CEO', isActive: true } });
            const ceoIds = ceos.map(c => c.id).filter(Boolean);
            const notifTitle = '🏪 New Supplier Registered - Awaiting Review';
            const notifBody = `${name} (${category || 'Supplier'}) has just registered on the supplier portal and is awaiting your review.`;
            if (ceoIds.length > 0) {
                sendPushNotification({ userIds: ceoIds, title: notifTitle, body: notifBody, data: { type: 'SUPPLIER_REGISTERED', supplierId: String(supplier.id) } })
                    .catch(err => console.error('[FCM] CEO supplier notification failed:', err.message));
            }
        } catch (notifErr) {
            console.error('[Notification] Failed to notify CEO of supplier registration:', notifErr.message);
        }

        res.status(201).json({
            success: true,
            message: 'Registration successful.',
            data: {
                user: safeSupplier
            }
        });
    })
);


router.post(
    '/login',
    supplierAuthValidations.login,
    checkValidationResult,
    asyncHandler(async (req, res) => {

        const { email, password, rememberMe } = req.body;

        // Detect if username is email
        const isEmail = email.includes('@');

        // Find supplier
        const supplier = await Supplier.findOne({
            where: isEmail
                ? { email: email.toLowerCase() }
                : { name: email }
        });

        // Check if supplier exists
        if (!supplier) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        // Check password
        const isPasswordValid = await supplier.checkPassword(password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        // Check if account is active
        if (!supplier.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Account deactivated. Contact administrator.',
                status: 'inactive'
            });
        }

        // Update last login
        supplier.lastLogin = new Date();
        await supplier.save();

        // Check JWT secret
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: 'JWT configuration missing'
            });
        }

        // Generate token
        const expiry = rememberMe
          ? process.env.JWT_SUPPLIER_EXPIRES_IN || '30d'
          : process.env.JWT_EXPIRES_IN || '24h';

        const token = jwt.sign(
            {
                id: supplier.id,
                name: supplier.name,
                email: supplier.email,
                role: supplier.role,
                tokenType: 'supplier'
            },
            process.env.JWT_SECRET,
            {
                expiresIn: expiry
            }
        );

        console.log("Supplier ID during login:", supplier.id);

        // Remove password before sending response
        const safeSupplier = supplier.toJSON();
        delete safeSupplier.password;

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                token,
                supplier: safeSupplier
            }
        });

    })
);

router.post(
    '/forgot-password',
    asyncHandler(async (req, res) => {
        const email = String(req.body?.email || '').trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email is required'
            });
        }

        const supplier = await Supplier.findOne({ where: { email } });

        if (supplier?.email) {
            const resetToken = jwt.sign(
                {
                    sub: supplier.id,
                    type: 'SUPPLIER_PASSWORD_RESET',
                    email: supplier.email,
                    pv: (supplier.password || '').slice(-16)
                },
                getResetSecret(),
                { expiresIn: process.env.PASSWORD_RESET_EXPIRES_IN || '30m' }
            );

            const resetUrl = `${getFrontendBaseUrl()}/supplier-reset-password?token=${encodeURIComponent(resetToken)}`;

            await sendEmail({
                to: supplier.email,
                subject: 'Reset your supplier account password',
                html: `
                  <p>Hello ${supplier.contactPerson || supplier.name || 'Supplier'},</p>
                  <p>We received a request to reset your supplier account password.</p>
                  <p><a href="${resetUrl}" target="_blank" rel="noopener noreferrer">Create new password</a></p>
                  <p>This link will expire in 30 minutes.</p>
                  <p>If you did not request this, you can safely ignore this email.</p>
                `,
            });
        }

        return res.json({
            success: true,
            message: 'If an account exists for this email, a reset link has been sent.'
        });
    })
);

router.post(
    '/reset-password',
    asyncHandler(async (req, res) => {
        const token = String(req.body?.token || '').trim();
        const newPassword = String(req.body?.newPassword || '').trim();

        if (!token || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Token and new password are required'
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long'
            });
        }

        let payload;
        try {
            payload = jwt.verify(token, getResetSecret());
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired reset link'
            });
        }

        if (payload?.type !== 'SUPPLIER_PASSWORD_RESET' || !payload?.sub) {
            return res.status(400).json({
                success: false,
                message: 'Invalid reset token'
            });
        }

        const supplier = await Supplier.findByPk(payload.sub);
        if (!supplier) {
            return res.status(404).json({
                success: false,
                message: 'Account not found'
            });
        }

        if (payload.email !== supplier.email || payload.pv !== (supplier.password || '').slice(-16)) {
            return res.status(400).json({
                success: false,
                message: 'Reset link is no longer valid'
            });
        }

        supplier.password = newPassword;
        await supplier.save();

        return res.json({
            success: true,
            message: 'Password reset successful. Please login with your new password.'
        });
    })
);


router.get(
    '/verify-token',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const supplier = await Supplier.findByPk(req.supplier.id, {
            attributes: { exclude: ['password'] },
            include: [
                { model: SupplierDepartment, as: 'supplierDepartment', attributes: ['id', 'dept_name'] }
            ]
        });

        if (!supplier) {
            return res.status(401).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            data: {
                supplier
            }
        });
    })
);

router.get(
    '/profile',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const supplier = await Supplier.findByPk(req.supplier.id, {
            attributes: { exclude: ['password'] },
            include: [
                { model: SupplierDepartment, as: 'supplierDepartment', attributes: ['id', 'dept_name'] }
            ]
        });

        if (!supplier) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            message: 'Profile retrieved successfully',
            data: {
                supplier
            }
        });
    })
);

router.put(
    "/update-profile",
    supplierAuth,
    upload.single("profileImage"),
    async (req, res) => {
        try {
            console.log("BACKEND: UPDATE PROFILE REQUEST RECEIVED");
            console.log("BACKEND: req.body:", JSON.stringify(req.body, null, 2));

            const updates = {};

            if (req.file) {
                console.log("BACKEND: req.file RECEIVED:", {
                    filename: req.file.filename,
                    path: req.file.path,
                    size: req.file.size,
                    fieldname: req.file.fieldname
                });
                updates.profileImage = `uploads/supplierProfileImage/${req.file.filename}`;
            } else {
                console.log("BACKEND: NO req.file RECEIVED");
            }

            const fields = [
                "name",
                "category",
                "department",
                "contactPerson",
                "temporaryPhone",
                "phone",
                "email",
                "location",
                "address",
                "city",
                "state",
                "pincode",
                "country",
                "gstNumber",
                "panNumber",
                "paymentTerms",
                "creditLimit"
            ];

            fields.forEach(field => {
                if (req.body[field] !== undefined) {
                    // Avoid overwriting fields with empty strings if they are required but sent empty?
                    // For now, let's just log what we are setting
                    const value = req.body[field];
                    if (value !== undefined) {
                        updates[field] = value || null;
                    }
                }
            });

            console.log("BACKEND: FINAL UPDATES OBJECT:", JSON.stringify(updates, null, 2));

            if (Object.keys(updates).length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "No fields to update"
                });
            }

            // Using set + save for better logging/hooks
            req.supplier.set(updates);
            await req.supplier.save();
            console.log("BACKEND: SUPPLIER SAVED SUCCESSFULLY");

            const updatedSupplier = await Supplier.findByPk(req.supplier.id, {
                attributes: { exclude: ["password"] },
                include: [
                    { model: SupplierDepartment, as: 'supplierDepartment', attributes: ['id', 'dept_name'] }
                ]
            });

            res.json({
                success: true,
                message: "Profile updated successfully",
                data: {
                    supplier: updatedSupplier
                }
            });

        } catch (error) {
            console.error("BACKEND: UPDATE ERROR:", error);
            res.status(500).json({
                success: false,
                message: error.message || "Server error"
            });
        }
    }
);


router.get(
    '/pending-users',
    supplierAuth,
    asyncHandler(async (req, res) => {
        if (req.supplier.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin privileges required'
            });
        }

        const users = await Supplier.findPendingUsers();

        res.json({
            success: true,
            data: {
                users: users.map((user) => ({
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    department: user.department,
                    location: user.location,
                    phone: user.phone,
                    profileImage: user.profileImage,
                    createdAt: user.created_at
                }))
            }
        });
    })
);

router.post(
    '/approve-user/:userId',
    supplierAuth,
    asyncHandler(async (req, res) => {
        if (req.supplier.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin privileges required'
            });
        }

        const { userId } = req.params;
        const { role = 'staff' } = req.body;

        const user = await User.findByPk(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (user.approvalStatus !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'User is not pending approval'
            });
        }

        user.role = role;
        await user.approve(req.supplier.id);
        await user.reload();

        const safeUser = user.toJSON();

        res.json({
            success: true,
            message: 'User approved successfully',
            data: {
                user: {
                    id: safeUser.id,
                    username: safeUser.username,
                    email: safeUser.email,
                    firstName: safeUser.firstName,
                    lastName: safeUser.lastName,
                    role: safeUser.role,
                    department: safeUser.department,
                    location: safeUser.location,
                    approvalStatus: safeUser.approvalStatus,
                    approvedAt: safeUser.approvedAt,
                    approvedBy: safeUser.approvedBy,
                    profileImage: safeUser.profileImage || null
                }
            }
        });
    })
);

router.post(
    '/reject-user/:userId',
    supplierAuth,
    asyncHandler(async (req, res) => {
        if (req.supplier.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin privileges required'
            });
        }

        const { userId } = req.params;
        const { reason = 'Rejected by administrator' } = req.body;

        const user = await Supplier.findByPk(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (user.approvalStatus !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'User is not pending approval'
            });
        }

        await user.reject(req.supplier.id, reason);
        await user.reload();

        const safeUser = user.toJSON();

        res.json({
            success: true,
            message: 'User rejected successfully',
            data: {
                user: {
                    id: safeUser.id,
                    username: safeUser.username,
                    email: safeUser.email,
                    firstName: safeUser.firstName,
                    lastName: safeUser.lastName,
                    // approvalStatus: safeUser.approvalStatus,
                    rejectionReason: safeUser.rejectionReason,
                    profileImage: safeUser.profileImage || null
                }
            }
        });
    })
);

router.post(
    '/create-initial-admin',
    asyncHandler(async (req, res) => {
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({
                success: false,
                message: 'Endpoint disabled in production environments'
            });
        }

        const desiredPassword = typeof req.body?.password === 'string' && req.body.password.trim().length > 0
            ? req.body.password.trim()
            : 'admin123';
        const shouldResetPassword = req.body?.resetPassword !== false;

        const defaults = {
            username: 'admin',
            email: 'admin@company.com',
            passwordHash: desiredPassword,
            firstName: 'System',
            lastName: 'Administrator',
            role: 'admin',
            department: 'Administration',
            location: 'Head Office',
            phone: null,
            isActive: true,
            approvalStatus: 'approved',
            approvedAt: new Date(),
            approvedBy: null,
            rejectionReason: null
        };

        const [adminUser, created] = await User.findOrCreate({
            where: { email: defaults.email },
            defaults
        });

        if (!created) {
            adminUser.username = defaults.username;
            adminUser.firstName = defaults.firstName;
            adminUser.lastName = defaults.lastName;
            adminUser.role = defaults.role;
            adminUser.department = defaults.department;
            adminUser.location = defaults.location;
            adminUser.phone = defaults.phone;
            adminUser.isActive = true;
            adminUser.approvalStatus = 'approved';
            adminUser.approvedAt = adminUser.approvedAt || new Date();
            adminUser.approvedBy = defaults.approvedBy;
            adminUser.rejectionReason = null;

            if (shouldResetPassword) {
                adminUser.passwordHash = desiredPassword;
            }

            await adminUser.save();
        }

        const safeUser = adminUser.toJSON();

        res.json({
            success: true,
            message: created ? 'Initial admin created' : 'Initial admin refreshed',
            data: {
                credentials: {
                    email: defaults.email,
                    password: shouldResetPassword ? desiredPassword : '(unchanged)'
                },
                user: {
                    id: safeUser.id,
                    username: safeUser.username,
                    email: safeUser.email,
                    firstName: safeUser.firstName,
                    lastName: safeUser.lastName,
                    role: safeUser.role
                }
            }
        });
    })
);

router.get(
    '/departments',
    asyncHandler(async (req, res) => {
        const departments = await Department.findAll({
            attributes: ['id', 'name'],
            order: [['name', 'ASC']]
        });

        res.status(200).json({
            success: true,
            message: 'Departments fetched successfully',
            data: departments
        });
    })
);

router.get('/managers', async (req, res) => {
    const { type } = req.query;

    try {
        const managers = await NewUser.findAll({
            where: {
                role: 'MANAGER',
                managerType: type
            },
            attributes: ['id', 'firstName', 'lastName']
        });

        res.json(managers);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching managers' });
    }
});

router.get(
    '/products',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { PurchaseOrder, PurchaseRequest, Products, NewUser, PurchaseOrderItem } = require('../models');
        // Products are scoped to this supplier's POs only (orderToId: req.supplier.id)
        const { Op } = require('sequelize');

        const pos = await PurchaseOrder.findAll({
            where: { orderToId: req.supplier.id },
            attributes: ['id']
        });

        const poIds = pos.map(po => po.id);

        const products = await Products.findAll({
            where: {
                po_id: { [Op.in]: poIds }
            },
            include: [
                {
                    model: PurchaseOrder,
                    as: 'purchaseOrder',
                    attributes: ['poNumber', 'orderDate', 'status'],
                    include: [
                        {
                            model: PurchaseOrderItem,
                            as: 'items',
                        }
                    ]
                },
                {
                    model: PurchaseRequest,
                    as: 'purchaseRequest',
                    attributes: ['prNumber']
                },
                {
                    model: NewUser,
                    as: 'deliveredBy',
                    attributes: ['id', 'firstName', 'lastName']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            message: 'Products retrieved successfully',
            data: { products }
        });
    })
);

router.get(
    '/purchase-orders',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { PurchaseOrder, PurchaseRequest, OrdersBy, Supplier, PurchaseOrderItem, Invoice } = require('../models');
        console.log("Logged supplier:", req.supplier);
        const purchaseOrdersAsRaw = await PurchaseOrder.findAll({
            where: { orderToId: req.supplier.id },

            include: [
                {
                    model: PurchaseRequest,
                    as: 'purchaseRequest'
                },
                {
                    model: OrdersBy,
                    as: 'orderedBy'
                },
                {
                    model: Supplier,
                    as: 'supplier'
                },
                {
                    model: PurchaseOrderItem,
                    as: 'items'
                },
                {
                    model: Invoice,
                    as: 'invoices',
                    required: false
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Filter out POs that already have an invoice
        const purchaseOrders = purchaseOrdersAsRaw.filter(po => !po.invoices || po.invoices.length === 0);

        console.log("Orders found after filtering:", purchaseOrders.length);

        res.json({
            success: true,
            message: 'Purchase orders retrieved successfully',
            data: { purchaseOrders }
        });
    })
);

router.get(
    '/purchase-request',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { PurchaseRequest, NewUser, SupplierPRQuotes, PurchaseRequestSupplier } = require('../models');

        // Only show PRs where this supplier has been specifically invited
        const invitations = await PurchaseRequestSupplier.findAll({
            where: { supplierId: req.supplier.id },
            attributes: ['prId'],
            raw: true
        });
        const invitedPrIds = invitations.map(i => i.prId);

        if (invitedPrIds.length === 0) {
            return res.json({ success: true, message: 'Purchase requests retrieved successfully', data: { purchaseRequests: [] } });
        }

        // Also exclude PRs already quoted by this supplier
        const quotedPrs = await SupplierPRQuotes.findAll({
            where: { supplierId: req.supplier.id },
            attributes: ['prId'],
            raw: true
        });
        const quotedPrIds = quotedPrs.map(q => q.prId);

        // Show invited PRs (minus ones already fully quoted)
        const eligiblePrIds = invitedPrIds.filter(id => !quotedPrIds.includes(id));

        if (eligiblePrIds.length === 0) {
            return res.json({ success: true, message: 'Purchase requests retrieved successfully', data: { purchaseRequests: [] } });
        }

        const purchaseRequests = await PurchaseRequest.findAll({
            where: { id: eligiblePrIds },
            include: [
                {
                    model: PurchaseRequestItem,
                    as: 'items'
                },
                {
                    model: PurchaseRequestApproval,
                    as: 'approvals',
                    include: [
                        {
                            model: NewUser,
                            as: 'approver',
                            attributes: ["id", "firstName", "lastName", "role"]
                        }
                    ]
                },
                {
                    model: NewUser,
                    as: 'requester'
                }
            ],
            order: [['created_at', 'DESC']]
        });
        res.json({
            success: true,
            message: 'Purchase requests retrieved successfully',
            data: { purchaseRequests }
        });
    })
)

router.post(
    '/supplier-pr-quotes',
    supplierAuth,
    upload.array('documents'),
    asyncHandler(async (req, res) => {

        const { SupplierPRQuotes } = require('../models');

        let quotes = req.body;
        if (req.body.quotes && typeof req.body.quotes === 'string') {
            quotes = JSON.parse(req.body.quotes);
        } else if (!Array.isArray(quotes)) {
            // fallback if frontend sent array directly as body
            quotes = req.body;
        }

        const files = req.files || [];

        const nextMonth = new Date();
        nextMonth.setMonth(nextMonth.getMonth() + 1);

        const finalData = quotes.map((q, index) => ({
            prId: q.pr_id,
            prItemId: q.pr_items_id,
            supplierId: req.supplier.id,
            quoteDate: new Date(),
            validUntil: nextMonth,
            quotePrice: q.price_amount,
            gst: q.gst,
            totalAmount: q.total_amount,
            description: q.remarks || null,
            document: files[index]?.path || null
        }));

        const created = await SupplierPRQuotes.bulkCreate(finalData);

        res.json({
            success: true,
            message: 'Quotes saved successfully',
            data: created
        });
    })
);

router.get(
    '/supplier-pr-quotes',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { SupplierPRQuotes, PurchaseRequest, PurchaseRequestItem } = require('../models');

        const quotes = await SupplierPRQuotes.findAll({
            where: { supplierId: req.supplier.id },
            include: [
                {
                    model: PurchaseRequest,
                    as: 'purchaseRequest',
                    attributes: ['id', 'prNumber', 'status', 'department']
                },
                {
                    model: PurchaseRequestItem,
                    as: 'item',
                    attributes: ['id', 'itemDescription', 'quantity', 'unitPrice', 'totalPrice']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            message: 'Supplier quotes retrieved successfully',
            data: { quotes }
        });
    })
);

router.put(
    '/supplier-pr-quotes/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { quotePrice, gst, totalAmount, description, validUntil } = req.body;
        const { SupplierPRQuotes } = require('../models');

        const quote = await SupplierPRQuotes.findOne({
            where: { id: id, supplierId: req.supplier.id }
        });

        if (!quote) {
            return res.status(404).json({ success: false, message: 'Quote not found' });
        }

        await quote.update({
            quotePrice,
            gst,
            totalAmount,
            description,
            validUntil: validUntil || quote.validUntil
        });

        res.json({
            success: true,
            message: 'Quote updated successfully',
            data: quote
        });
    })
);

router.delete(
    '/supplier-pr-quotes/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { SupplierPRQuotes } = require('../models');

        const deleted = await SupplierPRQuotes.destroy({
            where: { id: id, supplierId: req.supplier.id }
        });

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Quote not found' });
        }

        res.json({
            success: true,
            message: 'Quote deleted successfully'
        });
    })
);

router.get(
    '/purchase-orders/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { PurchaseOrder, PurchaseRequest, PurchaseOrderItem, PurchaseOrderExtra, OrdersBy, Supplier, NewUser } = require('../models');

        const purchaseOrder = await PurchaseOrder.findOne({
            where: {
                id: id,
                orderToId: req.supplier.id
            },
            include: [
                {
                    model: PurchaseRequest,
                    as: 'purchaseRequest',
                    attributes: ['id', 'prNumber']
                },
                {
                    model: OrdersBy,
                    as: 'orderedBy',
                    attributes: ['id', 'businessName', 'address', 'city', 'state', 'pinCode', 'country', 'gstin', 'pan', 'pincode']
                },
                {
                    model: Supplier,
                    as: 'supplier',
                    attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber']
                },
                {
                    model: PurchaseOrderItem,
                    as: 'items'
                },
                {
                    model: PurchaseOrderExtra,
                    as: 'extra',
                },
                {
                    model: PurchaseOrderApproval,
                    as: "approvals",
                    include: [
                        {
                            model: NewUser,
                            as: "rejecter",
                            attributes: ["id", "firstName", "lastName", "role"]
                        }
                    ]
                },
                {
                    model: NewUser,
                    as: 'requester',
                    attributes: ['id', 'firstName', 'lastName', 'role']
                }
            ]
        });

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        res.json({
            success: true,
            message: 'Purchase order details retrieved successfully',
            data: purchaseOrder
        });
    })
);

router.get(
    '/purchase-request/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { PurchaseRequest, PurchaseRequestItem, PurchaseRequestApproval, NewUser } = require('../models');

        const purchaseRequest = await PurchaseRequest.findOne({
            where: {
                id: id,
                supplierId: req.supplier.id
            },
            include: [
                {
                    model: PurchaseRequestItem,
                    as: 'items'
                },
                {
                    model: PurchaseRequestApproval,
                    as: 'extra',
                },
                {
                    model: NewUser,
                    as: 'deliveredBy'
                }
            ]
        });

        if (!purchaseRequest) {
            return res.status(404).json({
                success: false,
                message: 'Purchase request not found'
            });
        }

        res.json({
            success: true,
            message: 'Purchase request details retrieved successfully',
            data: purchaseRequest
        });
    })
);

router.get(
    '/invoices',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { Invoice, Payment, NewUser } = require('../models');
        const { Op } = require('sequelize');

        // Fetch invoices that belong to the logged-in supplier
        const invoices = await Invoice.findAll({
            where: {
                supplier_id: req.supplier.id
            },
            include: [
                {
                    model: NewUser,
                    as: 'uploader',
                    attributes: ['id', 'firstName', 'lastName']
                },
                {
                    model: PurchaseOrder,
                    as: 'purchaseOrder',
                    attributes: ['id', 'poNumber'],
                    include: [
                        {
                            model: PurchaseOrderItem,
                            as: 'items',
                        }
                    ]
                },
                {
                    model: Payment,
                    as: 'payments',
                    attributes: ['id', 'paymentStatus', 'amount', 'paidAt'],
                    separate: true,
                    order: [['id', 'DESC']]
                },
                {
                    model: Supplier,
                    as: 'supplier',
                    attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber', 'profile_image']
                }

            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            message: 'Invoices retrieved successfully',
            data: { invoices }
        });
    })
);

router.get(
    '/invoices/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {

        const { id } = req.params;
        const { Invoice, Payment, NewUser, PurchaseOrder, PurchaseOrderItem } = require('../models');

        const invoice = await Invoice.findOne({
            where: { id: id },

            include: [
                {
                    model: NewUser,
                    as: 'uploader',
                    attributes: ['id', 'firstName', 'lastName']
                },
                {
                    model: PurchaseOrder,
                    as: 'purchaseOrder',
                    attributes: ['id', 'poNumber'],
                    include: [
                        {
                            model: PurchaseOrderItem,
                            as: 'items'
                        }
                    ]
                },
                {
                    model: Payment,
                    as: 'payments',
                    attributes: ['id', 'paymentStatus', 'amount', 'paidAt'],
                    separate: true,
                    order: [['id', 'DESC']]
                },
                {
                    model: Supplier,
                    as: 'supplier',
                    attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber', 'profile_image']
                }
            ]
        });

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        // Supplier ownership check
        if (invoice.supplier_id !== req.supplier.id) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }

        // Success response
        res.json({
            success: true,
            message: 'Invoice details retrieved successfully',
            data: invoice
        });

    })
);



router.get(
    '/products/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const {
            PurchaseOrder,
            PurchaseRequest,
            PurchaseOrderItem,
            PurchaseOrderExtra,
            Products,
            OrdersBy,
            Supplier,
            NewUser
        } = require('../models');

        const product = await Products.findByPk(id, {
            include: [
                {
                    model: PurchaseRequest,
                    as: 'purchaseRequest',
                },
                {
                    model: NewUser,
                    as: 'deliveredBy',
                    attributes: ['id', 'firstName', 'lastName']
                },
                {
                    model: PurchaseOrder,
                    as: 'purchaseOrder',
                    include: [
                        {
                            model: OrdersBy,
                            as: 'orderedBy',
                            attributes: ['id', 'businessName', 'address', 'city', 'state', 'pinCode', 'country', 'gstin', 'pan', 'pincode']
                        },
                        {
                            model: Supplier,
                            as: 'supplier',
                            attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber']
                        },
                        {
                            model: PurchaseOrderItem,
                            as: 'items'
                        },
                        {
                            model: PurchaseOrderExtra,
                            as: 'extra',
                        }
                    ]
                }
            ]
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: 'Product not found'
            });
        }

        // Verify ownership (the PO must belong to this supplier)
        if (product.purchaseOrder && product.purchaseOrder.orderToId !== req.supplier.id) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }

        res.json({
            success: true,
            message: 'Product details retrieved successfully',
            data: product
        });
    })
);

router.get(
    '/supplierDashboard',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { Products, PurchaseOrder, Invoice, Payment } = require('../models');
        const { Op, fn, col } = require('sequelize');

        // 1. No. of Products (delivered to this supplier's POs)
        const pos = await PurchaseOrder.findAll({
            where: { orderToId: req.supplier.id },
            attributes: ['id']
        });
        const poIds = pos.map(po => po.id);

        const productCount = await Products.count({
            where: { po_id: { [Op.in]: poIds } }
        });

        // 2. No. of Invoices (belonging to this supplier)
        const invoiceCount = await Invoice.count({
            where: {
                supplier_id: req.supplier.id
            }
        });

        // 3. Products Month wise (for current year)
        const currentYear = new Date().getFullYear();
        const startOfYear = new Date(`${currentYear}-01-01`);

        // Handle SQLite vs MySQL for date extraction
        const isSqlite = Products.sequelize.getDialect() === 'sqlite';
        const monthExpr = isSqlite
            ? fn('strftime', '%m', col('created_at'))
            : fn('MONTH', col('created_at'));

        const productsByMonth = await Products.findAll({
            where: {
                po_id: { [Op.in]: poIds },
                created_at: {
                    [Op.gte]: startOfYear
                }
            },
            attributes: [
                [monthExpr, 'month'],
                [fn('COUNT', col('id')), 'count']
            ],
            group: [monthExpr],
            raw: true
        });

        // 4. Invoice Payment Status
        // Get invoices first to get their IDs
        const invoices = await Invoice.findAll({
            where: {
                supplier_id: req.supplier.id
            },
            attributes: ['id']
        });
        const invoiceIds = invoices.map(inv => inv.id);

        const paymentStatusSummary = await Payment.findAll({
            where: {
                invoice_id: { [Op.in]: invoiceIds }
            },
            attributes: [
                'paymentStatus',
                [fn('COUNT', col('id')), 'count']
            ],
            group: ['paymentStatus'],
            raw: true
        });

        res.json({
            success: true,
            data: {
                kpis: {
                    productCount,
                    invoiceCount,
                },
                productsByMonth,
                paymentStatusSummary,
                recentCatalog: await (async () => {
                    const { SupplierCatalog } = require('../models');
                    return await SupplierCatalog.findAll({
                        where: { supplierId: req.supplier.id },
                        order: [['created_at', 'DESC']],
                        limit: 3
                    });
                })()
            }
        });
    })
);

router.get(
    '/all-po-items',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { PurchaseOrder, PurchaseOrderItem } = require('../models');

        const poItems = await PurchaseOrderItem.findAll({
            include: [
                {
                    model: PurchaseOrder,
                    as: 'purchaseOrder',
                    where: { orderToId: req.supplier.id },
                    attributes: ['id', 'poNumber']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            message: 'All PO items retrieved successfully',
            data: { allpoItem: poItems }
        });
    })
);

router.post(
    "/invoices/upload",
    supplierAuth,
    invoiceUpload.single("file"),
    [
        body("invoiceNumber").notEmpty().withMessage("Invoice Number is required"),
        body("poId").notEmpty().withMessage("PO ID is required"),
        body("invoiceDate").notEmpty().withMessage("Invoice date is required"),
    ],
    asyncHandler(async (req, res) => {
        console.log("Invoice Upload Request Received:", req.body);
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: errors.array(),
            });
        }

        const {
            invoiceNumber,
            poId,
            invoiceDate,
            invoiceDescription
        } = req.body;

        const file = req.file;

        try {
            const fileExt = file ? path.extname(file.originalname).substring(1) : null;

            const invoice = await Invoice.create({
                invoiceNumber: invoiceNumber,
                poId: poId,
                supplier_id: req.supplier.id,
                invoiceDate: invoiceDate,
                invoiceDescription: invoiceDescription || null,
                fileName: file ? file.filename : null,
                fileType: fileExt,
                fileSize: file ? file.size : null,
                filePath: file ? `uploads/invoices/${file.filename}` : null,
                approvedBy: null, // Suppliers cannot approve their own invoices usually, or it depends on workflow
                status: "APPROVED", // Automatically approving for now as per original code
            });

            res.status(201).json({
                success: true,
                message: "Invoice uploaded successfully",
                data: invoice,
            });

        } catch (error) {
            console.error("Invoice Upload Error:", error);
            if (error.name === 'SequelizeUniqueConstraintError') {
                return res.status(409).json({
                    success: false,
                    message: "Invoice number already exists"
                });
            }
            res.status(500).json({
                success: false,
                message: error.message || "Internal server error"
            });
        }
    })
);

// ─── UPDATE SUPPLIER INVOICE ──────────────────────────────────────────────────

router.put(
    '/invoices/:id',
    supplierAuth,
    invoiceUpload.single('file'),
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { invoiceNumber, invoiceDate, invoiceDescription } = req.body;

        const invoice = await Invoice.findOne({
            where: { id: id, supplier_id: req.supplier.id }
        });

        if (!invoice) {
            return res.status(404).json({ success: false, message: 'Invoice not found' });
        }

        if (invoice.status === 'PROCESSED') {
            return res.status(403).json({ success: false, message: 'Cannot edit a processed invoice' });
        }

        const updates = {};

        if (invoiceNumber && invoiceNumber !== invoice.invoiceNumber) {
            // Check uniqueness
            const existing = await Invoice.findOne({ where: { invoiceNumber } });
            if (existing && existing.id !== invoice.id) {
                return res.status(409).json({ success: false, message: 'Invoice number already exists' });
            }
            updates.invoiceNumber = invoiceNumber;
        }

        if (invoiceDate) updates.invoiceDate = invoiceDate;
        if (invoiceDescription !== undefined) updates.invoiceDescription = invoiceDescription || null;

        if (req.file) {
            // Delete old file if it exists
            if (invoice.filePath) {
                try {
                    const oldFilePath = path.join(__dirname, '../../', invoice.filePath);
                    await fs.unlink(oldFilePath).catch(() => { });
                } catch (e) { /* ignore */ }
            }
            const fileExt = path.extname(req.file.originalname).substring(1);
            updates.fileName = req.file.filename;
            updates.fileType = fileExt;
            updates.fileSize = req.file.size;
            updates.filePath = `uploads/invoices/${req.file.filename}`;
        }

        await invoice.update(updates);

        res.json({
            success: true,
            message: 'Invoice updated successfully',
            data: invoice
        });
    })
);

// ─── SUPPLIER PRODUCT CATALOG ─────────────────────────────────────────────────

const catalogUploadsDir = path.join(__dirname, '../../uploads/supplier-catalog');
const catalogStorage = multer.diskStorage({
    destination: async (req, file, cb) => {
        try {
            await fs.mkdir(catalogUploadsDir, { recursive: true });
            cb(null, catalogUploadsDir);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, `catalog-${uniqueSuffix}${ext}`);
    }
});
const catalogUpload = multer({
    storage: catalogStorage,
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
        if (allowed.includes(file.mimetype)) cb(null, true);
        else cb(new Error('Only image files are allowed'), false);
    },
    limits: { fileSize: 5 * 1024 * 1024 } // 5 MB per image
});

async function generateSKU(supplierId) {
    const { Supplier, SupplierCatalog } = require('../models');

    const supplier = await Supplier.findByPk(supplierId);
    const rawName = (
        supplier?.name ||
        supplier?.businessName ||
        supplier?.companyName ||
        supplier?.shopName ||
        'SUP'
    ).toString().trim();

    // Take first 3 alphabetic characters, uppercase, pad if the name is short
    const letters = rawName.replace(/[^a-zA-Z]/g, '').toUpperCase();
    const prefix = (letters.substring(0, 3) || 'SUP').padEnd(3, 'X');

    // Find the highest existing sequence number for this supplier + prefix
    const existing = await SupplierCatalog.findAll({
        where: { supplierId },
        attributes: ['sku'],
    });

    let maxNum = 0;
    existing.forEach((p) => {
        if (p.sku && p.sku.startsWith(`${prefix}-`)) {
            const num = parseInt(p.sku.split('-')[1], 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
        }
    });

    const nextNum = String(maxNum + 1).padStart(3, '0');
    return `${prefix}-${nextNum}`;
}

// Safely parse a JSON array sent as a string field in FormData
function parseJsonArray(raw) {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()) : [];
    } catch {
        return [];
    }
}

// GET /supplierAuth/catalog  — list own products
router.get(
    '/catalog',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { SupplierCatalog } = require('../models');
        const products = await SupplierCatalog.findAll({
            where: { supplierId: req.supplier.id },
            order: [['created_at', 'DESC']]
        });
        res.json({ success: true, data: { products } });
    })
);

// POST /supplierAuth/catalog  — add a product
router.post(
    '/catalog',
    supplierAuth,
    catalogUpload.array('images', 4),
    asyncHandler(async (req, res) => {
        const { SupplierCatalog } = require('../models');
        const { productName, description, mrpPrice, offerPrice, offerType, totalPrice, category, unit, minOrderQty,
            returnPolicy, returnPolicyDays, expectedDeliveryDays, cashOnDelivery,
            warranty, warrantyValue, warrantyUnit,
            termsAndConditions, paymentTerms,
        } = req.body;
        if (!productName) {
            return res.status(400).json({ success: false, message: 'Product name is required' });
        }

        const sku = await generateSKU(req.supplier.id);

        const imagePaths = (req.files || []).map(f => `/uploads/supplier-catalog/${f.filename}`);

        const isReturnPolicy = returnPolicy === 'true' || returnPolicy === true;
        const isCOD = cashOnDelivery === 'true' || cashOnDelivery === true;
        const isWarranty = warranty === 'true' || warranty === true;

        const product = await SupplierCatalog.create({
            supplierId: req.supplier.id,
            productName: productName.trim(),
            category: category || null,
            description: description || null,
            sku: sku || null,
            price: totalPrice ? parseFloat(totalPrice) : (offerPrice ? parseFloat(offerPrice) : (mrpPrice ? parseFloat(mrpPrice) : 0)),
            mrpPrice: mrpPrice ? parseFloat(mrpPrice) : null,
            offerPrice: offerPrice ? parseFloat(offerPrice) : null,
            offerType: offerType || 'RUPEE',
            totalPrice: totalPrice ? parseFloat(totalPrice) : (offerPrice ? parseFloat(offerPrice) : (mrpPrice ? parseFloat(mrpPrice) : 0)),
            unit: unit || null,
            minOrderQty: parseInt(minOrderQty) || 1,
            images: imagePaths,
            isAvailable: true,
            returnPolicy: isReturnPolicy,
            returnPolicyDays: isReturnPolicy && returnPolicyDays ? parseInt(returnPolicyDays) : null,
            expectedDeliveryDays: expectedDeliveryDays ? parseInt(expectedDeliveryDays) : null,
            cashOnDelivery: isCOD,
            warranty: isWarranty,
            warrantyValue: isWarranty && warrantyValue ? parseInt(warrantyValue) : null,
            warrantyUnit: isWarranty && warrantyUnit ? warrantyUnit : null,
            termsAndConditions: parseJsonArray(termsAndConditions),
            paymentTerms: parseJsonArray(paymentTerms)
        });
        res.status(201).json({ success: true, message: 'Product added to catalog', data: { product } });
    })
);

// PUT /supplierAuth/catalog/:id  — update a product
router.put(
    '/catalog/:id',
    supplierAuth,
    catalogUpload.array('images', 4),
    asyncHandler(async (req, res) => {
        const { SupplierCatalog } = require('../models');
        const product = await SupplierCatalog.findOne({ where: { id: req.params.id, supplierId: req.supplier.id } });
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        const {
            productName, description, mrpPrice, offerPrice, offerType, totalPrice,
            category, unit, minOrderQty, isAvailable, existingImages,
            returnPolicy, returnPolicyDays, expectedDeliveryDays, cashOnDelivery,
            warranty, warrantyValue, warrantyUnit,
            termsAndConditions, paymentTerms,
        } = req.body;

        // SKU is never edited by the client — keep the originally generated one
        const newImagePaths = (req.files || []).map(f => `/uploads/supplier-catalog/${f.filename}`);
        let keptImages = [];
        if (existingImages) {
            try { keptImages = JSON.parse(existingImages); } catch { keptImages = []; }
        }
        const allImages = [...keptImages, ...newImagePaths];

        const isReturnPolicy = returnPolicy !== undefined ? (returnPolicy === 'true' || returnPolicy === true) : product.returnPolicy;
        const isCOD = cashOnDelivery !== undefined ? (cashOnDelivery === 'true' || cashOnDelivery === true) : product.cashOnDelivery;
        const isWarranty = warranty !== undefined ? (warranty === 'true' || warranty === true) : product.warranty;

        await product.update({
            productName: productName ? productName.trim() : product.productName,
            category: category !== undefined ? (category || null) : product.category,
            description: description !== undefined ? description : product.description,
            price: totalPrice ? parseFloat(totalPrice) : (offerPrice ? parseFloat(offerPrice) : (mrpPrice ? parseFloat(mrpPrice) : product.price || 0)),
            mrpPrice: mrpPrice !== undefined ? (mrpPrice ? parseFloat(mrpPrice) : null) : product.mrpPrice,
            offerPrice: offerPrice !== undefined ? (offerPrice ? parseFloat(offerPrice) : null) : product.offerPrice,
            offerType: offerType || product.offerType,
            totalPrice: totalPrice !== undefined ? (totalPrice ? parseFloat(totalPrice) : null) : product.totalPrice,
            unit: unit !== undefined ? unit : product.unit,
            minOrderQty: minOrderQty ? parseInt(minOrderQty) : product.minOrderQty,
            images: allImages,
            isAvailable: isAvailable !== undefined ? (isAvailable === 'true' || isAvailable === true) : product.isAvailable,
            returnPolicy: isReturnPolicy,
            returnPolicyDays: isReturnPolicy
                ? (returnPolicyDays !== undefined ? (returnPolicyDays ? parseInt(returnPolicyDays) : null) : product.returnPolicyDays)
                : null,
            expectedDeliveryDays: expectedDeliveryDays !== undefined
                ? (expectedDeliveryDays ? parseInt(expectedDeliveryDays) : null)
                : product.expectedDeliveryDays,
            cashOnDelivery: isCOD,
            warranty: isWarranty,
            warrantyValue: isWarranty
                ? (warrantyValue !== undefined ? (warrantyValue ? parseInt(warrantyValue) : null) : product.warrantyValue)
                : null,
            warrantyUnit: isWarranty
                ? (warrantyUnit !== undefined ? (warrantyUnit || null) : product.warrantyUnit)
                : null,
            termsAndConditions: termsAndConditions !== undefined ? parseJsonArray(termsAndConditions) : product.termsAndConditions,
            paymentTerms: paymentTerms !== undefined ? parseJsonArray(paymentTerms) : product.paymentTerms,
        });
        res.json({ success: true, message: 'Product updated', data: { product } });
    })
);


// DELETE /supplierAuth/catalog/:id  — remove a product
router.delete(
    '/catalog/:id',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { SupplierCatalog } = require('../models');
        const product = await SupplierCatalog.findOne({ where: { id: req.params.id, supplierId: req.supplier.id } });
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
        await product.destroy();
        res.json({ success: true, message: 'Product removed from catalog' });
    })
);

// POST /supplierAuth/catalog/:id/refill  — refill a product
router.post(
    '/catalog/:id/refill',
    supplierAuth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { unit } = req.body;
        const { SupplierCatalog, RefillSubscription, NewUser, Notification } = require('../models');
        const { sendEmail } = require('../utils/emailService');

        const product = await SupplierCatalog.findOne({ where: { id: id, supplierId: req.supplier.id } });
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        // Update product to available and set isRefilled to true
        await product.update({
            unit: unit || product.unit,
            isAvailable: true,
            isRefilled: true
        });

        const supplierName = req.supplier.name || 'A supplier';
        const productName = product.productName || 'product';

        // 1. Notify CEO(s)
        const ceos = await NewUser.findAll({ where: { role: 'CEO' } });
        const notificationMessage = `${supplierName} is refill their out of stock product in their portal you can purchase again the product`;

        const ceoIds = [];
        for (const ceo of ceos) {
            try {
                await Notification.create({
                    recipientId: ceo.id,
                    actorId: null,
                    type: 'Refill',
                    title: 'Product Refilled',
                    message: notificationMessage,
                    isRead: false
                });

                ceoIds.push(ceo.id);

                if (ceo.email) {
                    await sendEmail({
                        to: ceo.email,
                        subject: `Product Refilled: ${productName}`,
                        html: `
                            <h3>Product Refilled</h3>
                            <p>Hello CEO,</p>
                            <p>${notificationMessage}</p>
                            <p><b>Product:</b> ${productName}</p>
                            <p><b>New Stock Unit:</b> ${unit || product.unit}</p>
                            <p>Regards,<br/>Inventory Management System</p>
                        `
                    });
                }
            } catch (err) {
                console.error(`Error notifying CEO ${ceo.id}:`, err);
            }
        }

        if (ceoIds.length > 0) {
            sendPushNotification({
                userIds: ceoIds,
                title: 'Product Refilled',
                body: notificationMessage,
                data: {
                    type: 'REFILL',
                    entityType: 'product',
                    entityId: String(product.id),
                    productName,
                },
                app: 'invexpenses'
            }).catch(err => console.error('[FCM] CEO refill push failed:', err));
        }

        // 2. Notify Subscribed Users
        const subscriptions = await RefillSubscription.findAll({
            where: { productId: product.id },
            include: [{ model: NewUser, as: 'user' }]
        });

        const subscribedUserIds = [];
        for (const sub of subscriptions) {
            if (!sub.user) continue;
            try {
                await Notification.create({
                    recipientId: sub.user.id,
                    actorId: null,
                    type: 'Refill',
                    title: 'Product Refilled',
                    message: notificationMessage,
                    isRead: false
                });

                subscribedUserIds.push(sub.user.id);

                if (sub.user.email) {
                    await sendEmail({
                        to: sub.user.email,
                        subject: `Product Refilled: ${productName}`,
                        html: `
                            <h3>Product Refilled</h3>
                            <p>Hello ${sub.user.firstName || 'User'},</p>
                            <p>${notificationMessage}</p>
                            <p><b>Product:</b> ${productName}</p>
                            <p><b>Stock Unit:</b> ${unit || product.unit}</p>
                            <p>Regards,<br/>Inventory Management System</p>
                        `
                    });
                }
            } catch (err) {
                console.error(`Error notifying user ${sub.user.id}:`, err);
            }
        }

        if (subscribedUserIds.length > 0) {
            sendPushNotification({
                userIds: subscribedUserIds,
                title: 'Product Refilled',
                body: notificationMessage,
                data: {
                    type: 'REFILL',
                    entityType: 'product',
                    entityId: String(product.id),
                    productName,
                },
                app: 'invexpenses'
            }).catch(err => console.error('[FCM] Refill subscribers push failed:', err));
        }

        // Clear the subscriptions for this product
        await RefillSubscription.destroy({ where: { productId: product.id } });

        res.json({ success: true, message: 'Product refilled successfully and notifications sent', data: { product } });
    })
);

router.get('/cart', supplierAuth, asyncHandler(async (req, res) => {
    const { SupplierCatalog, Supplier } = require('../models');
    const items = await SupplierCatalog.findAll({
        where: { supplierId: req.supplier.id },
        include: [{
            model: Supplier,
            as: 'supplier',
            attributes: ['id', 'name']
        }],
        order: [['created_at', 'DESC']]
    });
    res.json({ success: true, data: { items } });
}));

module.exports = router;