const express = require('express');
const router = express.Router();

router.get('/', (req, res) => {
    res.json({ message: 'Supplier dashboard' });
});

module.exports = router;