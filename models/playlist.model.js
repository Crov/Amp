const mongoose = require('mongoose');
const { paginate, removeFilesOnDelete } = require('./plugins');

const playlistSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxLength: 50
    },
    description: {
        type: String,
        trim: true,
        maxLength: 200
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    songs: [new mongoose.Schema({
        song: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Song',
            required: true
        },
        addedAt: {
            type: Date,
            default: Date.now
        }
    })],
    isPublic: {
        type: Boolean,
        default: true
    },
    playlistImage: {
        type: String,
        trim: true
    }
}, { timestamps: true });

playlistSchema.plugin(paginate);
playlistSchema.plugin(removeFilesOnDelete(['playlistImage']));

playlistSchema.index({ owner: 1, updatedAt: -1 });
playlistSchema.index({ isPublic: 1, updatedAt: -1 });
playlistSchema.index({ 'songs.song': 1 });

module.exports = mongoose.model('Playlist', playlistSchema);