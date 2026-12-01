const express = require('express');
const router = express.Router();
const artistController = require('../controllers/artist.controller');
const songController = require('../controllers/song.controller');
const albumController = require('../controllers/album.controller');
const auth = require('../middleware/auth');
const owns = require('../middleware/ownership');
const upload = require('../middleware/upload');
const validate = require('../middleware/validators');

const requireArtistAccess = [
    auth.authenticateToken,
    auth.authorize(['artist', 'admin'])
];

const artistPicture = upload.singleImage('artists', 'profilePicture');
const albumCover = upload.singleImage('albums', 'coverImage');

router.get('/', artistController.listArtists);

router.get('/portal', ...requireArtistAccess, artistController.getArtistPortal);
router.get('/new', ...requireArtistAccess, artistController.getNewArtist);
router.post('/', ...requireArtistAccess, artistPicture, validate.artist, artistController.createArtist);

router.get('/:id', artistController.getArtistProfile);
router.post('/:id/follow', auth.authenticateToken, artistController.toggleFollow);

router.get('/:id/portal', ...requireArtistAccess, owns.artist(), artistController.getArtistPortalById);
router.get('/:id/manage', ...requireArtistAccess, owns.artist(), artistController.getManageArtist);
router.post('/:id/manage', ...requireArtistAccess, owns.artist(), artistPicture, validate.artist, artistController.updateArtist);
router.post('/:id/delete', ...requireArtistAccess, owns.artist(), artistController.deleteArtist);

router.get('/:artistId/songs/new', ...requireArtistAccess, owns.artist('artistId'), songController.getNewSong);
router.post('/:artistId/songs', ...requireArtistAccess, owns.artist('artistId'), upload.songFiles, validate.song, songController.createSong);

router.get('/:artistId/albums/new', ...requireArtistAccess, owns.artist('artistId'), albumController.getNewAlbum);
router.post('/:artistId/albums', ...requireArtistAccess, owns.artist('artistId'), albumCover, validate.album, albumController.createAlbum);

module.exports = router;