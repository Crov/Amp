const Playlist = require('../models/playlist.model');
const mongoose = require('mongoose');
const { httpError } = require('../middleware/error');

exports.getPlaylist = async (req, res, next) => {
    try {
        const playlistId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(playlistId)) {
            return next(httpError(404, 'Playlist not found'));
        }

        const playlist = await Playlist.findById(playlistId)
            .populate('owner', 'username')
            .populate({
                path: 'songs.song',
                populate: {
                    path: 'artist',
                    select: 'username'
                }
            });
        if (!playlist) {
            return next(httpError(404, 'Playlist not found'));
        }

        const me = res.locals.currentUser;
        const canView = playlist.isPublic ||
            (me && (me.role === 'admin' || playlist.owner._id.equals(me._id)));
        if (!canView) {
            return next(httpError(404, 'Playlist not found'));
        }

        res.render('playlist', {
            playlist,
            songs: playlist.songs.filter(entry => entry.song)
        });
    } catch (error) {
        next(error);
    }
};