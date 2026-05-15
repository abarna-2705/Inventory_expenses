const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const EditColumnFormulas = require("../models/PurchaseOrdersField");

router.post(
    '/edit_column_formula',
    auth,

    // ✅ Validate array
    body('columns').isArray({ min: 1 }).withMessage('columns array is required'),

    // ✅ Validate each object inside array
    body('columns.*.column_name').notEmpty().withMessage('column_name is required'),
    body('columns.*.column_type').notEmpty().withMessage('column_type is required'),
    body('columns.*.hidden_status').not().isEmpty().withMessage('hidden_status is required'),

    asyncHandler(async (req, res) => {
        // Validate request
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        let { columns } = req.body;

        // ✅ Remove duplicate column_name entries in the array
        const uniqueColumns = [];
        const seen = new Set();
        columns.forEach(col => {
            if (!seen.has(col.column_name)) {
                seen.add(col.column_name);
                uniqueColumns.push({
                    column_name: col.column_name,
                    column_type: col.column_type,
                    formula: col.column_type === 'Formula' ? col.formula : null,
                    hidden_status: col.hidden_status
                });
            }
        });

        try {
            // ✅ Insert or update columns safely
            const saved = await EditColumnFormulas.bulkCreate(uniqueColumns, {
                updateOnDuplicate: ['column_type', 'formula', 'hidden_status']
            });

            res.status(201).json({
                success: true,
                message: 'Edit Column Formulas saved successfully',
                data: saved
            });
        } catch (err) {
            console.error(err);
            res.status(500).json({
                success: false,
                message: 'Database error',
                error: err.message
            });
        }
    })
);


// GET custom columns
router.get(
    '/get_columns',
    auth,
    asyncHandler(async (req, res) => {
        const columns = await EditColumnFormulas.findAll({
            attributes: [
                'id',
                'column_name',
                'column_type',
                'formula',
                'hidden_status'
            ],
            order: [['id', 'ASC']]
        });

        res.status(200).json({
            success: true,
            columns
        });
    })
);

router.delete(
    "/delete_column/:id",
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        const column = await EditColumnFormulas.findByPk(id);

        if (!column) {
            return res.status(404).json({
                success: false,
                message: "Column not found",
            });
        }

        await column.destroy();

        res.json({
            success: true,
            message: "Column deleted successfully",
        });
    })
);

router.put(
    "/update_column/:id",
    auth,

    body("column_name").notEmpty().withMessage("column_name required"),
    body("column_type").notEmpty().withMessage("column_type required"),
    body("hidden_status").isBoolean(),

    asyncHandler(async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array(),
            });
        }

        const { id } = req.params;
        const { column_name, column_type, formula, hidden_status } = req.body;

        const column = await EditColumnFormulas.findByPk(id);

        if (!column) {
            return res.status(404).json({
                success: false,
                message: "Column not found",
            });
        }

        await column.update({
            column_name,
            column_type,
            formula: column_type === "Formula" ? formula : null,
            hidden_status,
        });

        res.json({
            success: true,
            message: "Column updated successfully",
            data: column,
        });
    })
);


module.exports = router;