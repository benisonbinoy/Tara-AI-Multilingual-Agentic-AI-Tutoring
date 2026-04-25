const express = require('express');
const router = express.Router();
const { 
    generateResponse, 
    chatWithGemini, 
    streamResponse,
    endChatSession,
    generateImageCards
} = require('../controller/geminiController');

// Route for generating responses to single prompts
router.post('/generate', generateResponse);

// Route for chat interactions
router.post('/chat', chatWithGemini);

// Route for streaming responses
router.post('/stream', streamResponse);

// Route for generating structured image cards (SVG on frontend)
router.post('/image-cards', generateImageCards);

// Route for ending chat sessions
router.delete('/chat/:sessionId', endChatSession);

// Health check route
router.get('/status', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
