const { Tutor, Conversation } = require('../model/Tutor');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { transcribeWithGoogle, synthesizeWithGoogle } = require('../services/speech');
const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');

// Initialize clients
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Note: For this implementation, we'll use browser-based speech recognition
// The actual speech-to-text and text-to-speech will be handled on the frontend
// These functions are placeholders for future server-side processing if needed

async function transcribeAudio(audioBuffer, mimeType, languageCode) {
    try {
        console.log('Transcribing audio with Google STT...', { mimeType, languageCode });
        const transcript = await transcribeWithGoogle(audioBuffer, { mimeType, languageCode });
        return transcript || '';
    } catch (err) {
        console.error('STT failed:', err.message);
        return '';
    }
}

async function synthesizeSpeech(text, languageCode) {
    try {
        console.log('Synthesizing TTS with Google...', { languageCode });
        const audioBuf = await synthesizeWithGoogle(text, { languageCode });
        return audioBuf;
    } catch (err) {
        console.error('TTS failed:', err.message);
        return null;
    }
}

// Helper function to get context from our vector store
async function getChromaContext(collectionId, query) {
    try {
        if (!collectionId) {
            console.log('No collectionId provided for context retrieval. Skipping RAG context.');
            return '';
        }
        const { getStoredContent } = require('./contentProcessor');
        const context = await getStoredContent(collectionId, query);
        const ctxLen = (context || '').length;
        console.log(`Retrieved context for query "${query}": ${ctxLen} characters`);
        return context || '';
    } catch (error) {
        console.error('Error querying vector store:', error);
        return '';
    }
}

// Initialize conversation with tutor
const initializeTutorSession = async (req, res) => {
    try {
        const { userId, tutorId } = req.body;

        if (!userId || !tutorId) {
            return res.status(400).json({ error: 'userId and tutorId are required' });
        }

        const tutor = await Tutor.findOne({ tutorId });
        if (!tutor) {
            return res.status(404).json({ error: 'Tutor not found' });
        }

        const conversation = new Conversation({
            userId,
            tutorId,
            messages: []
        });
        await conversation.save();

        res.json({
            conversationId: conversation._id,
            tutor: {
                name: tutor.name,
                specialization: tutor.specialization
            }
        });
    } catch (error) {
        console.error('Error initializing tutor session:', error);
        res.status(500).json({ error: 'Failed to initialize session' });
    }
};

// Process speech input and get speech response
const processSpeechInput = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const audioBuffer = req.file ? req.file.buffer : null;
        const audioMime = req.file ? req.file.mimetype : undefined;
        const languageCode = (req.query.lang || 'en-IN');

        // Get conversation and tutor details
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) {
            return res.status(404).json({ error: 'Conversation not found' });
        }

        const tutor = await Tutor.findOne({ tutorId: conversation.tutorId });
        if (!tutor) {
            return res.status(404).json({ error: 'Tutor not found' });
        }

        // Transcribe audio to text (or accept provided text fallback)
        let transcription = '';
        if (audioBuffer) {
            transcription = await transcribeAudio(audioBuffer, audioMime, languageCode);
        } else if (req.body && typeof req.body.text === 'string') {
            transcription = req.body.text;
        } else {
            return res.status(400).json({ error: 'No audio provided and no text fallback supplied' });
        }

        // Determine collection to use for RAG with user-specific naming
        let collectionId = null;

        if (tutor.collectionIds && tutor.collectionIds.length > 0) {
            // Use the first available collection ID - they should already be user-specific
            collectionId = tutor.collectionIds[0];
        } else if (tutor.chromaCollectionId) {
            // Handle legacy chromaCollectionId - make it user-specific if needed
            collectionId = tutor.chromaCollectionId;
        } else {
            // Create a user-specific collection name for this session if no collection exists
            collectionId = `tutor_${conversation.tutorId}_user_${conversation.userId}_${Date.now()}`;
            console.log(`No collection found for tutor ${conversation.tutorId}, using default: ${collectionId}`);
        }

        // Get context from vector store (ChromaDB or local fallback)
        const context = await getChromaContext(collectionId, transcription);

        // Prepare prompt for Gemini
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const chat = model.startChat({
            history: conversation.messages.map(msg => ({
                role: msg.role,
                parts: msg.content
            })),
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1024,
            },
        });

        const prompt = `
        Context from knowledge base:
        ${context}

        Student's question:
        ${transcription}

        ${tutor.systemPrompt}
        `;

        // Get response from Gemini
        const result = await chat.sendMessage(prompt);
        const response = result.response;
        const responseText = response.text();

        // Convert response to speech (handled on frontend; skip file write if not available)
        const audioContent = await synthesizeSpeech(responseText, languageCode);
        let audioUrl = null;
        if (audioContent) {
            const audioFileName = `response-${Date.now()}.mp3`;
            const audioPath = path.join(__dirname, '..', 'uploads', 'audio', audioFileName);
            await fs.mkdir(path.join(__dirname, '..', 'uploads', 'audio'), { recursive: true });
            await fs.writeFile(audioPath, audioContent);
            audioUrl = `/uploads/audio/${audioFileName}`;
        }

        // Update conversation history
        conversation.messages.push(
            {
                role: 'user',
                content: transcription,
                timestamp: new Date()
            },
            {
                role: 'assistant',
                content: responseText,
                audioUrl: audioUrl,
                timestamp: new Date()
            }
        );
        await conversation.save();

        res.json({
            transcription,
            response: responseText,
            audioUrl: audioUrl,
            context: context.substring(0, 200) + '...' // Send truncated context for debugging
        });
    } catch (error) {
        console.error('Error processing speech input:', error);
        res.status(500).json({ error: 'Failed to process speech input' });
    }
};

