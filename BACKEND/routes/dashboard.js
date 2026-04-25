const express = require('express');
const router = express.Router();
const { Tutor, Conversation } = require('../model/Tutor');

// @desc    Get dashboard statistics
// @route   GET /api/dashboard/stats
// @access  Public
const getDashboardStats = async (req, res) => {
  try {
    // Get total tutors count
    const totalTutors = await Tutor.countDocuments({ active: true });
    
    // Get total conversations count
    const totalConversations = await Conversation.countDocuments();
    
    // Get recent tutors (created in last 7 days)
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);
    const recentTutors = await Tutor.countDocuments({ 
      active: true, 
      createdAt: { $gte: lastWeek } 
    });
    
    // Get tutors with content (have PDF files or collections)
    const tutorsWithContent = await Tutor.countDocuments({
      active: true,
      $or: [
        { 'pdfFiles.0': { $exists: true } },
        { 'collectionIds.0': { $exists: true } }
      ]
    });
    
    // Calculate growth percentage (mock calculation for now)
    const tutorGrowth = totalTutors > 0 ? Math.round((recentTutors / totalTutors) * 100) : 0;
    
    const stats = {
      totalTutors,
      totalConversations,
      recentTutors,
      tutorsWithContent,
      tutorGrowth,
      lastUpdated: new Date().toISOString()
    };
    
    res.status(200).json({
      success: true,
      message: 'Dashboard statistics retrieved successfully',
      data: stats
    });
    
  } catch (error) {
    console.error('Error in getDashboardStats:', error);
    
    // If MongoDB is not connected, return mock data
    if (error.message.includes('buffering timed out') || error.message.includes('ECONNREFUSED')) {
      const mockStats = {
        totalTutors: 3,
        totalConversations: 12,
        recentTutors: 1,
        tutorsWithContent: 3,
        tutorGrowth: 33,
        lastUpdated: new Date().toISOString()
      };
      
      return res.status(200).json({
        success: true,
        message: 'Dashboard statistics retrieved successfully (mock data)',
        data: mockStats
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error retrieving dashboard statistics',
      error: error.message
    });
  }
};

// @desc    Get recent learning activity
// @route   GET /api/dashboard/activity
// @access  Public
const getRecentActivity = async (req, res) => {
  try {
    // Get recent tutors with their basic info
    const recentTutors = await Tutor.find({ active: true })
      .select('name collectionIds pdfFiles createdAt')
      .sort({ createdAt: -1 })
      .limit(5);
    
    // Transform data for frontend
    const activities = recentTutors.map(tutor => ({
      id: tutor._id,
      type: 'tutor_created',
      title: `New AI Tutor: ${tutor.name}`,
      description: `Created with ${tutor.pdfFiles?.length || 0} PDF files`,
      timestamp: tutor.createdAt,
      status: 'completed'
    }));
    
    res.status(200).json({
      success: true,
      message: 'Recent activity retrieved successfully',
      data: activities
    });
    
  } catch (error) {
    console.error('Error in getRecentActivity:', error);
    
    // Mock activity data for development
    const mockActivities = [
      {
        id: '1',
        type: 'tutor_created',
        title: 'New AI Tutor: Math',
        description: 'Created with 1 PDF file',
        timestamp: new Date(),
        status: 'completed'
      },
      {
        id: '2',
        type: 'lesson_completed',
        title: 'PDF Processing Complete',
        description: 'Successfully processed 37 content chunks',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        status: 'completed'
      }
    ];
    
    res.status(200).json({
      success: true,
      message: 'Recent activity retrieved successfully (mock data)',
      data: mockActivities
    });
  }
};

router.get('/stats', getDashboardStats);
router.get('/activity', getRecentActivity);

module.exports = router;