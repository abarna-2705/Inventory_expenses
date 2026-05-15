const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { asyncHandler } = require('../middleware/errorHandler');
const AssetsType = require('../models/AssetsType'); // ✅ correct
const User = require('../models/User');   // ✅ correct
const { auth, requireMinRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { Category } = require('../models/Inventory');

router.post(
    '/',
    auth,
    requireMinRole('manager'),
    [
        body('assets_type').notEmpty().withMessage('Asset Type is required'),
        body('categoryId').notEmpty().withMessage('Category is required').isInt().withMessage('Category must be a valid ID').toInt(),
    ],
    asyncHandler(async (req, res) => {

        const { assets_type, categoryId } = req.body;

        const assetType = await AssetsType.create({
            assets_type,
            categoryId,
            createdBy: req.user.id
        });

        res.status(201).json({
            success: true,
            message: 'Assets Type created successfully',
            data: assetType
        });

    })
);


router.get('/assetsTypeDetails', auth, async (req, res) => {
    const assetsType = await AssetsType.findAll({
        attributes: ['assets_type', 'categoryId']
    });

    res.json({
        success: true,
        data: assetsType
    });
});


router.get(
    '/',
    auth,
    asyncHandler(async (req, res) => {
        const {
            page = 1,
            limit = 20,
            assets_type,
            categoryId,
            sortBy = 'createdAt',
            sortOrder = 'DESC'
        } = req.query;

        const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
        const currentPage = Math.max(parseInt(page, 10) || 1, 1);
        const offset = (currentPage - 1) * parsedLimit;

        /** WHERE CONDITIONS */
        const where = {};

        if (assets_type) {
            where.assets_type = assets_type;
        }
        if (categoryId) {
            where.categoryId = categoryId;
        }

        /** SORTING */
        const sortColumnMap = {
            createdAt: 'created_at',
            updatedAt: 'updated_at',
            assets_type: 'assets_type',
            categoryId: 'category_id',

        };

        const normalizedSortOrder =
            String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const orderColumn = sortColumnMap[sortBy] || 'created_at';

        /** QUERY */
        const { count, rows: assetstypes } = await AssetsType.findAndCountAll({
            where,
            include: [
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
            message: 'Assets Type retrieved successfully',
            data: {
                assetstypes,
                pagination: {
                    currentPage,
                    totalPages: Math.ceil(count / parsedLimit),
                    totalRecords: count,
                    hasNext: currentPage * parsedLimit < count,
                    hasPrev: currentPage > 1
                }
            }
        });
    })
);

router.put(
    '/:id',
    auth,
    requireMinRole('manager'),
    asyncHandler(async (req, res) => {

        const { id } = req.params;
        const { assets_type, categoryId } = req.body;

        const assetsType = await AssetsType.findByPk(id);

        if (!assetsType) {
            return res.status(404).json({
                success: false,
                message: 'Assets Type not found'
            });
        }

        // 🔥 UPDATE FIELDS HERE
        if (req.body.assets_type !== undefined) {
            assetsType.assets_type = req.body.assets_type;
        }

        if (req.body.categoryId !== undefined) {
            assetsType.categoryId = req.body.categoryId;
        }

        await assetsType.save();

        const updatedAssetsType = await AssetsType.findByPk(id, {
            include: [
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
            ]
        });

        res.json({
            success: true,
            message: 'Assets Type updated successfully',
            data: { assetsType: updatedAssetsType }
        });
    })
);


const fs = require('fs');
const path = require('path');
const { NewUser } = require('../models');

router.delete(
    '/:id',
    auth,
    requireMinRole('manager'),
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        const assetType = await AssetsType.findByPk(id);

        if (!assetType) {
            return res.status(404).json({
                success: false,
                message: 'Asset not found'
            });
        }

        // ✅ Delete file from uploads folder
        // if (assetType.assets_document) {
        //     const filePath = path.join(
        //         __dirname,
        //         '..',          // from routes → backend
        //         assetType.assets_document // uploads/assets/filename
        //     );

        //     console.log("File path : ", filePath);
        //     if (fs.existsSync(filePath)) {
        //         fs.unlinkSync(filePath);
        //     }
        // }

        // ✅ Delete DB record
        await assetType.destroy();

        res.json({
            success: true,
            message: 'Assets type deleted successfully'
        });
    })
);

router.get('/categories',
    auth,
    asyncHandler(async (req, res) => {
        const categories = await Category.findAll({
            attributes: ['id', 'name']
        });

        res.json({
            success: true,
            message: 'Categories retrieved successfully',
            data: categories
        });
    })
)

module.exports = router;
