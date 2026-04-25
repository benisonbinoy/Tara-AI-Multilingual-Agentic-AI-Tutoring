const mongoose = require('mongoose');

const tutorSchema = new mongoose.Schema({
    tutorId: {
        type: String,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true
    },
    // Support for multiple ChromaDB collections
    collectionIds: [{
        type: String
    }],
    // Legacy support for single collection (optional)
    chromaCollectionId: {
        type: String,
        required: false
    },
    // PDF file metadata
    pdfFiles: [{
        originalName: String,
        size: Number,
        processedAt: {
            type: Date,
            default: Date.now
        }
    }],
    // YouTube functionality removed
    // Legacy fields (optional for backward compatibility)
    specialization: {
        type: String,
        required: false
    },
    context: {
        type: String,
        required: false
    },
    systemPrompt: {
        type: String,
        required: false,
        default: "You are an expert tutor who helps students understand complex topics. Respond in a clear, concise, and engaging manner."
    },
    active: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

const conversationSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true
    },
    tutorId: {
        type: String,
        required: true
    },
    messages: [{
        role: {
            type: String,
            enum: ['user', 'assistant'],
            required: true
        },
        content: {
            type: String,
            required: true
        },
        timestamp: {
            type: Date,
            default: Date.now
        },
        audioUrl: String
    }],
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

tutorSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

conversationSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

const Tutor = mongoose.model('Tutor', tutorSchema);
const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = { Tutor, Conversation };
