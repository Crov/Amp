const rateLimit = require('express-rate-limit');

const tooMany = (message) => (req, res) => {
    res.status(429).render('error', { code: '429', message });
};

exports.general = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: tooMany('Too many requests. Please slow down')
});

exports.authAttempts = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: tooMany('Too many attempts. Try again in 15 minutes')
});