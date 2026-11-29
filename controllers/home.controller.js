const Song = require('../models/song.model');
const Artist = require('../models/artist.model');
const Playlist = require('../models/playlist.model');

exports.getHome = async (req, res, next) => {
    try {
        const [songs, artists, playlists] = await Promise.all([
            Song.find().sort({ createdAt: -1 }).limit(20).populate('artist', 'username'),
            Artist.find().sort({ createdAt: -1 }).limit(20),
            Playlist.find({ isPublic: true }).sort({ updatedAt: -1 }).limit(20)
        ]);
        res.render('home', { songs, artists, playlists });
    } catch (error) {
        next(error);
    }
};