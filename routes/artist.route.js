const express = require('express');
const router = express.Router();
const artistController = require('../controllers/artist.controller');
const auth = require('../middleware/auth');
const artistUpload = require('../middleware/artistUpload');
const { httpError } = require('../middleware/error');

const requireArtistAccess = [
    auth.authenticateToken,
    auth.authorize(['artist', 'admin'])
];

const handleUpload = (req, res, next) => {
    artistUpload.single('profilePicture')(req, res, (error) => {
        if (!error) return next();
        return next(httpError(400, error.message));
    });
};

router.get('/portal', ...requireArtistAccess, artistController.getArtistPortal);
router.get('/new', ...requireArtistAccess, (req, res) => res.render('createArtist'));
router.post('/', ...requireArtistAccess, handleUpload, artistController.createArtist);

router.get('/:id', artistController.getArtistProfile);
router.post('/:id/follow', auth.authenticateToken, artistController.toggleFollow);
router.get('/:id/manage', ...requireArtistAccess, artistController.getManageArtist);
router.post('/:id/manage', ...requireArtistAccess, handleUpload, artistController.updateArtist);
router.post('/:id/delete', ...requireArtistAccess, artistController.deleteArtist);

module.exports = router;