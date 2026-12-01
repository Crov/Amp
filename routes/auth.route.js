const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { body, validationResult } = require('express-validator');
const { authAttempts } = require('../middleware/rateLimit');

const validateRegistration = [
    body('username')
        .trim()
        .isLength({ min: 3, max: 16 })
        .withMessage('Username must be between 3 and 16 characters'),

    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),

    body('password')
        .isLength({ min: 12 })
        .withMessage('Password must be at least 12 characters long')
];

const validateLogin = [
    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),

    body('password')
        .notEmpty()
        .withMessage('Password is required')
];

const validationResults = (view) => (req, res, next) => {
    const result = validationResult(req);
    if (!result.isEmpty()) {
        return res.status(400).render(view, {
            error: result.array().map(item => item.msg).join('; '),
            username: req.body.username,
            email: req.body.email
        });
    }
    next();
};

router.get('/login', (req, res) => {
    res.render('login');
});
router.post('/login', authAttempts, validateLogin, validationResults('login'), authController.login);

router.get('/register', (req, res) => {
    res.render('register');
});
router.post('/register', authAttempts, validateRegistration, validationResults('register'), authController.register);

router.post('/logout', authController.logout);

module.exports = router;