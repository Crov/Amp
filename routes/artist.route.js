const express = require('express');
const router = express.Router();
const artistController = require('../controllers/artist.controller');
const auth = require('../middleware/auth');
const artistUpload = require('../middleware/artistUpload');
const { httpError } = require('../middleware/error');

router.get('/portal', auth.authenticateToken, artistController.getArtistPortal);
router.post('/', auth.authenticateToken, (req, res, next) => {
    artistUpload.single('profilePicture')(req, res, (error) => {
        if (!error) return next();

        return next(httpError(400, error.message));
    });
}, artistController.createArtist);

router.get('/:id', artistController.getArtistProfile);

module.exports = router;
