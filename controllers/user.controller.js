const User = require('../models/user.model');
const Playlist = require('../models/playlist.model');
const Artist = require('../models/artist.model');
const Song = require('../models/song.model');
const mongoose = require('mongoose');
const { httpError } = require('../middleware/error');

const getUserPlaylists = (userId) =>
    Playlist.find({ owner: userId }).sort({ updatedAt: -1 });

exports.getUserProfile = async (req, res, next) => {
    try {
        const userId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return next(httpError(404, 'User not found'));
        }

        const user = await User.findById(userId)
            .populate('followedArtists')
            .populate({
                path: 'likedSongs',
                populate: {
                    path: 'artist',
                    select: 'username'
                }
            })
            .populate({
                path: 'recentlyPlayed.song',
                populate: {
                    path: 'artist',
                    select: 'username'
                }
            });

        if (!user) {
            return next(httpError(404, 'User not found'));
        }

        const isOwner = !!res.locals.currentUser && res.locals.currentUser._id.equals(user._id);
        const playlists = (await getUserPlaylists(userId))
            .filter(playlist => playlist.isPublic || isOwner);
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentlyPlayed = user.recentlyPlayed.filter(
            entry => entry.playedAt >= thirtyDaysAgo && entry.song
        );

        res.render('userProfile', {
            user,
            playlists,
            songs: user.likedSongs,
            artists: user.followedArtists,
            recentlyPlayed,
            updated: req.query.updated === '1'
        });
    } catch (error) {
        next(error);
    }
}

exports.updateRole = async (req, res, next) => {
    try {
        const { role } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return next(httpError(404, 'User not found'));
        }
        if (!['user', 'artist'].includes(role)) {
            return next(httpError(400, 'Invalid role'));
        }

        const user = await User.findOneAndUpdate(
            { _id: req.params.id, role: { $in: ['user', 'artist'] } },
            { $set: { role } },
            { returnDocument: 'after', runValidators: true }
        );
        if (!user) {
            return next(httpError(409, 'This user\'s role cannot be changed'));
        }

        res.redirect(`/users/${user._id}?updated=1`);
    } catch (error) {
        next(error);
    }
};

exports.deleteUser = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return next(httpError(404, 'User not found'));
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return next(httpError(404, 'User not found'));
        }
        if (user.role === 'admin') {
            return next(httpError(403, 'Admins cannot be deleted'));
        }
        if (await Artist.exists({ owner: user._id })) {
            return next(httpError(409, 'Delete this user\'s artists first'));
        }

        await Promise.all([
            Playlist.deleteMany({ owner: user._id }),
            Song.updateMany({ _id: { $in: user.likedSongs } }, { $inc: { likeCount: -1 } })
        ]);
        await user.deleteOne();

        res.redirect('/home');
    } catch (error) {
        next(error);
    }
};

exports.recordRecentlyPlayed = async (req, res, next) => {
    try {
        if (req.user.id !== req.params.id) {
            return next(httpError(403, 'Access denied'));
        }

        if (!mongoose.Types.ObjectId.isValid(req.params.id) ||
            !mongoose.Types.ObjectId.isValid(req.params.songId)) {
            return next(httpError(404, 'Song not found'));
        }

        const song = await Song.findById(req.params.songId);
        if (!song) {
            return next(httpError(404, 'Song not found'));
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return next(httpError(404, 'User not found'));
        }

        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentEntries = user.recentlyPlayed.filter(
            entry => entry.playedAt >= thirtyDaysAgo &&
                entry.song.toString() !== req.params.songId
        );

        recentEntries.unshift({
            song: req.params.songId,
            playedAt: new Date()
        });

        user.recentlyPlayed = recentEntries.slice(0, 30);
        await user.save();
        await Song.findByIdAndUpdate(req.params.songId, { $inc: { playCount: 1 } });

        res.status(204).send();
    } catch (error) {
        next(error);
    }
}

exports.getUserPlaylists = getUserPlaylists;