const express = require('express');
const { Op } = require('sequelize');
const Department = require('../models/Department');
const { sequelize } = require('../config/database');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, authorize, requireMinRole } = require('../middleware/auth');
const { departmentValidations, commonValidations, checkValidationResult } = require('../middleware/validation');

const router = express.Router();

// Get all departments
router.get('/',
  auth,
  asyncHandler(async (req, res) => {
    const { includeInactive = 'false' } = req.query;
    const where = {};

    if (includeInactive !== 'true') {
      where.isActive = true;
    }

    const departments = await Department.findAll({
      where,
      order: [['name', 'ASC']]
    });

    res.json({
      success: true,
      message: 'Departments retrieved successfully',
      data: { departments }
    });
  })
);

// Create department (admin only)
router.post('/',
  auth,
  authorize('admin'),
  departmentValidations.create,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { name, code, description, isActive = true } = req.body;

    const existing = await Department.findOne({
      where: {
        [Op.or]: [
          Department.sequelize.where(
            Department.sequelize.fn('lower', Department.sequelize.col('name')),
            name.trim().toLowerCase()
          ),
          Department.sequelize.where(
            Department.sequelize.fn('lower', Department.sequelize.col('code')),
            code.trim().toLowerCase()
          )
        ]
      }
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Department with the same name or code already exists'
      });
    }

    const department = await Department.create({
      name,
      code: code.toUpperCase(),
      description,
      isActive
    });

    res.status(201).json({
      success: true,
      message: 'Department created successfully',
      data: { department }
    });
  })
);

// Update department (manager+)
router.put('/:id',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  departmentValidations.update,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updateData = req.body;

    if (updateData.code) {
      updateData.code = updateData.code.toUpperCase();
    }

    const department = await Department.findByPk(id);

    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    const isCeoDepartment = (department.code || '').toUpperCase() === 'CEO';

    if (isCeoDepartment) {
      if (updateData.code && updateData.code !== 'CEO') {
        return res.status(403).json({
          success: false,
          message: 'The Chief Executive Office code cannot be changed'
        });
      }

      if (Object.prototype.hasOwnProperty.call(updateData, 'isActive') && updateData.isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'The Chief Executive Office must remain active'
        });
      }
    }

    if (updateData.name || updateData.code) {
      const conflictConditions = [];

      if (updateData.name) {
        conflictConditions.push(
          Department.sequelize.where(
            Department.sequelize.fn('lower', Department.sequelize.col('name')),
            updateData.name.trim().toLowerCase()
          )
        );
      }

      if (updateData.code) {
        conflictConditions.push(
          Department.sequelize.where(
            Department.sequelize.fn('lower', Department.sequelize.col('code')),
            updateData.code.trim().toLowerCase()
          )
        );
      }

      const conflicts = await Department.findOne({
        where: {
          id: { [Op.ne]: id },
          [Op.or]: conflictConditions
        }
      });

      if (conflicts) {
        return res.status(409).json({
          success: false,
          message: 'Another department with the same name or code already exists'
        });
      }
    }

    if (isCeoDepartment) {
      const allowedPayload = { ...updateData };
      allowedPayload.code = 'CEO';
      await department.update(allowedPayload);
    } else {
      await department.update(updateData);
    }

    res.json({
      success: true,
      message: 'Department updated successfully',
      data: { department }
    });
  })
);

// Delete department (admin) - permanent delete
router.delete('/:id',
  auth,
  authorize('admin'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const department = await Department.findByPk(id);

    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    if ((department.code || '').toUpperCase() === 'CEO') {
      return res.status(403).json({
        success: false,
        message: 'The Chief Executive Office department cannot be deleted'
      });
    }

    // Disable FK enforcement, delete, then re-enable (SQLite safe pattern)
    await sequelize.query('PRAGMA foreign_keys = OFF');
    try {
      await department.destroy();
    } finally {
      await sequelize.query('PRAGMA foreign_keys = ON');
    }

    res.json({
      success: true,
      message: 'Department deleted permanently'
    });
  })
);

module.exports = router;
