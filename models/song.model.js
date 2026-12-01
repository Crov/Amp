const mongoose = require('mongoose');
const { paginate, removeFilesOnDelete } = require('./plugins');

const songSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxLength: 100
    },
    artist: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Artist',
        required: true
    },
    album: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Album',
        default: null
    },
    duration: {
        type: Number,
        required: true,
        min: 1,
        max: 86400
    },
    audioFile: {
        type: String,
        trim: true
    },
    coverImage: {
        type: String,
        trim: true
    },
    releaseDate: {
        type: Date,
        default: Date.now
    },
    playCount: {
        type: Number,
        default: 0,
        min: 0
    },
    likeCount: {
        type: Number,
        default: 0,
        min: 0
    }
}, { timestamps: true });

songSchema.plugin(paginate);
songSchema.plugin(removeFilesOnDelete(['coverImage', 'audioFile']));

songSchema.pre('deleteOne', { document: true, query: false }, async function () {
    await this.model('Playlist').updateMany(
        { 'songs.song': this._id },
        { $pull: { songs: { song: this._id } } }
    );
    await this.model('User').updateMany(
        { $or: [{ likedSongs: this._id }, { 'recentlyPlayed.song': this._id }] },
        { $pull: { likedSongs: this._id, recentlyPlayed: { song: this._id } } }
    );
});

songSchema.index({ artist: 1, createdAt: -1 });
songSchema.index({ album: 1 });
songSchema.index({ title: 1 });
songSchema.index({ createdAt: -1 });
songSchema.index({ playCount: -1 });

module.exports = mongoose.model('Song', songSchema);