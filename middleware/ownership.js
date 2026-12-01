const Artist = require('../models/artist.model');
const Song = require('../models/song.model');
const Album = require('../models/album.model');
const Playlist = require('../models/playlist.model');
const User = require('../models/user.model');
const { httpError } = require('./error');
const { isValidObjectId: isValidId } = require('mongoose');

exports.canManageMusic = (user, ownerId) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return user.role === 'artist' && !!ownerId && ownerId.equals(user._id);
};

exports.canManageOwn = (user, ownerId) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return !!ownerId && ownerId.equals(user._id);
};

const { canManageMusic, canManageOwn } = exports;

const notFound = (label) => httpError(404, `${label} not found`);

exports.artist = (param = 'id') => async (req, res, next) => {
    try {
        if (!isValidId(req.params[param])) return next(notFound('Artist'));

        const artist = await Artist.findById(req.params[param]);
        if (!artist) return next(notFound('Artist'));
        if (!canManageMusic(req.user, artist.owner)) return next(httpError(403, 'Access denied'));

        req.artist = artist;
        next();
    } catch (error) {
        next(error);
    }
};

const throughArtist = (Model, label, key) => (param = 'id') => async (req, res, next) => {
    try {
        if (!isValidId(req.params[param])) return next(notFound(label));

        const record = await Model.findById(req.params[param]);
        if (!record) return next(notFound(label));

        const artist = await Artist.findById(record.artist);
        if (!canManageMusic(req.user, artist?.owner)) return next(httpError(403, 'Access denied'));

        req[key] = record;
        req.artist = artist;
        next();
    } catch (error) {
        next(error);
    }
};

exports.song = throughArtist(Song, 'Song', 'song');
exports.album = throughArtist(Album, 'Album', 'album');

exports.playlist = (param = 'id') => async (req, res, next) => {
    try {
        if (!isValidId(req.params[param])) return next(notFound('Playlist'));

        const playlist = await Playlist.findById(req.params[param]);
        if (!playlist) return next(notFound('Playlist'));
        if (!canManageOwn(req.user, playlist.owner)) return next(httpError(403, 'Access denied'));

        req.playlist = playlist;
        next();
    } catch (error) {
        next(error);
    }
};

exports.user = (param = 'id') => async (req, res, next) => {
    try {
        if (!isValidId(req.params[param])) return next(notFound('User'));
        const isSelf = req.user._id.equals(req.params[param]);
        if (!isSelf && req.user.role !== 'admin') {
            return next(httpError(403, 'Access denied'));
        }

        const user = await User.findById(req.params[param]).select('+password');
        if (!user) return next(notFound('User'));

        req.targetUser = user;
        next();
    } catch (error) {
        next(error);
    }
};