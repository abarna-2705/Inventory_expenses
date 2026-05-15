const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { RailwayLetter, NewUser } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');

// Ensure upload directory exists
const railwayLetterUploadDir = path.join(process.cwd(), 'uploads', 'RailwayLetter');
if (!fs.existsSync(railwayLetterUploadDir)) {
    fs.mkdirSync(railwayLetterUploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, railwayLetterUploadDir),
    filename: (req, file, cb) => {
        const safeOriginal = String(file.originalname || 'document').replace(/\s+/g, '_');
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeOriginal}`);
    },
});

const upload = multer({ 
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|pdf/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) return cb(null, true);
        cb(new Error('Only images (JPEG/JPG/PNG) and PDFs are allowed'));
    }
});

// @route   POST /api/railwayLetter
// @desc    Create a new Railway Letter
// @access  Private
router.post('/', auth, upload.single('letterDocument'), asyncHandler(async (req, res) => {
    const { 
        letterNumber, 
        referrenceDate, 
        letterSubject, 
        state, 
        division, 
        stationName, 
        category, 
        description 
    } = req.body;

    if (!req.file) {
        return res.status(400).json({ success: false, message: 'Letter document is required' });
    }

    const letter = await RailwayLetter.create({
        letterNumber,
        referrenceDate,
        letterSubject,
        state,
        division,
        stationName,
        category,
        descritpion: description, // Mapping 'description' from frontend to 'descritpion' in DB
        letterDocument: `uploads/RailwayLetter/${req.file.filename}`,
        createdBy: req.user.id
    });

    res.status(201).json({
        success: true,
        message: 'Railway letter created successfully',
        data: letter
    });
}));

// @route   GET /api/railwayLetter/next-letter-number
// @desc    Get the next letter number (LT-XXXX)
// @access  Private
router.get('/next-letter-number', auth, asyncHandler(async (req, res) => {
    const lastLetter = await RailwayLetter.findOne({
        order: [['id', 'DESC']],
        attributes: ['letterNumber']
    });

    let nextNumber = 1;
    if (lastLetter && lastLetter.letterNumber) {
        // Extract the number part after 'LT-'
        const match = lastLetter.letterNumber.match(/LT-(\d+)/);
        if (match) {
            nextNumber = parseInt(match[1], 10) + 1;
        }
    }

    const formattedNumber = `LT-${String(nextNumber).padStart(4, '0')}`;
    res.json({ success: true, nextNumber: formattedNumber });
}));

// @route   GET /api/railwayLetter
// @desc    Get all Railway Letters with filters and role-based access
// @access  Private
router.get('/', auth, asyncHandler(async (req, res) => {
    const { 
        search, 
        division, 
        state, 
        stationName,
        userId,
        page = 1, 
        limit = 10 
    } = req.query;

    const where = { isDeleted: false };

    // Role-based visibility: Staff only see their own letters
    // Note: Adjust role names if they differ in your database (e.g., 'ADMIN' vs 'Admin')
    const privilegedRoles = ['CEO', 'ADMIN', 'MANAGER'];
    const userRole = req.user.role ? req.user.role.toUpperCase() : '';

    if (privilegedRoles.includes(userRole)) {
        if (userId && userId !== 'All') {
            where.createdBy = userId;
        }
    } else {
        // Staff can only see their own records
        where.createdBy = req.user.id;
    }

    if (search) {
        where[Op.or] = [
            { letterNumber: { [Op.like]: `%${search}%` } },
            { letterSubject: { [Op.like]: `%${search}%` } },
            { stationName: { [Op.like]: `%${search}%` } }
        ];
    }

    if (division && division !== 'All') where.division = division;
    if (state && state !== 'All') where.state = state;
    if (stationName && stationName !== 'All') where.stationName = stationName;

    const offset = (page - 1) * limit;

    const { count, rows } = await RailwayLetter.findAndCountAll({
        where,
        include: [
            { model: NewUser, as: 'creator', attributes: ['id', 'firstName', 'lastName', 'email', 'role'] }
        ],
        order: [['created_at', 'DESC']],
        limit: parseInt(limit),
        offset: parseInt(offset)
    });

    res.json({
        success: true,
        data: {
            letters: rows,
            pagination: {
                totalLetters: count,
                totalPages: Math.ceil(count / limit),
                currentPage: parseInt(page),
                hasNext: page < Math.ceil(count / limit),
                hasPrev: page > 1
            }
        }
    });
}));

// @route   GET /api/railwayLetter/:id
// @desc    Get single Railway Letter
// @access  Private
router.get('/:id', auth, asyncHandler(async (req, res) => {
    const letter = await RailwayLetter.findOne({
        where: { id: req.params.id, isDeleted: false },
        include: [
            { model: NewUser, as: 'creator', attributes: ['id', 'firstName', 'lastName', 'email'] }
        ]
    });

    if (!letter) {
        return res.status(404).json({ success: false, message: 'Railway letter not found' });
    }

    res.json({ success: true, data: letter });
}));

// @route   PUT /api/railwayLetter/:id
// @desc    Update a Railway Letter
// @access  Private
router.put('/:id', auth, upload.single('letterDocument'), asyncHandler(async (req, res) => {
    const letter = await RailwayLetter.findOne({
        where: { id: req.params.id, isDeleted: false }
    });

    if (!letter) {
        return res.status(404).json({ success: false, message: 'Railway letter not found' });
    }

    const updateData = { ...req.body };
    if (req.body.description) updateData.descritpion = req.body.description;
    if (req.file) {
        updateData.letterDocument = `uploads/RailwayLetter/${req.file.filename}`;
    }
    updateData.updatedBy = req.user.id;

    await letter.update(updateData);

    res.json({
        success: true,
        message: 'Railway letter updated successfully',
        data: letter
    });
}));

// @route   DELETE /api/railwayLetter/:id
// @desc    Soft delete a Railway Letter
// @access  Private
router.delete('/:id', auth, asyncHandler(async (req, res) => {
    const letter = await RailwayLetter.findOne({
        where: { id: req.params.id, isDeleted: false }
    });

    if (!letter) {
        return res.status(404).json({ success: false, message: 'Railway letter not found' });
    }

    await letter.update({
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: req.user.id,
        deletedReason: req.body.reason || 'No reason provided'
    });

    res.json({ success: true, message: 'Railway letter deleted successfully' });
}));

module.exports = router;
