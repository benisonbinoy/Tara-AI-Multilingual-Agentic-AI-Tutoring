const User = require('../model/User');

// @desc    Get all users
// @route   GET /api/users
// @access  Public
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, interest, search } = req.query;
    
    // Build query object
    let query = {};
    
    // Filter by interest if provided
    if (interest) {
      query.interests = { $in: [interest] };
    }
    
    // Search by name or email if provided
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Calculate pagination
    const skip = (page - 1) * limit;
    
    // Get users with pagination
    const users = await User.find(query)
      .select('-dataUsage') // Exclude sensitive data usage field from public view
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip(skip);
    
    // Get total count for pagination
    const total = await User.countDocuments(query);
    
    res.status(200).json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        users,
        pagination: {
          current: page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Error in getAllUsers:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving users',
      error: error.message
    });
  }
};

// @desc    Get single user by ID
// @route   GET /api/users/:id
// @access  Public
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate MongoDB ObjectId
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format'
      });
    }
    
    const user = await User.findById(id).select('-dataUsage');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'User retrieved successfully',
      data: user
    });
  } catch (error) {
    console.error('Error in getUserById:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving user',
      error: error.message
    });
  }
};

// @desc    Create new user
// @route   POST /api/users
// @access  Public
const createUser = async (req, res) => {
  try {
    const { name, email, interests, education, dataUsage, clerkId } = req.body;
    
    // Validate required fields
    if (!name || !email || dataUsage === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and data usage consent are required'
      });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }
    
    // Create new user
    const userData = {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      dataUsage
    };

    if (clerkId) {
      userData.clerkId = clerkId;
    }
    
    // Add optional fields if provided
    if (interests && Array.isArray(interests)) {
      userData.interests = interests.filter(interest => interest.trim() !== '');
    }
    
    if (education) {
      userData.education = education.trim();
    }
    
    const newUser = new User(userData);
    const savedUser = await newUser.save();
    
    // Return user without sensitive data
    const userResponse = savedUser.getBasicInfo();
    
    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: userResponse
    });
  } catch (error) {
    console.error('Error in createUser:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationErrors
      });
    }
    
    // Handle duplicate key error (email uniqueness)
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error creating user',
      error: error.message
    });
  }
};

// @desc    Get users by interest
// @route   GET /api/users/interest/:interest
// @access  Public
const getUsersByInterest = async (req, res) => {
  try {
    const { interest } = req.params;
    
    if (!interest) {
      return res.status(400).json({
        success: false,
        message: 'Interest parameter is required'
      });
    }
    
    const users = await User.findByInterest(interest)
      .select('-dataUsage')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      message: `Users with interest in "${interest}" retrieved successfully`,
      data: users
    });
  } catch (error) {
    console.error('Error in getUsersByInterest:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving users by interest',
      error: error.message
    });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  getUsersByInterest
};