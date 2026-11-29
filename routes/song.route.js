const express = require('express');
const router = express.Router();
const songController = require('../controllers/song.controller');
const auth = require('../middleware/auth');

router.get('/:id', songController.getSong);
router.post('/:id/like', auth.authenticateToken, songController.toggleLike);
router.post('/:id/playlist', auth.authenticateToken, songController.addToPlaylist);

module.exports = router;