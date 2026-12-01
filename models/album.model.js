const mongoose = require('mongoose');
const { paginate, removeFilesOnDelete } = require('./plugins');

const albumSchema = new mongoose.Schema({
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
    coverImage: {
        type: String,
        trim: true
    },
    releaseYear: {
        type: Number,
        min: 1900,
        max: 2100,
        default: () => new Date().getFullYear()
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

albumSchema.virtual('songs', {
    ref: 'Song',
    localField: '_id',
    foreignField: 'album'
});

albumSchema.plugin(paginate);
albumSchema.plugin(removeFilesOnDelete(['coverImage']));

albumSchema.pre('deleteOne', { document: true, query: false }, async function () {
    await this.model('Song').updateMany({ album: this._id }, { $set: { album: null } });
});

albumSchema.index({ artist: 1, releaseYear: -1 });
albumSchema.index({ title: 1 });
albumSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Album', albumSchema);