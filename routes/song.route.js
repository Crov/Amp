const express = require('express');
const router = express.Router();
const songController = require('../controllers/song.controller');
const auth = require('../middleware/auth');
const owns = require('../middleware/ownership');
const upload = require('../middleware/upload');
const validate = require('../middleware/validators');

const requireArtistAccess = [
    auth.authenticateToken,
    auth.authorize(['artist', 'admin'])
];

router.get('/', songController.listSongs);

router.get('/:id', songController.getSong);
router.get('/:id/edit', ...requireArtistAccess, owns.song(), songController.getEditSong);
router.post('/:id/edit', ...requireArtistAccess, owns.song(), upload.songFiles, validate.song, songController.updateSong);
router.post('/:id/delete', ...requireArtistAccess, owns.song(), songController.deleteSong);

router.post('/:id/like', auth.authenticateToken, songController.toggleLike);
router.post('/:id/playlist', auth.authenticateToken, songController.addToPlaylist);
router.post('/:id/play', songController.recordPlay);

module.exports = router;