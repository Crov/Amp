const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const auth = require('../middleware/auth');

router.use(auth.authenticateToken, auth.authorize(['admin']));

router.get('/', (req, res) => res.redirect('/admin/users'));
router.get('/:entity', adminController.getDashboard);

module.exports = router;