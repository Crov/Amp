const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const { httpError } = require('./error');

const getToken = (req) => req.cookies?.amp_token || null;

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
        const verified = jwt.verify(token, process.env.JWT_SECRET);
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

exports.authenticateToken = (req, res, next) => {
    if (!req.user) return res.redirect('/login');
    next();
};

exports.authorize = (roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return next(httpError(403, 'Access denied'));
    }
    next();
};