// Get conversation history
const getConversationHistory = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const conversation = await Conversation.findById(conversationId);
        
        if (!conversation) {
            return res.status(404).json({ error: 'Conversation not found' });
        }

        res.json(conversation);
    } catch (error) {
        console.error('Error getting conversation history:', error);
        res.status(500).json({ error: 'Failed to get conversation history' });
    }
};

// CRUD operations for tutors
// @desc    Get all tutors
// @route   GET /api/tutor
// @access  Public
const getAllTutors = async (req, res) => {
    const { page = 1, limit = 10, specialization, search } = req.query;
    
    try {
        
        let query = { active: true };
        
        if (specialization) {
            query.specialization = { $regex: specialization, $options: 'i' };
        }
        
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { specialization: { $regex: search, $options: 'i' } }
            ];
        }
        
        const skip = (page - 1) * limit;
        const tutors = await Tutor.find(query)
            .select('-systemPrompt -chromaCollectionId')
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip(skip);
        
        const total = await Tutor.countDocuments(query);
        
        res.status(200).json({
            success: true,
            message: 'Tutors retrieved successfully',
            data: {
                tutors,
                pagination: {
                    current: page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        console.error('Error in getAllTutors:', error);
        // Return mock data fallback for any fetch failure so the frontend does not break
        console.log('MongoDB unavailable or query failed, returning mock data...');

        const mockTutors = [
            {
                _id: '507f1f77bcf86cd799439011',
                tutorId: 'tutor_1701234567_abc123',
                name: 'Math Professor',
                specialization: 'Calculus & Algebra',
                context: 'Expert in high school and college mathematics, specializing in calculus, linear algebra, and problem-solving techniques.',
                collectionIds: ['math_collection_1701234567'],
                pdfFiles: [
                    { originalName: 'calculus_fundamentals.pdf', size: 2548576, processedAt: new Date('2024-01-15').toISOString() },
                    { originalName: 'linear_algebra_guide.pdf', size: 1874432, processedAt: new Date('2024-01-15').toISOString() }
                ],
                active: true,
                createdAt: new Date('2024-01-15').toISOString(),
                updatedAt: new Date('2024-01-15').toISOString()
            },
            {
                _id: '507f1f77bcf86cd799439012',
                tutorId: 'tutor_1701234568_def456',
                name: 'History Expert',
                specialization: 'World War II',
                context: 'Comprehensive knowledge of World War II events, causes, key figures, and historical impact on modern society.',
                collectionIds: ['history_collection_1701234568'],
                pdfFiles: [
                    { originalName: 'wwii_timeline.pdf', size: 3242880, processedAt: new Date('2024-01-16').toISOString() }
                ],
                active: true,
                createdAt: new Date('2024-01-16').toISOString(),
                updatedAt: new Date('2024-01-16').toISOString()
            },
            {
                _id: '507f1f77bcf86cd799439013',
                tutorId: 'tutor_1701234569_ghi789',
                name: 'Python Programming Mentor',
                specialization: 'Python & Data Science',
                context: 'Advanced Python programming, data analysis with pandas, machine learning fundamentals, and web development with Flask/Django.',
                collectionIds: ['python_collection_1701234569'],
                pdfFiles: [
                    { originalName: 'python_basics.pdf', size: 1536000, processedAt: new Date('2024-01-17').toISOString() },
                    { originalName: 'data_science_guide.pdf', size: 4194304, processedAt: new Date('2024-01-17').toISOString() }
                ],
                active: true,
                createdAt: new Date('2024-01-17').toISOString(),
                updatedAt: new Date('2024-01-17').toISOString()
            },
            {
                _id: '507f1f77bcf86cd799439014',
                tutorId: 'tutor_1701234570_jkl012',
                name: 'Spanish Language Coach',
                specialization: 'Spanish Conversation',
                context: 'Native Spanish speaker specialized in conversational Spanish, grammar, and cultural context for beginners to advanced learners.',
                collectionIds: [],
                pdfFiles: [],
                active: true,
                createdAt: new Date('2024-01-18').toISOString(),
                updatedAt: new Date('2024-01-18').toISOString()
            }
        ];

        let filteredTutors = mockTutors;

        // Apply search filter
        if (search) {
            filteredTutors = filteredTutors.filter(tutor =>
                tutor.name.toLowerCase().includes(search.toLowerCase()) ||
                tutor.specialization.toLowerCase().includes(search.toLowerCase())
            );
        }

        // Apply specialization filter
        if (specialization) {
            filteredTutors = filteredTutors.filter(tutor =>
                tutor.specialization.toLowerCase().includes(specialization.toLowerCase())
            );
        }

        const total = filteredTutors.length;
        const startIndex = (page - 1) * limit;
        const paginatedTutors = filteredTutors.slice(startIndex, startIndex + parseInt(limit));

        return res.status(200).json({
            success: true,
            message: 'Tutors retrieved successfully (mock data fallback)',
            data: {
                tutors: paginatedTutors,
                pagination: {
                    current: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });
    }
};

// @desc    Get single tutor by ID
// @route   GET /api/tutor/:id
// @access  Public
const getTutorById = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Try to find by both _id and tutorId
        let tutor;
        
        // Check if it looks like a MongoDB ObjectId (24 hex characters)
        if (id.match(/^[0-9a-fA-F]{24}$/)) {
            tutor = await Tutor.findById(id).select('-systemPrompt -chromaCollectionId');
        } else {
            // Search by tutorId field
            tutor = await Tutor.findOne({ tutorId: id }).select('-systemPrompt -chromaCollectionId');
        }
        
        if (!tutor) {
            return res.status(404).json({
                success: false,
                message: 'Tutor not found'
            });
        }
        
        res.status(200).json({
            success: true,
            message: 'Tutor retrieved successfully',
            data: tutor
        });
    } catch (error) {
        console.error('Error in getTutorById:', error);
        
        // If MongoDB is not connected, return mock data for development
        if (error.message.includes('buffering timed out') || error.message.includes('ECONNREFUSED')) {
            console.log('MongoDB not available, returning mock tutor for development...');
            
            const mockTutor = {
                _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : '507f1f77bcf86cd799439011',
                tutorId: id.match(/^[0-9a-fA-F]{24}$/) ? 'tutor_1701234567_abc123' : id,
                name: 'Mock AI Tutor',
                specialization: 'General Education',
                context: 'A mock AI tutor created for development purposes.',
                collectionIds: ['mock_collection_' + Date.now()],
                pdfFiles: [
                    { originalName: 'sample_document.pdf', size: 1024000, processedAt: new Date().toISOString() }
                ],
                active: true,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            
            return res.status(200).json({
                success: true,
                message: 'Tutor retrieved successfully (mock data - MongoDB not connected)',
                data: mockTutor
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Error retrieving tutor',
            error: error.message
        });
    }
};

// @desc    Create new tutor
// @route   POST /api/tutor
// @access  Private
const createTutor = async (req, res) => {
    const { name, specialization, context, systemPrompt, chromaCollectionId } = req.body;
    
    try {
        
        if (!name || !specialization || !context) {
            return res.status(400).json({
                success: false,
                message: 'Name, specialization, and context are required'
            });
        }
        
        // Generate unique tutor ID
        const tutorId = `tutor_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        const tutorData = {
            tutorId,
            name: name.trim(),
            specialization: specialization.trim(),
            context: context.trim(),
            systemPrompt: systemPrompt || "You are an expert tutor who helps students understand complex topics. Respond in a clear, concise, and engaging manner.",
            chromaCollectionId: chromaCollectionId || tutorId
        };
        
        const newTutor = new Tutor(tutorData);
        const savedTutor = await newTutor.save();

        // Vector store integration handled in create-with-content endpoint
        console.log(`Created tutor: ${tutorId}`);
        
        res.status(201).json({
            success: true,
            message: 'Tutor created successfully',
            data: savedTutor
        });
    } catch (error) {
        console.error('Error in createTutor:', error);
        
        // If MongoDB is not connected, return mock success for development
        if (error.message.includes('buffering timed out') || error.message.includes('ECONNREFUSED')) {
            console.log('MongoDB not available, returning mock success for create tutor...');
            
            const mockTutor = {
                _id: '507f1f77bcf86cd799439' + Math.floor(Math.random() * 1000),
                tutorId: `tutor_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                name: name.trim(),
                specialization: specialization.trim(),
                context: context.trim(),
                systemPrompt: systemPrompt || "You are an expert tutor who helps students understand complex topics. Respond in a clear, concise, and engaging manner.",
                chromaCollectionId: chromaCollectionId || `tutor_${Date.now()}`,
                active: true,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            
            return res.status(201).json({
                success: true,
                message: 'Tutor created successfully (mock data - MongoDB not connected)',
                data: mockTutor
            });
        }
        
        if (error.name === 'ValidationError') {
            const validationErrors = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: validationErrors
            });
        }
        
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Tutor with this ID already exists'
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Error creating tutor',
            error: error.message
        });
    }
};

