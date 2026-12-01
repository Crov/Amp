const Artist = require('../models/artist.model');
const Song = require('../models/song.model');
const Album = require('../models/album.model');
const User = require('../models/user.model');
const { httpError } = require('../middleware/error');
const { firstError } = require('../middleware/validators');
const { toPublicPath, removeStored, discardUploads } = require('../middleware/upload');
const { canManageMusic } = require('../middleware/ownership');
const { isValidObjectId: isValidId } = require('mongoose');
const { safeReturn, withNotice } = require('../middleware/flash');

exports.listArtists = async (req, res, next) => {
    try {
        const { items, q, pagination } = await Artist.paginate(req.query, {
            search: ['username'],
            sort: { username: 1 }
        });

        res.render('browse', {
            title: 'Artists',
            basePath: '/artists',
            q,
            pagination,
            emptyText: 'No artists found.',
            items: items.map(artist => ({
                href: `/artists/${artist._id}`,
                image: artist.profilePicture,
                title: artist.username
            }))
        });
    } catch (error) {
        next(error);
    }
};

exports.getNewArtist = async (req, res, next) => {
    try {
        if (await Artist.exists({ owner: req.user._id })) {
            return res.redirect('/artists/portal');
        }
        res.render('createArtist', { values: {} });
    } catch (error) {
        next(error);
    }
};

exports.createArtist = async (req, res, next) => {
    const values = req.body || {};
    const fail = (status, error) => {
        discardUploads(req);
        return res.status(status).render('createArtist', { error, values });
    };

    try {
        const error = req.uploadError || firstError(req);
        if (error) return fail(400, error);

        if (await Artist.exists({ owner: req.user._id })) {
            return fail(409, 'Your account already manages an artist. Use the artist portal to edit it');
        }

        await Artist.create({
            username: values.username,
            bio: values.bio || undefined,
            owner: req.user._id,
            profilePicture: req.file ? toPublicPath(req.file) : undefined
        });

        res.redirect(withNotice('/artists/portal', 'artist-created'));
    } catch (error) {
        if (error.code === 11000) return fail(409, 'Your account already manages an artist');
        discardUploads(req);
        next(error);
    }
};

const renderPortal = async (res, artist) => {
    if (!artist) return res.render('artistPortal', { artist: null, songs: [], albums: [], trackCounts: {} });

    const [songs, albums] = await Promise.all([
        Song.find({ artist: artist._id }).sort({ createdAt: -1 }).populate('album', 'title'),
        Album.find({ artist: artist._id }).sort({ releaseYear: -1, createdAt: -1 })
    ]);

    const trackCounts = {};
    songs.forEach(song => {
        if (song.album) trackCounts[song.album._id] = (trackCounts[song.album._id] || 0) + 1;
    });

    res.render('artistPortal', { artist, songs, albums, trackCounts });
};

exports.getArtistPortal = async (req, res, next) => {
    try {
        await renderPortal(res, await Artist.findOne({ owner: req.user._id }));
    } catch (error) {
        next(error);
    }
};

exports.getArtistPortalById = async (req, res, next) => {
    try {
        await renderPortal(res, req.artist);
    } catch (error) {
        next(error);
    }
};

exports.getArtistProfile = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) return next(httpError(404, 'Artist not found'));

        const artist = await Artist.findById(req.params.id)
            .populate({ path: 'songs', options: { sort: { createdAt: -1 } } })
            .populate({ path: 'albums', options: { sort: { releaseYear: -1, createdAt: -1 } } });
        if (!artist) return next(httpError(404, 'Artist not found'));

        const me = res.locals.currentUser;
        const following = me
            ? !!(await User.exists({ _id: me._id, followedArtists: artist._id }))
            : false;

        res.render('artistProfile', {
            artist,
            songs: artist.songs || [],
            albums: artist.albums || [],
            following,
            canManage: canManageMusic(me, artist.owner),
            isOwner: !!me && artist.owner.equals(me._id)
        });
    } catch (error) {
        next(error);
    }
};

exports.toggleFollow = async (req, res, next) => {
    try {
        const artistId = req.params.id;

        if (!isValidId(artistId) || !(await Artist.exists({ _id: artistId }))) {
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

exports.getManageArtist = (req, res) => {
    res.render('manageArtist', { artist: req.artist, values: req.artist });
};

exports.updateArtist = async (req, res, next) => {
    const artist = req.artist;
    const values = req.body || {};
    const fail = (status, error) => {
        discardUploads(req);
        return res.status(status).render('manageArtist', { artist, error, values });
    };

    try {
        const error = req.uploadError || firstError(req);
        if (error) return fail(400, error);

        const oldPicture = artist.profilePicture;
        artist.username = values.username;
        artist.bio = values.bio || undefined;
        if (req.file) artist.profilePicture = toPublicPath(req.file);

        await artist.save();
        if (req.file) removeStored(oldPicture);

        res.redirect(withNotice(`/artists/${artist._id}`, 'artist-updated'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.deleteArtist = async (req, res, next) => {
    try {
        await req.artist.deleteOne();
        res.redirect(withNotice(safeReturn(req, '/artists/portal'), 'artist-deleted'));
    } catch (error) {
        next(error);
    }
};