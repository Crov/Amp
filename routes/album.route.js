const express = require('express');
const router = express.Router();
const albumController = require('../controllers/album.controller');
const auth = require('../middleware/auth');
const owns = require('../middleware/ownership');
const upload = require('../middleware/upload');
const validate = require('../middleware/validators');

const requireArtistAccess = [
    auth.authenticateToken,
    auth.authorize(['artist', 'admin'])
];

const albumCover = upload.singleImage('albums', 'coverImage');

router.get('/', albumController.listAlbums);

router.get('/:id', albumController.getAlbum);
router.get('/:id/edit', ...requireArtistAccess, owns.album(), albumController.getEditAlbum);
router.post('/:id/edit', ...requireArtistAccess, owns.album(), albumCover, validate.album, albumController.updateAlbum);
router.post('/:id/delete', ...requireArtistAccess, owns.album(), albumController.deleteAlbum);

router.get('/:id/tracklist', ...requireArtistAccess, owns.album(), albumController.getTracklist);
router.post('/:id/tracklist', ...requireArtistAccess, owns.album(), albumController.saveTracklist);

module.exports = router;
