const Song = require('../models/song.model');
const User = require('../models/user.model');
const Playlist = require('../models/playlist.model');
const mongoose = require('mongoose');
const { httpError } = require('../middleware/error');

const notices = {
    added: 'Added to your playlist.',
    exists: 'That song is already in the playlist.'
};

// Loads the song from the URL, or calls next() with an error and returns null
const loadSong = async (req, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        next(httpError(404, 'Song not found'));
        return null;
    }

    const song = await Song.findById(req.params.id)
        .populate('artist', 'username')
        .populate('album', 'title');
    if (!song) {
        next(httpError(404, 'Song not found'));
        return null;
    }

    return song;
};

exports.getSong = async (req, res, next) => {
    try {
        const song = await loadSong(req, next);
        if (!song) return;

        const me = res.locals.currentUser;
        const liked = me
            ? !!(await User.exists({ _id: me._id, likedSongs: song._id }))
            : false;

        res.render('song', {
            song,
            liked,
            notice: notices[req.query.playlist]
        });
    } catch (error) {
        next(error);
    }
};

exports.toggleLike = async (req, res, next) => {
    try {
        const song = await loadSong(req, next);
        if (!song) return;

        const liked = await User.exists({ _id: req.user.id, likedSongs: song._id });
        await User.updateOne(
            { _id: req.user.id },
            liked
                ? { $pull: { likedSongs: song._id } }
                : { $addToSet: { likedSongs: song._id } }
        );
        await Song.updateOne({ _id: song._id }, { $inc: { likeCount: liked ? -1 : 1 } });

        res.redirect(`/songs/${song._id}`);
    } catch (error) {
        next(error);
    }
};

exports.addToPlaylist = async (req, res, next) => {
    try {
        const song = await loadSong(req, next);
        if (!song) return;

        const { playlistId } = req.body;
        if (!mongoose.Types.ObjectId.isValid(playlistId)) {
            return next(httpError(400, 'Choose a playlist'));
        }

        const playlist = await Playlist.findOne({ _id: playlistId, owner: req.user.id });
        if (!playlist) {
            return next(httpError(404, 'Playlist not found'));
        }

        if (playlist.songs.some(entry => entry.song.equals(song._id))) {
            return res.redirect(`/songs/${song._id}?playlist=exists`);
        }

        playlist.songs.push({ song: song._id });
        await playlist.save();

        res.redirect(`/songs/${song._id}?playlist=added`);
    } catch (error) {
        next(error);
    }
};