const { body, validationResult } = require('express-validator');

exports.firstError = (req) => {
    const result = validationResult(req);
    return result.isEmpty() ? null : result.array()[0].msg;
};

const optionalText = (field, max, label) =>
    body(field)
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max })
        .withMessage(`${label} must be ${max} characters or fewer`);

exports.artist = [
    body('username').trim().isLength({ min: 3, max: 26 })
        .withMessage('Artist name must be between 3 and 26 characters'),
    optionalText('bio', 1000, 'Bio')
];

exports.song = [
    body('title').trim().isLength({ min: 1, max: 100 })
        .withMessage('Title must be between 1 and 100 characters'),
    body('duration').isInt({ min: 1, max: 86400 })
        .withMessage('Duration must be a whole number of seconds between 1 and 86400')
        .toInt(),
    body('album').optional({ values: 'falsy' }).isMongoId()
        .withMessage('Choose a valid album')
];

exports.album = [
    body('title').trim().isLength({ min: 1, max: 100 })
        .withMessage('Title must be between 1 and 100 characters'),
    body('releaseYear').optional({ values: 'falsy' })
        .isInt({ min: 1900, max: new Date().getFullYear() + 1 })
        .withMessage('Release year must be between 1900 and next year')
        .toInt()
];

exports.playlist = [
    body('name').trim().isLength({ min: 1, max: 50 })
        .withMessage('Playlist name must be between 1 and 50 characters'),
    optionalText('description', 200, 'Description'),
    body('visibility').optional().isIn(['public', 'private'])
        .withMessage('Choose public or private')
];

exports.profile = [
    body('username').trim().isLength({ min: 3, max: 16 })
        .withMessage('Username must be between 3 and 16 characters'),
    body('role').optional().isIn(['user', 'artist'])
        .withMessage('Invalid role')
];

exports.password = [
    body('currentPassword').notEmpty()
        .withMessage('Enter your current password'),
    body('newPassword').isLength({ min: 12 })
        .withMessage('New password must be at least 12 characters long'),
    body('confirmPassword').custom((value, { req }) => value === req.body.newPassword)
        .withMessage('The new passwords do not match')
];