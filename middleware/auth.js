const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const { httpError } = require('./error');

const getToken = (req) => {
    return req.cookies?.amp_token || null;
};

const verifyToken = (token) => {
    return jwt.verify(token, process.env.JWT_SECRET);
};

exports.authenticateToken = (req, res, next) => {
    const token = getToken(req);

    if (!token) return res.redirect('/login');

    try {
        const verified = verifyToken(token);
        req.user = verified;
        next();
    } catch (err) {
        return res.redirect('/login');
    }
};

exports.populateUser = async (req, res, next) => {
    const clearUser = () => {
        res.clearCookie('amp_token');
        res.locals.currentUser = null;
        req.user = null;
    };

    const token = getToken(req);

    if (!token) {
        res.locals.currentUser = null;
        req.user = null;
        return next();
    }

    try {
        const verified = verifyToken(token);
        const user = await User.findById(verified.id).select('username profilePicture role');

        if (!user) {
            clearUser();
            return next();
        }

        req.user = user;
        res.locals.currentUser = user;
        next();
    } catch (err) {
        clearUser();
        next();
    }
};

exports.authorize = (roles) => {
    return async (req, res, next) => {
        try {
            const user = await User.findById(req.user.id);
            if (!user || !roles.includes(user.role)) {
                return next(httpError(403, 'Access denied'));
            }

            req.user = user;
            next();
        } catch (error) {
            next(error);
        }
    };
};