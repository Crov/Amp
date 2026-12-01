const User = require('../models/user.model');
const Artist = require('../models/artist.model');
const Song = require('../models/song.model');
const Album = require('../models/album.model');
const Playlist = require('../models/playlist.model');
const { httpError } = require('../middleware/error');

const sum = async (Model, expression) =>
    (await Model.aggregate([{ $group: { _id: null, total: { $sum: expression } } }]))[0]?.total || 0;

const arrayLength = (field) => ({ $size: { $ifNull: [field, []] } });

const ENTITIES = {
    users: {
        label: 'Users',
        Model: User,
        search: ['username', 'email'],
        sort: { createdAt: -1 },
        stats: async () => {
            const [total, admins, artists] = await Promise.all([
                User.countDocuments(),
                User.countDocuments({ role: 'admin' }),
                User.countDocuments({ role: 'artist' })
            ]);
            return [
                { label: 'Total users', value: total },
                { label: 'Admins', value: admins },
                { label: 'Artists', value: artists },
                { label: 'Listeners', value: total - admins - artists }
            ];
        }
    },
    artists: {
        label: 'Artists',
        Model: Artist,
        search: ['username'],
        sort: { createdAt: -1 },
        populate: { path: 'owner', select: 'username' },
        stats: async () => {
            const [total, follows, [top]] = await Promise.all([
                Artist.countDocuments(),
                sum(User, arrayLength('$followedArtists')),
                User.aggregate([
                    { $unwind: '$followedArtists' },
                    { $group: { _id: '$followedArtists', followers: { $sum: 1 } } },
                    { $sort: { followers: -1 } },
                    { $limit: 1 },
                    { $lookup: { from: 'artists', localField: '_id', foreignField: '_id', as: 'artist' } }
                ])
            ]);
            return [
                { label: 'Total artists', value: total },
                { label: 'Total follows', value: follows },
                { label: 'Most followed', value: top?.artist[0]?.username || '-', hint: top ? `${top.followers} followers` : '' }
            ];
        }
    },
    songs: {
        label: 'Songs',
        Model: Song,
        search: ['title'],
        sort: { createdAt: -1 },
        populate: [{ path: 'artist', select: 'username' }, { path: 'album', select: 'title' }],
        stats: async () => {
            const [total, plays, likes, top] = await Promise.all([
                Song.countDocuments(),
                sum(Song, '$playCount'),
                sum(Song, '$likeCount'),
                Song.findOne().sort({ playCount: -1 }).select('title playCount')
            ]);
            return [
                { label: 'Total songs', value: total },
                { label: 'Total plays', value: plays },
                { label: 'Total likes', value: likes },
                { label: 'Most played', value: top?.playCount ? top.title : '-', hint: top?.playCount ? `${top.playCount} plays` : '' }
            ];
        }
    },
    albums: {
        label: 'Albums',
        Model: Album,
        search: ['title'],
        sort: { createdAt: -1 },
        populate: { path: 'artist', select: 'username' },
        stats: async () => {
            const [total, onAlbums, singles, [biggest]] = await Promise.all([
                Album.countDocuments(),
                Song.countDocuments({ album: { $ne: null } }),
                Song.countDocuments({ album: null }),
                Song.aggregate([
                    { $match: { album: { $ne: null } } },
                    { $group: { _id: '$album', tracks: { $sum: 1 } } },
                    { $sort: { tracks: -1 } },
                    { $limit: 1 },
                    { $lookup: { from: 'albums', localField: '_id', foreignField: '_id', as: 'album' } }
                ])
            ]);
            return [
                { label: 'Total albums', value: total },
                { label: 'Songs on albums', value: onAlbums },
                { label: 'Singles', value: singles },
                { label: 'Longest tracklist', value: biggest?.album[0]?.title || '-', hint: biggest ? `${biggest.tracks} tracks` : '' }
            ];
        }
    },
    playlists: {
        label: 'Playlists',
        Model: Playlist,
        search: ['name'],
        sort: { updatedAt: -1 },
        populate: { path: 'owner', select: 'username' },
        stats: async () => {
            const [total, publicCount, entries, [largest]] = await Promise.all([
                Playlist.countDocuments(),
                Playlist.countDocuments({ isPublic: true }),
                sum(Playlist, arrayLength('$songs')),
                Playlist.aggregate([
                    { $project: { name: 1, tracks: arrayLength('$songs') } },
                    { $sort: { tracks: -1 } },
                    { $limit: 1 }
                ])
            ]);
            return [
                { label: 'Total playlists', value: total },
                { label: 'Public', value: publicCount },
                { label: 'Private', value: total - publicCount },
                { label: 'Songs in playlists', value: entries },
                { label: 'Largest playlist', value: largest?.tracks ? largest.name : '-', hint: largest?.tracks ? `${largest.tracks} songs` : '' }
            ];
        }
    }
};

exports.getDashboard = async (req, res, next) => {
    try {
        const entity = ENTITIES[req.params.entity];
        if (!entity) return next(httpError(404, 'Page not found'));

        const [list, stats] = await Promise.all([
            entity.Model.paginate(req.query, {
                search: entity.search,
                sort: entity.sort,
                populate: entity.populate,
                perPage: 15
            }),
            entity.stats()
        ]);

        res.render('adminDashboard', {
            entity: req.params.entity,
            label: entity.label,
            tabs: Object.entries(ENTITIES).map(([key, { label }]) => ({ key, label })),
            stats,
            rows: list.items,
            q: list.q,
            pagination: list.pagination
        });
    } catch (error) {
        next(error);
    }
};