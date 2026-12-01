const bcrypt = require('bcrypt');
const User = require('../models/user.model');
const Playlist = require('../models/playlist.model');
const { httpError } = require('../middleware/error');
const { firstError } = require('../middleware/validators');
const { toPublicPath, removeStored, discardUploads } = require('../middleware/upload');
const { canManageOwn } = require('../middleware/ownership');
const { isValidObjectId: isValidId } = require('mongoose');
const { safeReturn, withNotice } = require('../middleware/flash');

const getUserPlaylists = (userId) =>
    Playlist.find({ owner: userId }).sort({ updatedAt: -1 });

exports.listUsers = async (req, res, next) => {
    try {
        const { items, q, pagination } = await User.paginate(req.query, {
            search: ['username'],
            sort: { username: 1 }
        });

        res.render('browse', {
            title: 'Users',
            basePath: '/users',
            q,
            pagination,
            emptyText: 'No users found.',
            items: items.map(user => ({
                href: `/users/${user._id}`,
                image: user.profilePicture,
                title: user.username,
                subtitle: user.role
            }))
        });
    } catch (error) {
        next(error);
    }
};

exports.getUserProfile = async (req, res, next) => {
    try {
        const userId = req.params.id;

        if (!isValidId(userId)) {
            return next(httpError(404, 'User not found'));
        }

        const user = await User.findById(userId)
            .populate('followedArtists')
            .populate({
                path: 'likedSongs',
                populate: {
                    path: 'artist',
                    select: 'username'
                }
            })
            .populate({
                path: 'recentlyPlayed.song',
                populate: {
                    path: 'artist',
                    select: 'username'
                }
            });

        if (!user) {
            return next(httpError(404, 'User not found'));
        }

        const me = res.locals.currentUser;
        const isOwner = !!me && me._id.equals(user._id);
        const playlists = (await getUserPlaylists(userId))
            .filter(playlist => playlist.isPublic || isOwner);
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentlyPlayed = user.recentlyPlayed.filter(
            entry => entry.playedAt >= thirtyDaysAgo && entry.song
        );

        res.render('userProfile', {
            user,
            playlists,
            songs: user.likedSongs.filter(Boolean),
            artists: user.followedArtists.filter(Boolean),
            recentlyPlayed,
            canManage: canManageOwn(me, user._id)
        });
    } catch (error) {
        next(error);
    }
};

const canChangeRole = (actor, target) => actor.role === 'admin' && target.role !== 'admin';

const renderEdit = (res, req, { status = 200, values, error, passwordError, deleteError }) => {
    const target = req.targetUser;
    res.status(status).render('editProfile', {
        target,
        values: values || { username: target.username, role: target.role },
        error,
        passwordError,
        deleteError,
        isSelf: req.user._id.equals(target._id),
        canChangeRole: canChangeRole(req.user, target)
    });
};

exports.getEditUser = (req, res) => renderEdit(res, req, {});

exports.updateUser = async (req, res, next) => {
    const target = req.targetUser;
    const values = req.body || {};

    try {
        const error = req.uploadError || firstError(req);
        if (error) {
            discardUploads(req);
            return renderEdit(res, req, { status: 400, values, error });
        }

        const oldPicture = target.profilePicture;
        target.username = values.username;
        if (canChangeRole(req.user, target) && values.role) target.role = values.role;
        if (req.file) target.profilePicture = toPublicPath(req.file);

        await target.save();
        if (req.file) removeStored(oldPicture);

        res.redirect(withNotice(`/users/${target._id}`, 'profile-updated'));
    } catch (error) {
        discardUploads(req);
        if (error.code === 11000) {
            return renderEdit(res, req, { status: 409, values, error: 'That username is already taken' });
        }
        next(error);
    }
};

exports.changePassword = async (req, res, next) => {
    const target = req.targetUser;

    try {
        if (!req.user._id.equals(target._id)) {
            return next(httpError(403, 'You can only change your own password'));
        }

        const passwordError = firstError(req);
        if (passwordError) return renderEdit(res, req, { status: 400, passwordError });

        const { currentPassword, newPassword } = req.body;
        if (!(await bcrypt.compare(currentPassword, target.password))) {
            return renderEdit(res, req, { status: 400, passwordError: 'Current password is incorrect' });
        }

        target.password = await bcrypt.hash(newPassword, 10);
        await target.save();

        res.redirect(withNotice(`/users/${target._id}`, 'password-changed'));
    } catch (error) {
        next(error);
    }
};

exports.updateRole = async (req, res, next) => {
    try {
        const { role } = req.body || {};

        if (!isValidId(req.params.id)) {
            return next(httpError(404, 'User not found'));
        }
        if (!['user', 'artist'].includes(role)) {
            return next(httpError(400, 'Invalid role'));
        }

        const user = await User.findOneAndUpdate(
            { _id: req.params.id, role: { $in: ['user', 'artist'] } },
            { $set: { role } },
            { returnDocument: 'after', runValidators: true }
        );
        if (!user) {
            return next(httpError(409, 'This user\'s role cannot be changed'));
        }

        res.redirect(withNotice(`/users/${user._id}`, 'role-updated'));
    } catch (error) {
        next(error);
    }
};

exports.deleteUser = async (req, res, next) => {
    try {
        const target = req.targetUser;
        const isSelf = req.user._id.equals(target._id);

        if (target.role === 'admin') {
            return next(httpError(403, 'Admin accounts cannot be deleted'));
        }

        if (isSelf) {
            const password = req.body?.password;
            if (!password || !(await bcrypt.compare(password, target.password))) {
                return renderEdit(res, req, { status: 400, deleteError: 'Enter your password to delete your account' });
            }
        }

        await target.deleteOne();

        if (isSelf) {
            res.clearCookie('amp_token');
            return res.redirect('/register');
        }
        res.redirect(withNotice(safeReturn(req, '/admin/users'), 'user-deleted'));
    } catch (error) {
        next(error);
    }
};

exports.getUserPlaylists = getUserPlaylists;