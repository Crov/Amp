const Album = require('../models/album.model');
const Song = require('../models/song.model');
const { httpError } = require('../middleware/error');
const { firstError } = require('../middleware/validators');
const { toPublicPath, removeStored, discardUploads } = require('../middleware/upload');
const { canManageMusic } = require('../middleware/ownership');
const { isValidObjectId: isValidId } = require('mongoose');
const { safeReturn, withNotice } = require('../middleware/flash');

exports.listAlbums = async (req, res, next) => {
    try {
        const { items, q, pagination } = await Album.paginate(req.query, {
            search: ['title'],
            populate: { path: 'artist', select: 'username' }
        });

        res.render('browse', {
            title: 'Albums',
            basePath: '/albums',
            q,
            pagination,
            emptyText: 'No albums found.',
            items: items.map(album => ({
                href: `/albums/${album._id}`,
                image: album.coverImage,
                title: album.title,
                subtitle: album.artist?.username || 'Unknown artist'
            }))
        });
    } catch (error) {
        next(error);
    }
};

exports.getAlbum = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) return next(httpError(404, 'Album not found'));

        const album = await Album.findById(req.params.id)
            .populate('artist', 'username owner')
            .populate({
                path: 'songs',
                options: { sort: { createdAt: 1 } },
                populate: { path: 'artist', select: 'username' }
            });
        if (!album) return next(httpError(404, 'Album not found'));

        const songs = album.songs || [];
        res.render('albumDetail', {
            album,
            songs,
            totalDuration: songs.reduce((sum, song) => sum + song.duration, 0),
            canManage: canManageMusic(res.locals.currentUser, album.artist?.owner)
        });
    } catch (error) {
        next(error);
    }
};


const renderForm = (res, { status = 200, artist, album = null, values = {}, error }) =>
    res.status(status).render('albumForm', { artist, album, values, error });

exports.getNewAlbum = (req, res) => renderForm(res, { artist: req.artist });

exports.getEditAlbum = (req, res) => {
    const { album, artist } = req;
    renderForm(res, { artist, album, values: { title: album.title, releaseYear: album.releaseYear } });
};

exports.createAlbum = async (req, res, next) => {
    const artist = req.artist;
    const values = req.body || {};

    try {
        const error = req.uploadError || firstError(req);
        if (error) {
            discardUploads(req);
            return renderForm(res, { status: 400, artist, values, error });
        }

        const album = await Album.create({
            title: values.title,
            artist: artist._id,
            releaseYear: values.releaseYear || undefined,
            coverImage: req.file ? toPublicPath(req.file) : undefined
        });

        res.redirect(withNotice(`/albums/${album._id}`, 'album-created'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.updateAlbum = async (req, res, next) => {
    const { album, artist } = req;
    const values = req.body || {};

    try {
        const error = req.uploadError || firstError(req);
        if (error) {
            discardUploads(req);
            return renderForm(res, { status: 400, artist, album, values, error });
        }

        const oldCover = album.coverImage;
        album.title = values.title;
        if (values.releaseYear) album.releaseYear = values.releaseYear;
        if (req.file) album.coverImage = toPublicPath(req.file);

        await album.save();
        if (req.file) removeStored(oldCover);

        res.redirect(withNotice(`/albums/${album._id}`, 'album-updated'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.deleteAlbum = async (req, res, next) => {
    try {
        const { album, artist } = req;
        await album.deleteOne();

        const fallback = artist.owner.equals(req.user._id) ? '/artists/portal' : `/artists/${artist._id}`;
        res.redirect(withNotice(safeReturn(req, fallback), 'album-deleted'));
    } catch (error) {
        next(error);
    }
};

exports.getTracklist = async (req, res, next) => {
    try {
        const { album, artist } = req;
        const songs = await Song.find({ artist: artist._id })
            .sort({ title: 1 })
            .populate('album', 'title');

        res.render('albumTracklist', { album, artist, songs });
    } catch (error) {
        next(error);
    }
};

exports.saveTracklist = async (req, res, next) => {
    try {
        const { album, artist } = req;
        const chosen = [].concat(req.body?.songs || []).filter(isValidId);

        const allowed = (await Song.find({ _id: { $in: chosen }, artist: artist._id }).select('_id'))
            .map(song => song._id);

        await Song.updateMany(
            { album: album._id, _id: { $nin: allowed } },
            { $set: { album: null } }
        );
        await Song.updateMany({ _id: { $in: allowed } }, { $set: { album: album._id } });

        res.redirect(withNotice(`/albums/${album._id}`, 'tracklist-saved'));
    } catch (error) {
        next(error);
    }
};