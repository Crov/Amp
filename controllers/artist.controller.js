const Artist = require('../models/artist.model');
const Song = require('../models/song.model');
const Album = require('../models/album.model');
const User = require('../models/user.model');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { httpError } = require('../middleware/error');

const UPLOAD_PREFIX = '/uploads/artists/';

const removeUploadedFile = (req) => {
    if (req.file) {
        fs.unlink(req.file.path, () => {});
    }
};

// Deletes a previously stored picture, but only if it lives in the artist uploads folder
const removeStoredPicture = (publicPath) => {
    if (publicPath && publicPath.startsWith(UPLOAD_PREFIX)) {
        fs.unlink(path.join(__dirname, '..', 'public', publicPath), () => {});
    }
};

const validName = (username) => username && username.length >= 3 && username.length <= 26;

// Loads an artist the current user is allowed to manage, or calls next() with an error and returns null
const loadManageableArtist = async (req, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        next(httpError(404, 'Artist not found'));
        return null;
    }

    const artist = await Artist.findById(req.params.id);
    if (!artist) {
        next(httpError(404, 'Artist not found'));
        return null;
    }

    const isOwner = artist.owner.equals(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
        next(httpError(403, 'Access denied'));
        return null;
    }

    return artist;
};

exports.createArtist = async (req, res, next) => {
    try {
        const username = req.body.username?.trim();
        const bio = req.body.bio?.trim();
        if (!validName(username)) {
            removeUploadedFile(req);
            return next(httpError(400, 'Artist name must be between 3 and 26 characters'));
        }

        const artist = await Artist.create({
            username,
            bio: bio || undefined,
            owner: req.user.id,
            profilePicture: req.file ? `${UPLOAD_PREFIX}${req.file.filename}` : undefined
        });

        res.redirect(`/artists/${artist._id}`);
    } catch (error) {
        removeUploadedFile(req);
        next(error);
    }
};

exports.getArtistPortal = async (req, res, next) => {
    try {
        const artists = await Artist.find({ owner: req.user._id }).sort({ createdAt: -1 });
        res.render('artistPortal', { artists });
    } catch (error) {
        next(error);
    }
};

exports.getArtistProfile = async (req, res, next) => {
    try {
        const artistId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(artistId)) {
            return next(httpError(404, 'Artist not found'));
        }

        const artist = await Artist.findById(artistId).populate('songs').populate('albums');
        if (!artist) {
            return next(httpError(404, 'Artist not found'));
        }

        const me = res.locals.currentUser;
        const following = me
            ? !!(await User.exists({ _id: me._id, followedArtists: artist._id }))
            : false;
        const canManage = !!me && (me.role === 'admin' || artist.owner.equals(me._id));

        res.render('artistProfile', {
            artist,
            songs: artist.songs || [],
            albums: artist.albums || [],
            following,
            canManage
        });
    } catch (error) {
        next(error);
    }
};

exports.toggleFollow = async (req, res, next) => {
    try {
        const artistId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(artistId) || !(await Artist.exists({ _id: artistId }))) {
            return next(httpError(404, 'Artist not found'));
        }

        const following = await User.exists({ _id: req.user.id, followedArtists: artistId });
        await User.updateOne(
            { _id: req.user.id },
            following
                ? { $pull: { followedArtists: artistId } }
                : { $addToSet: { followedArtists: artistId } }
        );

        res.redirect(`/artists/${artistId}`);
    } catch (error) {
        next(error);
    }
};

exports.getManageArtist = async (req, res, next) => {
    try {
        const artist = await loadManageableArtist(req, next);
        if (!artist) return;

        res.render('manageArtist', { artist });
    } catch (error) {
        next(error);
    }
};

exports.updateArtist = async (req, res, next) => {
    try {
        const artist = await loadManageableArtist(req, next);
        if (!artist) return removeUploadedFile(req);

        const username = req.body.username?.trim();
        const bio = req.body.bio?.trim();
        if (!validName(username)) {
            removeUploadedFile(req);
            return next(httpError(400, 'Artist name must be between 3 and 26 characters'));
        }

        artist.username = username;
        artist.bio = bio || undefined;

        if (req.file) {
            removeStoredPicture(artist.profilePicture);
            artist.profilePicture = `${UPLOAD_PREFIX}${req.file.filename}`;
        }

        await artist.save();
        res.redirect(`/artists/${artist._id}`);
    } catch (error) {
        removeUploadedFile(req);
        next(error);
    }
};

exports.deleteArtist = async (req, res, next) => {
    try {
        const artist = await loadManageableArtist(req, next);
        if (!artist) return;

        const songIds = (await Song.find({ artist: artist._id }).select('_id')).map(song => song._id);

        await Promise.all([
            Song.deleteMany({ artist: artist._id }),
            Album.deleteMany({ artist: artist._id }),
            User.updateMany({}, {
                $pull: {
                    followedArtists: artist._id,
                    likedSongs: { $in: songIds }
                }
            })
        ]);

        removeStoredPicture(artist.profilePicture);
        await artist.deleteOne();

        res.redirect('/artists/portal');
    } catch (error) {
        next(error);
    }
};