const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const UPLOAD_ROOT = path.join(PUBLIC_DIR, 'uploads');

['artists', 'songs', 'albums', 'playlists', 'users', 'audio'].forEach(folder =>
    fs.mkdirSync(path.join(UPLOAD_ROOT, folder), { recursive: true })
);

const uploadDir = (folder) => path.join(UPLOAD_ROOT, folder);

exports.toPublicPath = (file) =>
    '/uploads/' + path.relative(UPLOAD_ROOT, file.path).split(path.sep).join('/');

exports.removeStored = (publicPath) => {
    if (typeof publicPath !== 'string' || !publicPath.startsWith('/uploads/')) return;

    const resolved = path.resolve(PUBLIC_DIR, '.' + publicPath);
    if (resolved.startsWith(UPLOAD_ROOT + path.sep)) fs.unlink(resolved, () => {});
};

exports.discardUploads = (req) => {
    const files = req.file ? [req.file] : Object.values(req.files || {}).flat();
    files.forEach(file => fs.unlink(file.path, () => {}));
};

const IMAGE_TYPES = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
};

const AUDIO_TYPES = {
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/wave': '.wav',
    'audio/ogg': '.ogg',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/aac': '.aac',
    'audio/flac': '.flac'
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

const typesFor = (file) => (file.fieldname === 'audioFile' ? AUDIO_TYPES : IMAGE_TYPES);

const createUploader = (imageFolder) => multer({
    storage: multer.diskStorage({
        destination: (req, file, callback) => {
            callback(null, uploadDir(file.fieldname === 'audioFile' ? 'audio' : imageFolder));
        },
        filename: (req, file, callback) => {
            callback(null, `${crypto.randomUUID()}${typesFor(file)[file.mimetype]}`);
        }
    }),
    fileFilter: (req, file, callback) => {
        if (typesFor(file)[file.mimetype]) return callback(null, true);

        const message = file.fieldname === 'audioFile'
            ? 'Audio must be an MP3, WAV, OGG, M4A, AAC, or FLAC file'
            : 'Pictures must be JPG, PNG, or WebP images';
        callback(new Error(message));
    },
    limits: { fileSize: MAX_AUDIO_BYTES, files: 2 }
});

const describeError = (error) => {
    if (error.code === 'LIMIT_FILE_SIZE') return 'That file is too large (pictures: 5 MB, audio: 25 MB)';
    if (error instanceof multer.MulterError) return 'The upload could not be processed';
    return error.message;
};

const handle = (middleware) => (req, res, next) => {
    middleware(req, res, (error) => {
        if (error) {
            req.uploadError = describeError(error);
            return next();
        }

        const files = req.file ? [req.file] : Object.values(req.files || {}).flat();
        const tooBig = files.find(file => file.fieldname !== 'audioFile' && file.size > MAX_IMAGE_BYTES);
        if (tooBig) {
            files.forEach(file => fs.unlink(file.path, () => {}));
            req.file = undefined;
            req.files = undefined;
            req.uploadError = 'Pictures must be 5 MB or smaller';
        }
        next();
    });
};

exports.singleImage = (folder, field = 'image') => handle(createUploader(folder).single(field));

exports.songFiles = handle(createUploader('songs').fields([
    { name: 'coverImage', maxCount: 1 },
    { name: 'audioFile', maxCount: 1 }
]));