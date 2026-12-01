const Playlist = require('../models/playlist.model');
const Song = require('../models/song.model');
const { httpError } = require('../middleware/error');
const { firstError } = require('../middleware/validators');
const { toPublicPath, removeStored, discardUploads } = require('../middleware/upload');
const { canManageOwn } = require('../middleware/ownership');
const { isValidObjectId: isValidId } = require('mongoose');
const { safeReturn, withNotice } = require('../middleware/flash');

exports.listPlaylists = async (req, res, next) => {
    try {
        const me = res.locals.currentUser;
        const filter = me ? { $or: [{ isPublic: true }, { owner: me._id }] } : { isPublic: true };

        const { items, q, pagination } = await Playlist.paginate(req.query, {
            filter,
            search: ['name'],
            sort: { updatedAt: -1 },
            populate: { path: 'owner', select: 'username' }
        });

        res.render('browse', {
            title: 'Playlists',
            basePath: '/playlists',
            q,
            pagination,
            emptyText: 'No playlists found.',
            action: me ? { href: '/playlists/new', label: 'New playlist' } : null,
            items: items.map(playlist => ({
                href: `/playlists/${playlist._id}`,
                image: playlist.playlistImage,
                title: playlist.name,
                subtitle: `By ${playlist.owner?.username || 'unknown'}${playlist.isPublic ? '' : ' · Private'}`
            }))
        });
    } catch (error) {
        next(error);
    }
};

const renderForm = (res, { status = 200, playlist = null, values = {}, error }) =>
    res.status(status).render('playlistForm', { playlist, values, error });

exports.getNewPlaylist = (req, res) => renderForm(res, { values: { visibility: 'public' } });

exports.getEditPlaylist = (req, res) => {
    const { playlist } = req;
    renderForm(res, {
        playlist,
        values: {
            name: playlist.name,
            description: playlist.description,
            visibility: playlist.isPublic ? 'public' : 'private'
        }
    });
};

exports.createPlaylist = async (req, res, next) => {
    const values = req.body || {};
    try {
        const error = req.uploadError || firstError(req);
        if (error) {
            discardUploads(req);
            return renderForm(res, { status: 400, values, error });
        }

        const playlist = await Playlist.create({
            name: values.name,
            description: values.description || undefined,
            isPublic: values.visibility !== 'private',
            owner: req.user._id,
            playlistImage: req.file ? toPublicPath(req.file) : undefined
        });

        res.redirect(withNotice(`/playlists/${playlist._id}`, 'playlist-created'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.updatePlaylist = async (req, res, next) => {
    const { playlist } = req;
    const values = req.body || {};
    try {
        const error = req.uploadError || firstError(req);
        if (error) {
            discardUploads(req);
            return renderForm(res, { status: 400, playlist, values, error });
        }

        const oldImage = playlist.playlistImage;
        playlist.name = values.name;
        playlist.description = values.description || undefined;
        playlist.isPublic = values.visibility !== 'private';
        if (req.file) playlist.playlistImage = toPublicPath(req.file);

        await playlist.save();
        if (req.file) removeStored(oldImage);

        res.redirect(withNotice(`/playlists/${playlist._id}`, 'playlist-updated'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.deletePlaylist = async (req, res, next) => {
    try {
        await req.playlist.deleteOne();

        const fallback = req.playlist.owner.equals(req.user._id) ? '/home' : `/users/${req.playlist.owner}`;
        res.redirect(withNotice(safeReturn(req, fallback), 'playlist-deleted'));
    } catch (error) {
        next(error);
    }
};


exports.getPlaylist = async (req, res, next) => {
    try {
        const playlistId = req.params.id;

        if (!isValidId(playlistId)) {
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
        const canManage = canManageOwn(me, playlist.owner._id);
        if (!playlist.isPublic && !canManage) {
            return next(httpError(404, 'Playlist not found'));
        }

        res.render('playlist', {
            playlist,
            canManage,
            songs: playlist.songs.filter(entry => entry.song)
        });
    } catch (error) {
        next(error);
    }
};


exports.getPlaylistSongs = async (req, res, next) => {
    try {
        const playlist = await req.playlist.populate({
            path: 'songs.song',
            populate: { path: 'artist', select: 'username' }
        });

        const entries = playlist.songs.filter(entry => entry.song);
        const inPlaylist = entries.map(entry => entry.song._id);

        const { items: candidates, q } = await Song.paginate({ q: req.query.q }, {
            filter: { _id: { $nin: inPlaylist } },
            search: ['title'],
            populate: { path: 'artist', select: 'username' }
        });

        res.render('playlistSongs', { playlist, entries, candidates, q });
    } catch (error) {
        next(error);
    }
};

exports.addPlaylistSong = async (req, res, next) => {
    try {
        const { playlist } = req;
        const { songId, q } = req.body || {};

        if (!isValidId(songId) || !(await Song.exists({ _id: songId }))) {
            return next(httpError(404, 'Song not found'));
        }

        const result = await Playlist.updateOne(
            { _id: playlist._id, 'songs.song': { $ne: songId } },
            { $push: { songs: { song: songId } } }
        );

        const notice = result.modifiedCount ? 'playlist-song-added' : 'playlist-exists';
        const search = typeof q === 'string' && q ? `&q=${encodeURIComponent(q.slice(0, 100))}` : '';
        res.redirect(`/playlists/${playlist._id}/songs?notice=${notice}${search}`);
    } catch (error) {
        next(error);
    }
};

exports.removePlaylistSong = async (req, res, next) => {
    try {
        const { playlist } = req;
        if (!isValidId(req.params.songId)) return next(httpError(404, 'Song not found'));

        await Playlist.updateOne(
            { _id: playlist._id },
            { $pull: { songs: { song: req.params.songId } } }
        );

        res.redirect(withNotice(`/playlists/${playlist._id}/songs`, 'playlist-song-removed'));
    } catch (error) {
        next(error);
    }
};