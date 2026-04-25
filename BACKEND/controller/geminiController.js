const { generateContent, startChat, getGeminiModel } = require('../config/gemini');
const { Tutor } = require('../model/Tutor');
const { getStoredContent } = require('./../controller/contentProcessor');

// Controller for handling single prompts with additional options
const generateResponse = async (req, res) => {
    try {
        const { prompt, options = {} } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        // Default options merged with user-provided options
        const defaultOptions = {
            temperature: 0.7,
            maxOutputTokens: 2048,
            topK: 40,
            topP: 0.95,
            ...options
        };

        const response = await generateContent(prompt, defaultOptions);
        res.json({ 
            response,
            metadata: {
                timestamp: new Date().toISOString(),
                options: defaultOptions
            }
        });
    } catch (error) {
        console.error('Error in generateResponse:', error);
        res.status(500).json({ 
            error: 'Failed to generate response',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Store chat sessions in memory (consider using Redis for production)
const chatSessions = new Map();

// Controller for handling chat sessions with history
const chatWithGemini = async (req, res) => {
    try {
        const { message, sessionId = Date.now().toString(), options = {} } = req.body;
        
        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        // Get or create chat session
        let chat;
        if (chatSessions.has(sessionId)) {
            chat = chatSessions.get(sessionId);
        } else {
            chat = await startChat();
            chatSessions.set(sessionId, chat);
        }
        
        // Send message and get response
        const result = await chat.sendMessage(message, options);
        const response = await result.response;
        
        res.json({ 
            response: response.text(),
            sessionId,
            metadata: {
                timestamp: new Date().toISOString(),
                options
            }
        });
    } catch (error) {
        console.error('Error in chatWithGemini:', error);
        res.status(500).json({ 
            error: 'Failed to process chat message',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Controller for handling streaming responses
const streamResponse = async (req, res) => {
    try {
        const { prompt } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        const model = await getGeminiModel();
        
        // Set up Server-Sent Events
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        // Generate content with streaming
        const result = await model.generateContentStream(prompt);
        
        for await (const chunk of result.stream) {
            const chunkText = chunk.text();
            res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
        }

        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
    } catch (error) {
        console.error('Error in streamResponse:', error);
        res.write(`data: ${JSON.stringify({ error: 'Stream failed' })}\n\n`);
        res.end();
    }
};

// Controller to end a chat session
const endChatSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        if (!sessionId) {
            return res.status(400).json({ error: 'Session ID is required' });
        }

        if (chatSessions.has(sessionId)) {
            chatSessions.delete(sessionId);
            res.json({ message: 'Chat session ended successfully' });
        } else {
            res.status(404).json({ error: 'Chat session not found' });
        }
    } catch (error) {
        console.error('Error in endChatSession:', error);
        res.status(500).json({ 
            error: 'Failed to end chat session',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    generateResponse,
    chatWithGemini,
    streamResponse,
    endChatSession,
    generateImageCards: async (req, res) => {
        try {
            const { query, tutorId } = req.body;
            if (!query || !query.trim()) {
                return res.status(400).json({ success: false, error: 'query is required' });
            }

            // Optional RAG context using tutor collections
            let ragContext = '';
            if (tutorId) {
                try {
                    const tutor = await Tutor.findOne({ $or: [{ tutorId }, { _id: tutorId }] });
                    if (tutor && tutor.collectionIds && tutor.collectionIds.length > 0) {
                        ragContext = await getStoredContent(tutor.collectionIds[0], query);
                    }
                } catch (e) {
                    // Non-fatal if RAG context fails
                }
            }

            const model = await getGeminiModel();
            const system = `You are an expert educational content creator. Generate 4 educational summary cards with visual descriptions for learning materials.

REQUIREMENTS:
- Create educational content cards that could include diagrams, charts, or visual representations
- For technical topics (AI, ML, algorithms, etc.), suggest appropriate visual elements like flowcharts, graphs, or diagrams
- Each card should be educational and visually descriptive
- Include specific visual suggestions in the summary when applicable
- Focus on making complex concepts understandable through visual aids

OUTPUT FORMAT: Return VALID JSON only.
Schema: {
  "cards": [
    {
      "title": string (short, descriptive),
      "summary": string (2-4 lines with visual descriptions when relevant),
      "keywords": string[] (searchable terms),
      "color": string (hex color for visual appeal),
      "visualType": string (optional: "diagram", "chart", "graph", "flowchart", "illustration", "concept-map")
    }
  ]
}

EXAMPLES:
- For "machine learning": Include cards about algorithms with flowchart suggestions
- For "neural networks": Include network architecture diagrams
- For "data structures": Include tree/graph visualizations
- For "algorithms": Include step-by-step flowcharts
- For scientific topics: Include relevant charts, graphs, or diagrams`;

            const prompt = `${system}\n\nTopic: ${query}\n\nRelevant educational context:\n${ragContext || 'Generate comprehensive educational content for this topic'}`;
            const result = await model.generateContent(prompt);
            const text = result.response.text();

            // Extract JSON safely
            let parsed;
            try {
                const jsonMatch = text.match(/\{[\s\S]*\}/);
                parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text);
            } catch (e) {
                // Fallback minimal cards if parsing fails
                parsed = {
                    cards: [
                        { title: query, summary: 'Key concepts overview with visual learning aids', keywords: [query], color: '#4F46E5', visualType: 'concept-map' },
                        { title: 'Core Principles', summary: 'Foundational concepts explained through diagrams and examples', keywords: ['principles', 'basics'], color: '#0EA5E9', visualType: 'diagram' },
                        { title: 'Practical Examples', summary: 'Real-world applications illustrated with step-by-step visuals', keywords: ['examples', 'applications'], color: '#10B981', visualType: 'flowchart' },
                        { title: 'Key Relationships', summary: 'How different components connect and interact with each other', keywords: ['relationships', 'connections'], color: '#8B5CF6', visualType: 'graph' }
                    ]
                };
            }

            const cards = Array.isArray(parsed.cards) ? parsed.cards.slice(0,4) : [];
            return res.json({ success: true, cards });
        } catch (error) {
            console.error('generateImageCards error:', error);
            return res.status(500).json({ success: false, error: 'Failed to generate cards' });
        }
    }
};
