const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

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


exports.register = async (req, res) => {
    const { username, email, password } = req.body;
    const renderError = (status, message) => res.status(status).render('register', { error: message, username, email });

    try {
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
            return renderError(409, 'Username or email already exists');
        }
        if (error.name === 'ValidationError') {
            return renderError(400, Object.values(error.errors)[0].message);
        }
        console.error(error);
        renderError(500, 'Something went wrong. Please try again');
    }
}

exports.login = async (req, res) => {
    const { email, password } = req.body;
    const renderError = (status, message) => res.status(status).render('login', { error: message, email });

    try {
        const user = await User.findOne({ email }).select('+password');
        if (!user) {
            return renderError(401, 'Invalid email or password');
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return renderError(401, 'Invalid email or password');
        }

        const token = signAuthToken(user);
        setAuthCookie(res, token);
        res.redirect('/home');
    } catch (error) {
        console.error(error);
        renderError(500, 'Something went wrong. Please try again');
    }
};

exports.logout = (req, res) => {
    res.clearCookie('amp_token');
    res.redirect('/');
};