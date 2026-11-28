const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const { httpError } = require('../middleware/error');

const setAuthCookie = (res, token) => {
    res.cookie('amp_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 1000,
    });
};

const signAuthToken = (user) => {
    return jwt.sign(
        { id: user._id, username: user.username, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );
};


exports.register = async (req, res, next) => {
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = new User({
            username,
            email,
            password: hashedPassword
        });
        await user.save();

        const token = signAuthToken(user);
        setAuthCookie(res, token);
        res.redirect('/home');
    } catch (error) {
        if (error.code === 11000) {
            return next(httpError(409, 'Username or email already exists'));
        }
        next(error);
    }
}

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email }).select('+password');
        if (!user) {
            return next(httpError(401, 'Invalid email or password'));
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return next(httpError(401, 'Invalid email or password'));
        }
        
        const token = signAuthToken(user);
        setAuthCookie(res, token);
        res.redirect('/home');
    } catch (error) {
        next(error);
    }
};

exports.logout = (req, res) => {
    res.clearCookie('amp_token');
    res.redirect('/');
};