const express = require('express');
const router = express.Router();
const { createOrUpdateUser, deleteUser } = require('../controller/webhookController');

// @route   POST /api/webhook/clerk
// @desc    Handle Clerk webhook events
// @access  Public (but verified via webhook secret)
router.post('/clerk', (req, res) => {
    const { type, data } = req.body;

    try {
        switch (type) {
            case 'user.created':
                return createOrUpdateUser(req, res, data);
            case 'user.updated':
                return createOrUpdateUser(req, res, data);
            case 'user.deleted':
                return deleteUser(req, res, data);
            default:
                console.log(`Unhandled webhook event type: ${type}`);
                return res.status(200).json({ message: 'Webhook received but not handled' });
        }
    } catch (error) {
        console.error('Webhook error:', error);
        return res.status(500).json({ error: 'Webhook processing failed' });
    }
});

module.exports = router;