// @desc    Update tutor
// @route   PUT /api/tutor/:id
// @access  Private
const updateTutor = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, specialization, context, systemPrompt, active } = req.body;
        
        const tutor = await Tutor.findById(id);
        if (!tutor) {
            return res.status(404).json({
                success: false,
                message: 'Tutor not found'
            });
        }
        
        const updateData = {};
        if (name) updateData.name = name.trim();
        if (specialization) updateData.specialization = specialization.trim();
        if (context) updateData.context = context.trim();
        if (systemPrompt) updateData.systemPrompt = systemPrompt.trim();
        if (active !== undefined) updateData.active = active;
        
        const updatedTutor = await Tutor.findByIdAndUpdate(
            id,
            updateData,
            { new: true, runValidators: true }
        );
        
        res.status(200).json({
            success: true,
            message: 'Tutor updated successfully',
            data: updatedTutor
        });
    } catch (error) {
        console.error('Error in updateTutor:', error);
        
        if (error.name === 'ValidationError') {
            const validationErrors = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: validationErrors
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Error updating tutor',
            error: error.message
        });
    }
};

// @desc    Delete tutor (soft delete)
// @route   DELETE /api/tutor/:id
// @access  Private
const deleteTutor = async (req, res) => {
    try {
        const { id } = req.params;
        
        const tutor = await Tutor.findById(id);
        if (!tutor) {
            return res.status(404).json({
                success: false,
                message: 'Tutor not found'
            });
        }
        
        await Tutor.findByIdAndUpdate(id, { active: false });
        
        res.status(200).json({
            success: true,
            message: 'Tutor deleted successfully'
        });
    } catch (error) {
        console.error('Error in deleteTutor:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting tutor',
            error: error.message
        });
    }
};

