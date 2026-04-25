const mongoose = require('mongoose');

// Define the User schema
const userSchema = new mongoose.Schema({
  clerkId: {
    type: String,
    unique: true,
    sparse: true // Allow null values but ensure uniqueness when present
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
    // Removed index: true to avoid duplicate with compound index below
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true, // This automatically creates an index
    lowercase: true,
    trim: true,
    validate: {
      validator: function(v) {
        return /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(v);
      },
      message: 'Please enter a valid email address'
    }
  },
  interests: {
    type: [String],
    default: [],
    validate: {
      validator: function(interests) {
        return interests.length <= 20; // Limit to 20 interests
      },
      message: 'Cannot have more than 20 interests'
    }
  },
  education: {
    type: String,
    trim: true
  },
  dataUsage: {
    type: Boolean,
    required: [true, 'Data usage consent is mandatory'],
    default: false
  }
}, {
  timestamps: true, // Automatically add createdAt and updatedAt fields
  versionKey: false // Disable the __v field
});

// Add indexes for better query performance
// Don't add email index since unique: true already creates one
userSchema.index({ interests: 1 });
userSchema.index({ name: 1 }); // Separate name index instead of compound

// Pre-save middleware to ensure email uniqueness
userSchema.pre('save', function(next) {
  if (this.isModified('email')) {
    this.email = this.email.toLowerCase();
  }
  next();
});

// Instance method to get user's basic info
userSchema.methods.getBasicInfo = function() {
  return {
    id: this._id,
    clerkId: this.clerkId,
    name: this.name,
    email: this.email,
    interests: this.interests,
    education: this.education
  };
};

// Static method to find users by interest
userSchema.statics.findByInterest = function(interest) {
  return this.find({ interests: { $in: [interest] } });
};

// Static method to find user by Clerk ID
userSchema.statics.findByClerkId = function(clerkId) {
  return this.findOne({ clerkId });
};

// Create and export the User model
const User = mongoose.model('User', userSchema);

module.exports = User;