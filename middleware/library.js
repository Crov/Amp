const Playlist = require('../models/playlist.model');

exports.populateLibrary = async (req, res, next) => {
    try {
        const user = res.locals.currentUser;
        res.locals.libraryPlaylists = user
            ? await Playlist.find({ owner: user._id }).sort({ updatedAt: -1 })
            : [];
        next();
    } catch (error) {
        next(error);
    }
};