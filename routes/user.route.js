const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth');

router.get('/:id', userController.getUserProfile);
router.post('/:id/role', auth.authenticateToken, auth.authorize(['admin']), userController.updateRole);
router.post('/:id/delete', auth.authenticateToken, auth.authorize(['admin']), userController.deleteUser);
router.post('/:id/recent/:songId', auth.authenticateToken, userController.recordRecentlyPlayed);

module.exports = router;