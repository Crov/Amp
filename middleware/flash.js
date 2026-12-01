// One-line confirmation messages shown after a redirect: /page?notice=<key>
const NOTICES = {
    'artist-created': 'Artist created.',
    'artist-updated': 'Artist updated.',
    'artist-deleted': 'Artist deleted.',
    'song-created': 'Song added.',
    'song-updated': 'Song updated.',
    'song-deleted': 'Song deleted.',
    'album-created': 'Album created.',
    'album-updated': 'Album updated.',
    'album-deleted': 'Album deleted. Its songs are now singles.',
    'tracklist-saved': 'Tracklist saved.',
    'playlist-created': 'Playlist created.',
    'playlist-updated': 'Playlist updated.',
    'playlist-deleted': 'Playlist deleted.',
    'playlist-added': 'Added to your playlist.',
    'playlist-exists': 'That song is already in the playlist.',
    'playlist-song-added': 'Song added to the playlist.',
    'playlist-song-removed': 'Song removed from the playlist.',
    'profile-updated': 'Profile updated.',
    'password-changed': 'Password changed.',
    'role-updated': 'Role updated.',
    'user-deleted': 'User deleted.'
};

// Middleware: exposes the message for ?notice=<key> to the views as `flash`
exports.show = (req, res, next) => {
    res.locals.flash = Object.hasOwn(NOTICES, req.query.notice) ? NOTICES[req.query.notice] : null;
    next();
};

// Adds ?notice=<key> (or &notice=) to a path
exports.withNotice = (path, key) => `${path}${path.includes('?') ? '&' : '?'}notice=${key}`;

// Where to go after a delete. Admin pages can send a returnTo value, but only a
// few internal paths are accepted, so it can't be used as an open redirect.
const ALLOWED = /^\/(admin|artists\/portal|artists\/[0-9a-f]{24}\/portal)(\/[A-Za-z]*)?$/;

exports.safeReturn = (req, fallback) => {
    const value = req.body?.returnTo;
    return typeof value === 'string' && ALLOWED.test(value) ? value : fallback;
};
