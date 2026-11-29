const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { httpError } = require('../middleware/error');
const { body, validationResult } = require('express-validator');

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

const validationResults = (req, res, next) => {
    const result = validationResult(req);
    if (!result.isEmpty()) {
        return next(httpError(
            400,
            result.array().map(item => item.msg).join('; ')
        ));
    }
    next();
}

router.get('/login', (req, res) => {
    res.render('login');
});
router.post('/login', validateLogin, validationResults, authController.login);

router.get('/register', (req, res) => {
    res.render('register');
});
router.post('/register', validateRegistration, validationResults, authController.register);

router.post('/logout', authController.logout);

module.exports = router;