const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const logger = require('../utils/logger');

// GET all server plans
router.get('/', auth, async (req, res) => {
    try {
        const plans = await ServerPlan.findAll({
            order: [['expire_date', 'ASC']]
        });
        res.json({
            success: true,
            data: plans
        });
    } catch (error) {
        logger.error('Error fetching server plans:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// GET server plan by ID
router.get('/:id', auth, async (req, res) => {
    try {
        const plan = await ServerPlan.findByPk(req.params.id);
        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Server plan not found'
            });
        }
        res.json({
            success: true,
            data: plan
        });
    } catch (error) {
        logger.error('Error fetching server plan:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// POST create server plan
router.post('/', auth, async (req, res) => {
    try {
        const plan = await ServerPlan.create(req.body);
        res.status(201).json({
            success: true,
            message: 'Server plan created successfully',
            data: plan
        });
    } catch (error) {
        logger.error('Error creating server plan:', error);
        res.status(400).json({
            success: false,
            message: error.message || 'Error creating server plan'
        });
    }
});

// PUT update server plan
router.put('/:id', auth, async (req, res) => {
    try {
        const plan = await ServerPlan.findByPk(req.params.id);
        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Server plan not found'
            });
        }
        await plan.update(req.body);
        res.json({
            success: true,
            message: 'Server plan updated successfully',
            data: plan
        });
    } catch (error) {
        logger.error('Error updating server plan:', error);
        res.status(400).json({
            success: false,
            message: error.message || 'Error updating server plan'
        });
    }
});

// DELETE server plan
router.delete('/:id', auth, async (req, res) => {
    try {
        const plan = await ServerPlan.findByPk(req.params.id);
        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Server plan not found'
            });
        }
        await plan.destroy();
        res.json({
            success: true,
            message: 'Server plan deleted successfully'
        });
    } catch (error) {
        logger.error('Error deleting server plan:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
