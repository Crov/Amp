const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth');

router.get('/:id', userController.getUserProfile);
router.post('/:id/assign-artist', auth.authenticateToken, auth.authorize(['admin']), userController.assignArtist);
router.post('/:id/recent/:songId', auth.authenticateToken, userController.recordRecentlyPlayed);

module.exports = router;