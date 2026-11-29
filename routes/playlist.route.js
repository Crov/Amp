const express = require('express');
const router = express.Router();
const playlistController = require('../controllers/playlist.controller');
const auth = require('../middleware/auth');

router.get('/new', auth.authenticateToken, (req, res) => res.render('createPlaylist'));
router.post('/', auth.authenticateToken, playlistController.createPlaylist);

router.get('/:id', playlistController.getPlaylist);

module.exports = router;