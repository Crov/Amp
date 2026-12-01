const mongoose = require('mongoose');
const { paginate, removeFilesOnDelete } = require('./plugins');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        minLength: 3,
        maxLength: 16
    },
    email: {
        type: String,
        required: true,
        unique: true,
        maxLength: 50,
        match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    role: {
        type: String,
        enum: ['admin', 'artist', 'user'],
        default: 'user'
    },
    followedArtists: {
        type: [mongoose.Schema.Types.ObjectId],
        ref: 'Artist',
        default: []
    },
    likedSongs: {
        type: [mongoose.Schema.Types.ObjectId],
        ref: 'Song',
        default: []
    },
    recentlyPlayed: {
        type: [{
            song: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Song',
                required: true
            },
            playedAt: {
                type: Date,
                default: Date.now
            }
        }],
        default: []
    },
    profilePicture: {
        type: String,
        trim: true
    }
}, { timestamps: true });

userSchema.plugin(paginate);
userSchema.plugin(removeFilesOnDelete(['profilePicture']));

userSchema.pre('deleteOne', { document: true, query: false }, async function () {
    const artist = await this.model('Artist').findOne({ owner: this._id });
    if (artist) await artist.deleteOne();

    const playlists = await this.model('Playlist').find({ owner: this._id });
    for (const playlist of playlists) await playlist.deleteOne();

    await this.model('Song').updateMany(
        { _id: { $in: this.likedSongs } },
        { $inc: { likeCount: -1 } }
    );
});

userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ likedSongs: 1 });
userSchema.index({ 'recentlyPlayed.song': 1 });

module.exports = mongoose.model('User', userSchema);