// Create tutor with pre-processed content and ChromaDB collections
const createTutorWithCollections = async (tutorData) => {
    try {
        const tutorId = `tutor_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        const newTutorData = {
            tutorId: tutorId,
            name: tutorData.name,
            collectionIds: tutorData.collectionIds || [],
            pdfFiles: tutorData.pdfFiles || [],
            createdAt: tutorData.createdAt || new Date(),
            updatedAt: tutorData.updatedAt || new Date()
        };

        const newTutor = new Tutor(newTutorData);
        const savedTutor = await newTutor.save();
        
        console.log(`Created tutor with collections: ${tutorId}`);
        return savedTutor;

    } catch (error) {
        console.error('Error in createTutorWithCollections:', error);
        
        // If MongoDB is not connected, return mock data for development
        if (error.message.includes('buffering timed out') || error.message.includes('ECONNREFUSED')) {
            console.log('MongoDB not available, returning mock tutor for development...');
            
            const mockTutor = {
                _id: '507f1f77bcf86cd799439' + Math.floor(Math.random() * 1000),
                tutorId: `tutor_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                name: tutorData.name,
                collectionIds: tutorData.collectionIds || [],
                pdfFiles: tutorData.pdfFiles || [],
                createdAt: tutorData.createdAt || new Date(),
                updatedAt: tutorData.updatedAt || new Date()
            };
            
            return mockTutor;
        }
        
        throw error;
    }
};

module.exports = {
    initializeTutorSession,
    processSpeechInput,
    getConversationHistory,
    createTutor,
    createTutorWithCollections,
    getAllTutors,
    getTutorById,
    updateTutor,
    deleteTutor
};
