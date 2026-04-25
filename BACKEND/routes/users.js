const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  getUserById,
  createUser,
  getUsersByInterest
} = require('../controller/userController');

// @route   GET /api/users
// @desc    Get all users with pagination and filtering
// @access  Public
router.get('/', getAllUsers);

// @route   GET /api/users/interest/:interest
// @desc    Get users by specific interest
// @access  Public
router.get('/interest/:interest', getUsersByInterest);

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Public
router.get('/:id', getUserById);

// @route   POST /api/users
// @desc    Create new user
// @access  Public
router.post('/', createUser);

module.exports = router;
