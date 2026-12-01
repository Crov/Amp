const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth');
const owns = require('../middleware/ownership');
const upload = require('../middleware/upload');
const validate = require('../middleware/validators');

const profilePicture = upload.singleImage('users', 'profilePicture');

router.get('/', auth.authenticateToken, userController.listUsers);

router.get('/:id', userController.getUserProfile);
router.get('/:id/edit', auth.authenticateToken, owns.user(), userController.getEditUser);
router.post('/:id/edit', auth.authenticateToken, owns.user(), profilePicture, validate.profile, userController.updateUser);
router.post('/:id/password', auth.authenticateToken, owns.user(), validate.password, userController.changePassword);
router.post('/:id/role', auth.authenticateToken, auth.authorize(['admin']), userController.updateRole);
router.post('/:id/delete', auth.authenticateToken, owns.user(), userController.deleteUser);

module.exports = router;