const express = require('express');
const router = express.Router();
const poDesignController = require('../controllers/poDesignController');

// All design routes are protected and require a user login in a real app,
// but following the existing pattern we don't apply auth here unless specified.

router.get('/:poId', poDesignController.getDesign);
router.post('/', poDesignController.saveDesign);

module.exports = router;
