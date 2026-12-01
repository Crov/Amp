const express = require('express');
const router = express.Router();
const playlistController = require('../controllers/playlist.controller');
const auth = require('../middleware/auth');
const owns = require('../middleware/ownership');
const upload = require('../middleware/upload');
const validate = require('../middleware/validators');

const playlistCover = upload.singleImage('playlists', 'playlistImage');

router.get('/', playlistController.listPlaylists);

router.get('/new', auth.authenticateToken, playlistController.getNewPlaylist);
router.post('/', auth.authenticateToken, playlistCover, validate.playlist, playlistController.createPlaylist);

router.get('/:id', playlistController.getPlaylist);
router.get('/:id/edit', auth.authenticateToken, owns.playlist(), playlistController.getEditPlaylist);
router.post('/:id/edit', auth.authenticateToken, owns.playlist(), playlistCover, validate.playlist, playlistController.updatePlaylist);
router.post('/:id/delete', auth.authenticateToken, owns.playlist(), playlistController.deletePlaylist);

router.get('/:id/songs', auth.authenticateToken, owns.playlist(), playlistController.getPlaylistSongs);
router.post('/:id/songs', auth.authenticateToken, owns.playlist(), playlistController.addPlaylistSong);
router.post('/:id/songs/:songId/remove', auth.authenticateToken, owns.playlist(), playlistController.removePlaylistSong);

module.exports = router;