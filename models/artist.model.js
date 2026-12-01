const mongoose = require('mongoose');
const { paginate, removeFilesOnDelete } = require('./plugins');

const artistSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        trim: true,
        minLength: 3,
        maxLength: 26
    },
    bio: {
        type: String,
        trim: true,
        maxLength: 1000
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    profilePicture: {
        type: String,
        trim: true
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

artistSchema.virtual('songs', {
    ref: 'Song',
    localField: '_id',
    foreignField: 'artist'
});

artistSchema.virtual('albums', {
    ref: 'Album',
    localField: '_id',
    foreignField: 'artist'
});

artistSchema.plugin(paginate);
artistSchema.plugin(removeFilesOnDelete(['profilePicture']));

artistSchema.pre('deleteOne', { document: true, query: false }, async function () {
    const songs = await this.model('Song').find({ artist: this._id });
    for (const song of songs) await song.deleteOne();

    const albums = await this.model('Album').find({ artist: this._id });
    for (const album of albums) await album.deleteOne();

    await this.model('User').updateMany(
        { followedArtists: this._id },
        { $pull: { followedArtists: this._id } }
    );
});

artistSchema.index({ owner: 1 }, { unique: true });
artistSchema.index({ username: 1 });
artistSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Artist', artistSchema);