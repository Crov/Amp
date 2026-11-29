const express = require('express');
const router = express.Router();
const playlistController = require('../controllers/playlist.controller');

router.get('/:id', playlistController.getPlaylist);

module.exports = router;