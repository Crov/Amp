const Song = require('../models/song.model');
const Album = require('../models/album.model');
const User = require('../models/user.model');
const Playlist = require('../models/playlist.model');
const { httpError } = require('../middleware/error');
const { firstError } = require('../middleware/validators');
const { toPublicPath, removeStored, discardUploads } = require('../middleware/upload');
const { canManageMusic } = require('../middleware/ownership');
const { isValidObjectId: isValidId } = require('mongoose');
const { safeReturn, withNotice } = require('../middleware/flash');

const loadSong = async (req, next) => {
    if (!isValidId(req.params.id)) {
        next(httpError(404, 'Song not found'));
        return null;
    }

    const song = await Song.findById(req.params.id)
        .populate('artist', 'username owner')
        .populate('album', 'title');
    if (!song) {
        next(httpError(404, 'Song not found'));
        return null;
    }

    return song;
};

exports.listSongs = async (req, res, next) => {
    try {
        const { items, q, pagination } = await Song.paginate(req.query, {
            search: ['title'],
            populate: { path: 'artist', select: 'username' }
        });

        res.render('browse', {
            title: 'Songs',
            basePath: '/songs',
            q,
            pagination,
            emptyText: 'No songs found.',
            items: items.map(song => ({
                href: `/songs/${song._id}`,
                song,
                image: song.coverImage,
                title: song.title,
                subtitle: song.artist?.username || 'Unknown artist'
            }))
        });
    } catch (error) {
        next(error);
    }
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
            canManage: canManageMusic(me, song.artist?.owner)
        });
    } catch (error) {
        next(error);
    }
};


const renderForm = async (res, { status = 200, artist, song = null, values = {}, error }) => {
    const albums = await Album.find({ artist: artist._id }).sort({ title: 1 });
    res.status(status).render('songForm', { artist, song, albums, values, error });
};

exports.getNewSong = async (req, res, next) => {
    try {
        await renderForm(res, { artist: req.artist });
    } catch (error) {
        next(error);
    }
};

exports.getEditSong = async (req, res, next) => {
    try {
        const { song, artist } = req;
        await renderForm(res, {
            artist,
            song,
            values: { title: song.title, duration: song.duration, album: song.album?.toString() || '' }
        });
    } catch (error) {
        next(error);
    }
};

const readSongInput = async (req) => {
    const values = req.body || {};
    const audio = req.files?.audioFile?.[0];
    const cover = req.files?.coverImage?.[0];

    let error = req.uploadError || firstError(req);
    if (!error && values.album && !(await Album.exists({ _id: values.album, artist: req.artist._id }))) {
        error = 'That album does not belong to this artist';
    }

    return { values, audio, cover, error };
};

exports.createSong = async (req, res, next) => {
    const artist = req.artist;
    try {
        const { values, audio, cover, error: inputError } = await readSongInput(req);
        const error = inputError;

        if (error) {
            discardUploads(req);
            return renderForm(res, { status: 400, artist, values, error });
        }

        const song = await Song.create({
            title: values.title,
            artist: artist._id,
            album: values.album || null,
            duration: values.duration,
            audioFile: audio ? toPublicPath(audio) : undefined,
            coverImage: cover ? toPublicPath(cover) : undefined
        });

        res.redirect(withNotice(`/songs/${song._id}`, 'song-created'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.updateSong = async (req, res, next) => {
    const { song, artist } = req;
    try {
        const { values, audio, cover, error } = await readSongInput(req);

        if (error) {
            discardUploads(req);
            return renderForm(res, { status: 400, artist, song, values, error });
        }

        const oldAudio = song.audioFile;
        const oldCover = song.coverImage;

        song.title = values.title;
        song.duration = values.duration;
        song.album = values.album || null;
        if (audio) song.audioFile = toPublicPath(audio);
        if (cover) song.coverImage = toPublicPath(cover);

        await song.save();
        if (audio) removeStored(oldAudio);
        if (cover) removeStored(oldCover);

        res.redirect(withNotice(`/songs/${song._id}`, 'song-updated'));
    } catch (error) {
        discardUploads(req);
        next(error);
    }
};

exports.deleteSong = async (req, res, next) => {
    try {
        const { song, artist } = req;
        await song.deleteOne();

        const fallback = artist.owner.equals(req.user._id) ? '/artists/portal' : `/artists/${artist._id}`;
        res.redirect(withNotice(safeReturn(req, fallback), 'song-deleted'));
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

        const { playlistId } = req.body || {};
        if (!isValidId(playlistId)) {
            return next(httpError(400, 'Choose a playlist'));
        }

        const playlist = await Playlist.findOne({ _id: playlistId, owner: req.user.id });
        if (!playlist) {
            return next(httpError(404, 'Playlist not found'));
        }

        if (playlist.songs.some(entry => entry.song.equals(song._id))) {
            return res.redirect(withNotice(`/songs/${song._id}`, 'playlist-exists'));
        }

        playlist.songs.push({ song: song._id });
        await playlist.save();

        res.redirect(withNotice(`/songs/${song._id}`, 'playlist-added'));
    } catch (error) {
        next(error);
    }
};

exports.recordPlay = async (req, res, next) => {
    try {
        if (!req.user) return res.sendStatus(401);
        if (!isValidId(req.params.id)) return next(httpError(404, 'Song not found'));

        const song = await Song.findByIdAndUpdate(req.params.id, { $inc: { playCount: 1 } });
        if (!song) return next(httpError(404, 'Song not found'));

        await User.updateOne({ _id: req.user._id }, { $pull: { recentlyPlayed: { song: song._id } } });
        await User.updateOne({ _id: req.user._id }, {
            $push: {
                recentlyPlayed: {
                    $each: [{ song: song._id, playedAt: new Date() }],
                    $position: 0,
                    $slice: 30
                }
            }
        });

        res.sendStatus(204);
    } catch (error) {
        next(error);
    }
};