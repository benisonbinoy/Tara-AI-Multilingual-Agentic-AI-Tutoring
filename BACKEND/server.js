const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./config/db');
const { connectChromaDB } = require('./config/chromadb');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const path = require('path');

// Connect to databases
const initializeDatabases = async () => {
  // Connect to MongoDB
  await connectDB();
  
  // Connect to ChromaDB
  await connectChromaDB();
};

// Initialize databases
initializeDatabases();

// Middleware
app.use(helmet()); // Security headers
app.use(cors()); // Enable CORS for all routes
app.use(morgan('combined')); // Logging
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies
// Serve uploaded audio files so frontend can play TTS results
app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'FYP Multi-Language Tutor Backend Server',
    status: 'Running',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/courses', require('./routes/courses'));
// Documents (Chroma RAG) routes
app.use('/api/documents', require('./routes/document'));
// Gemini AI routes
app.use('/api/gemini', require('./routes/gemini'));
// Interactive Tutor routes
app.use('/api/tutor', require('./routes/tutor'));
// Dashboard routes
app.use('/api/dashboard', require('./routes/dashboard'));
// Images routes
app.use('/api/images', require('./routes/images'));
// Webhook routes
app.use('/api/webhook', require('./routes/webhook'));

// Direct fallback endpoints for documents in case router mounting fails
const upload = require('./config/multer');
const { uploadPdfAndIngest } = require('./controller/pdfcontroller');

// Fallback GET to verify documents route is active
app.get('/api/documents', (req, res) => {
  res.json({ message: 'Documents base endpoint (server fallback) is active' });
});

// Fallback direct upload endpoint
app.post('/api/documents/upload-pdf', upload.single('pdf'), uploadPdfAndIngest);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal Server Error'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`📡 API Base URL: http://localhost:${PORT}`);
});

module.exports = app;
