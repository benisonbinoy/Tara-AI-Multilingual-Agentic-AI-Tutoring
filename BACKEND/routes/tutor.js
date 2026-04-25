const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
    initializeTutorSession,
    processSpeechInput,
    getConversationHistory,
    createTutor,
    getAllTutors,
    getTutorById,
    updateTutor,
    deleteTutor
} = require('../controller/tutorController');

// Import content processing functions
const { processPDFContent, vectorizeAndStore } = require('../controller/contentProcessor');
const { createTutorWithCollections } = require('../controller/tutorController');
const { Tutor, Conversation } = require('../model/Tutor');

// Configure multer for memory storage
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    }
});

// Function to clean response for audio output (remove markdown and unwanted symbols)
const cleanResponseForAudio = (text) => {
    return text
        // Remove markdown formatting - more comprehensive
        .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold **text**
        .replace(/\*(.*?)\*/g, '$1') // Remove italic *text*
        .replace(/`(.*?)`/g, '$1') // Remove code `text`
        .replace(/#{1,6}\s*(.*?)$/gm, '$1') // Remove headers ### Title -> Title
        .replace(/#{1,6}/g, '') // Remove any remaining # symbols
        .replace(/\[(.*?)\]\(.*?\)/g, '$1') // Remove links [text](url) -> text
        .replace(/!\[(.*?)\]\(.*?\)/g, '$1') // Remove images ![alt](url) -> alt
        .replace(/>\s*/g, '') // Remove blockquotes >
        .replace(/^\s*[-*+]\s+/gm, '') // Remove list markers at start of line
        .replace(/^\s*\d+\.\s+/gm, '') // Remove numbered list markers
        .replace(/```[\s\S]*?```/g, '') // Remove code blocks
        .replace(/`([^`]+)`/g, '$1') // Remove inline code
        .replace(/~~(.*?)~~/g, '$1') // Remove strikethrough ~~text~~
        .replace(/_([^_]+)_/g, '$1') // Remove underline _text_
        .replace(/\|[^|]*\|/g, '') // Remove table syntax
        .replace(/---+/g, '') // Remove horizontal rules
        .replace(/&nbsp;/g, ' ') // Replace HTML entities
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        // Remove any remaining asterisks and special chars
        .replace(/\*/g, '') // Remove any remaining asterisks
        .replace(/\#/g, '') // Remove any remaining hash symbols
        .replace(/\~/g, '') // Remove tildes
        .replace(/\`/g, '') // Remove backticks
        // Clean up extra whitespace and line breaks
        .replace(/\n{3,}/g, '\n\n') // Multiple line breaks to max 2
        .replace(/\s{2,}/g, ' ') // Multiple spaces to single space
        .replace(/^\s+|\s+$/gm, '') // Trim whitespace from each line
        .trim();
};

// CRUD routes for tutors
// @route   GET /api/tutor
// @desc    Get all tutors
// @access  Public
router.get('/', getAllTutors);

// @route   GET /api/tutor/:id
// @desc    Get tutor by ID
// @access  Public
router.get('/:id', getTutorById);

// @route   POST /api/tutor
// @desc    Create new tutor
// @access  Private
router.post('/', createTutor);

// @route   POST /api/tutor/create-with-content
// @desc    Create new tutor with PDF content processing
// @access  Private
router.post('/create-with-content', upload.array('pdfFiles', 10), async (req, res) => {
  try {
    const { name } = req.body;
    const pdfFiles = req.files;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Tutor name is required'
      });
    }

    if (!pdfFiles || pdfFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one PDF file is required'
      });
    }

    console.log(`🚀 Starting tutor creation: ${name}`);
    console.log(`📄 PDF files to process: ${pdfFiles.length}`);

    // Process PDF content
    const pdfContents = [];
    for (let i = 0; i < pdfFiles.length; i++) {
      const file = pdfFiles[i];
      try {
        console.log(`📖 Extracting content from: ${file.originalname} (${i + 1}/${pdfFiles.length})`);
        const content = await processPDFContent(file.buffer, file.originalname);
        pdfContents.push(content);
        console.log(`✅ Successfully extracted ${content.content.length} chunks from ${file.originalname}`);
      } catch (error) {
        console.error(`❌ Error processing PDF ${file.originalname}:`, error);
        throw new Error(`Failed to process PDF: ${file.originalname}`);
      }
    }

    // Use only PDF content
    const allContent = pdfContents;
    const totalChunks = allContent.reduce((sum, content) => sum + content.content.length, 0);
    console.log(`🧠 Total content chunks to vectorize: ${totalChunks}`);

    // Vectorize and store in ChromaDB
    console.log(`⚡ Starting vectorization and storage...`);
    const collectionIds = await vectorizeAndStore(name, allContent);
    console.log(`🗄️ Created ChromaDB collections: ${collectionIds.join(', ')}`);

    // Create tutor with collection IDs
    console.log(`🤖 Creating AI tutor with processed knowledge...`);
    const tutorData = {
      name: name.trim(),
      collectionIds: collectionIds,
      pdfFiles: pdfFiles.map(f => ({
        originalName: f.originalname,
        size: f.size
      })),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const tutor = await createTutorWithCollections(tutorData);
    console.log(`🎉 Successfully created AI tutor: ${tutor.name} (ID: ${tutor.tutorId})`);

    res.status(201).json({
      success: true,
      message: 'AI Tutor created successfully with processed content',
      data: {
        tutor: tutor,
        processedFiles: pdfFiles.length,
        totalChunks: totalChunks,
        collectionIds: collectionIds,
        processingStats: {
          files: pdfFiles.length,
          totalSizeMB: Math.round(pdfFiles.reduce((sum, f) => sum + f.size, 0) / 1024 / 1024 * 100) / 100,
          chunks: totalChunks,
          collections: collectionIds.length
        }
      }
    });

  } catch (error) {
    console.error('Error in create-with-content:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create tutor with content'
    });
  }
});

// @route   PUT /api/tutor/:id
// @desc    Update tutor
// @access  Private
router.put('/:id', updateTutor);

// @route   DELETE /api/tutor/:id
// @desc    Delete tutor
// @access  Private
router.delete('/:id', deleteTutor);

// Session management routes
// Initialize a tutor session
router.post('/session/init', initializeTutorSession);

// Process speech input and get response (handles both audio files and text input)
router.post('/speech/:conversationId',
    upload.single('audio'),
    processSpeechInput
);

// Live speech-to-speech endpoint using Gemini 2.5 Pro with audio input
router.post('/live-speech/:conversationId', upload.single('audio'), async (req, res) => {
    try {
        const { conversationId } = req.params;
        const audioBuffer = req.file?.buffer;
        const { message, language = 'en-US' } = req.body;

        if (!audioBuffer && !message) {
            return res.status(400).json({
                success: false,
                error: 'Audio file or text message is required'
            });
        }

        // Get conversation and tutor details
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) {
            return res.status(404).json({
                success: false,
                error: 'Conversation not found'
            });
        }

        const tutor = await Tutor.findOne({ tutorId: conversation.tutorId });
        if (!tutor) {
            return res.status(404).json({
                success: false,
                error: 'Tutor not found'
            });
        }

        // Get relevant context from ChromaDB if available
        let context = '';
        let collectionId = null;

        if (tutor.collectionIds && tutor.collectionIds.length > 0) {
            collectionId = tutor.collectionIds[0];
        } else if (tutor.chromaCollectionId) {
            collectionId = tutor.chromaCollectionId;
        }

        let transcription = message || '';

        // If audio is provided, transcribe it first using Google Speech-to-Text
        if (audioBuffer) {
            try {
                // Use Gemini 2.5 Pro with audio input for transcription and response generation
                const { GoogleGenerativeAI } = require('@google/generative-ai');
                const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

                // Convert audio buffer to base64
                const audioBase64 = audioBuffer.toString('base64');

                // Determine audio format from buffer
                const audioMimeType = req.file.mimetype || 'audio/wav';

                // Create audio part for Gemini
                const audioPart = {
                    inlineData: {
                        data: audioBase64,
                        mimeType: audioMimeType
                    }
                };

                // Get context from ChromaDB if available
                if (collectionId) {
                    try {
                        const { getStoredContent } = require('../controller/contentProcessor');
                        // For audio, we need to transcribe first to get context
                        // Let's use a simple transcription approach
                        const transcriptionResult = await model.generateContent([
                            "Transcribe this audio accurately. Return only the transcribed text:",
                            audioPart
                        ]);
                        transcription = transcriptionResult.response.text();
                        console.log(`🎤 Transcribed audio: "${transcription}"`);

                        // Now get context using the transcription
                        context = await getStoredContent(collectionId, transcription);
                        console.log(`📖 Retrieved context from ChromaDB collection ${collectionId}: ${context ? context.length : 0} characters`);
                    } catch (error) {
                        console.log(`❌ ChromaDB context retrieval failed, continuing without context:`, error.message);
                    }
                }

                // Generate response using Gemini 2.5 Pro with context
                const systemPrompt = tutor.systemPrompt || `You are ${tutor.name}, an AI tutor specializing in helping students learn. You are knowledgeable, patient, and encouraging.`;

                const prompt = `${systemPrompt}

IMPORTANT: You have access to uploaded documents containing specific information. Use this knowledge to provide accurate, detailed answers.

Uploaded Document Content:
${context}

Student's spoken question: ${transcription}

Instructions:
1. ALWAYS reference and use the information from the uploaded documents when relevant
2. If the student asks about topics covered in the documents, provide specific details from those documents
3. Speak naturally and conversationally for audio output
4. Do not use any markdown formatting, asterisks, or special symbols
5. Use plain text only with proper punctuation
6. Keep responses clear and educational

Provide a helpful response as ${tutor.name} using the document knowledge when applicable.`;

                const result = await model.generateContent(prompt);
                const rawResponse = result.response.text();
                const response = cleanResponseForAudio(rawResponse);

                // Update conversation history
                conversation.messages.push(
                    {
                        role: 'user',
                        content: transcription,
                        timestamp: new Date()
                    },
                    {
                        role: 'assistant',
                        content: response,
                        timestamp: new Date()
                    }
                );
                await conversation.save();

                // Log the conversation
                console.log(`Live Speech - User: "${transcription}"`);
                console.log(`Live Speech - ${tutor.name}: "${response}"`);

                res.json({
                    success: true,
                    data: {
                        transcription: transcription,
                        response: response,
                        tutorName: tutor.name,
                        contextUsed: !!context,
                        collectionId: collectionId
                    }
                });

            } catch (error) {
                console.error('Error processing audio with Gemini 2.5 Pro:', error);
                return res.status(500).json({
                    success: false,
                    error: 'Failed to process audio input'
                });
            }
        } else {
            // Text-only processing (fallback to previous implementation)
            if (collectionId) {
                try {
                    const { getStoredContent } = require('../controller/contentProcessor');
                    context = await getStoredContent(collectionId, transcription);
                    console.log(`📖 Retrieved context from ChromaDB collection ${collectionId}: ${context ? context.length : 0} characters`);
                } catch (error) {
                    console.log(`❌ ChromaDB context retrieval failed, continuing without context:`, error.message);
                }
            }

            // Generate response using Gemini with RAG context
            const { GoogleGenerativeAI } = require('@google/generative-ai');
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
            const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

            const systemPrompt = tutor.systemPrompt || `You are ${tutor.name}, an AI tutor specializing in helping students learn. You are knowledgeable, patient, and encouraging.`;

            const prompt = `${systemPrompt}

IMPORTANT: You have access to uploaded documents containing specific information. Use this knowledge to provide accurate, detailed answers.

Uploaded Document Content:
${context}

Student question: ${transcription}

Instructions:
1. ALWAYS reference and use the information from the uploaded documents when relevant
2. If the student asks about topics covered in the documents, provide specific details from those documents
3. Speak naturally and conversationally for audio output
4. Do not use any markdown formatting, asterisks, or special symbols
5. Use plain text only with proper punctuation
6. Keep responses clear and educational

Provide a helpful response as ${tutor.name} using the document knowledge when applicable.`;

            const result = await model.generateContent(prompt);
            const rawResponse = result.response.text();
            const response = cleanResponseForAudio(rawResponse);

            // Update conversation history
            conversation.messages.push(
                {
                    role: 'user',
                    content: transcription,
                    timestamp: new Date()
                },
                {
                    role: 'assistant',
                    content: response,
                    timestamp: new Date()
                }
            );
            await conversation.save();

            console.log(`Live Speech Text - User: "${transcription}"`);
            console.log(`Live Speech Text - ${tutor.name}: "${response}"`);

            res.json({
                success: true,
                data: {
                    transcription: transcription,
                    response: response,
                    tutorName: tutor.name,
                    contextUsed: !!context,
                    collectionId: collectionId
                }
            });
        }

    } catch (error) {
        console.error('Error in live-speech endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to process live speech message'
        });
    }
});

// Enhanced speech endpoint that accepts text input (for agent page compatibility)
router.post('/speech-text/:conversationId', async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { message, language } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                error: 'Message is required'
            });
        }

        // Get conversation and tutor details
        const { getStoredContent } = require('../controller/contentProcessor');
        const { GoogleGenerativeAI } = require('@google/generative-ai');

        const conversation = await Conversation.findById(conversationId);
        if (!conversation) {
            return res.status(404).json({
                success: false,
                error: 'Conversation not found'
            });
        }

        const tutor = await Tutor.findOne({ tutorId: conversation.tutorId });
        if (!tutor) {
            return res.status(404).json({
                success: false,
                error: 'Tutor not found'
            });
        }

        // Get relevant context from ChromaDB if available with user-specific collection handling
        let context = '';
        let collectionId = null;

        if (tutor.collectionIds && tutor.collectionIds.length > 0) {
            // Use the first available collection ID - they should already be user-specific
            collectionId = tutor.collectionIds[0];
        } else if (tutor.chromaCollectionId) {
            // Handle legacy chromaCollectionId
            collectionId = tutor.chromaCollectionId;
        } else {
            // Create a user-specific collection name for this session if no collection exists
            collectionId = `tutor_${conversation.tutorId}_user_${conversation.userId}_${Date.now()}`;
            console.log(`No collection found for tutor ${conversation.tutorId}, using default: ${collectionId}`);
        }

        if (collectionId) {
            try {
                context = await getStoredContent(collectionId, message);
                console.log(`📖 Retrieved context from ChromaDB collection ${collectionId}: ${context ? context.length : 0} characters`);
            } catch (error) {
                console.log(`❌ ChromaDB context retrieval failed for collection ${collectionId}, continuing without context:`, error.message);
            }
        } else {
            console.log(`⚠️ No collection found for tutor ${conversation.tutorId}, proceeding without RAG context`);
        }

        // Generate response using Gemini with RAG context
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

        const systemPrompt = tutor.systemPrompt || `You are ${tutor.name}, an AI tutor specializing in helping students learn. You are knowledgeable, patient, and encouraging.`;

        const prompt = `${systemPrompt}

IMPORTANT: You have access to uploaded documents containing specific information. Use this knowledge to provide accurate, detailed answers.

Uploaded Document Content:
${context}

Student question: ${message}

Instructions:
1. ALWAYS reference and use the information from the uploaded documents when relevant
2. If the student asks about topics covered in the documents, provide specific details from those documents
3. Speak naturally and conversationally for audio output
4. Do not use any markdown formatting, asterisks, or special symbols
5. Use plain text only with proper punctuation
6. Keep responses clear and educational

Provide a helpful response as ${tutor.name} using the document knowledge when applicable.`;

        const result = await model.generateContent(prompt);
        const rawResponse = result.response.text();
        const response = cleanResponseForAudio(rawResponse);

        // Update conversation history
        conversation.messages.push(
            {
                role: 'user',
                content: message,
                timestamp: new Date()
            },
            {
                role: 'assistant',
                content: response,
                timestamp: new Date()
            }
        );
        await conversation.save();

        // Log the conversation
        console.log(`Speech-Text - User: ${message}`);
        console.log(`Speech-Text - ${tutor.name}: ${response}`);

        res.json({
            success: true,
            data: {
                response: response,
                tutorName: tutor.name,
                contextUsed: !!context,
                collectionId: collectionId
            }
        });

    } catch (error) {
        console.error('Error in speech-text endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to process speech text message'
        });
    }
});

// Get conversation history
router.get('/conversation/:conversationId', getConversationHistory);

// Chat endpoint for text-based communication
router.post('/chat/:conversationId', async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { message, tutorId } = req.body;

    if (!message || !tutorId) {
      return res.status(400).json({
        success: false,
        message: 'Message and tutorId are required'
      });
    }

    // Get tutor information
    let tutor;
    try {
      const tutorDoc = await Tutor.findOne({ 
        $or: [
          { tutorId: tutorId },
          { _id: tutorId }
        ]
      });
      tutor = tutorDoc;
    } catch (error) {
      console.error('Error finding tutor:', error);
      // Mock tutor for development
      tutor = {
        _id: tutorId,
        tutorId: tutorId,
        name: 'AI Tutor',
        collectionIds: [],
        specialization: 'General Education'
      };
    }

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    // Get relevant context from ChromaDB if available with user-specific collection handling
    let context = '';
    let collectionId = null;

    if (tutor.collectionIds && tutor.collectionIds.length > 0) {
      // Use the first available collection ID - they should already be user-specific
      collectionId = tutor.collectionIds[0];
    } else if (tutor.chromaCollectionId) {
      // Handle legacy chromaCollectionId
      collectionId = tutor.chromaCollectionId;
    }

    if (collectionId) {
      try {
        const { getStoredContent } = require('../controller/contentProcessor');
        context = await getStoredContent(collectionId, message);
        console.log(`📖 Retrieved context from ChromaDB collection ${collectionId}: ${context ? context.length : 0} characters`);
      } catch (error) {
        console.log(`❌ ChromaDB context retrieval failed for collection ${collectionId}, continuing without context:`, error.message);
      }
    } else {
      console.log(`⚠️ No collection found for tutor ${tutorId}, proceeding without RAG context`);
    }

    // Generate response using Gemini
    const genAI = new (require('@google/generative-ai').GoogleGenerativeAI)(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    
    const prompt = `You are ${tutor.name}, an AI tutor specializing in helping students learn.

IMPORTANT: You have access to uploaded documents containing specific information. Use this knowledge to provide accurate, detailed answers.

Uploaded Document Content: ${context}

Student question: ${message}

Instructions:
1. ALWAYS reference and use the information from the uploaded documents when relevant
2. If the student asks about topics covered in the documents, provide specific details from those documents
3. Speak naturally and conversationally
4. Do not use any markdown formatting, asterisks, or special symbols
5. Use plain text only with proper punctuation
6. Keep responses clear and educational

Provide a helpful response as ${tutor.name} using the document knowledge when applicable.`;

    const result = await model.generateContent(prompt);
    const rawResponse = result.response.text();
    const response = cleanResponseForAudio(rawResponse);

    // Save conversation (mock for now)
    console.log(`Chat - User: ${message}`);
    console.log(`Chat - ${tutor.name}: ${response}`);

    res.json({
      success: true,
      data: {
        response: response,
        tutorName: tutor.name
      }
    });

  } catch (error) {
    console.error('Error in chat endpoint:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process chat message'
    });
  }
});

module.exports = router;
