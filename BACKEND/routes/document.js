const express = require('express');
const router = express.Router();
const { 
  addNewDocument, 
  queryDocuments, 
  createTutorCollection,
  addDocumentsToTutorCollection,
  queryTutorCollection
} = require('../controller/chromacontroller');
const upload = require('../config/multer');
const { uploadPdfAndIngest } = require('../controller/pdfcontroller');
// Log when this router file is loaded so we can confirm it's mounted
console.log('[router] document routes loaded');

// Simple health endpoint for the documents router
router.get('/', (req, res) => {
	return res.json({ message: 'Documents router is active' });
});

// Add new documents
router.post('/', addNewDocument);

// Query documents (RAG retrieval)
router.post('/query', queryDocuments);

// PDF upload and ingestion endpoint
router.post('/upload-pdf', upload.single('pdf'), uploadPdfAndIngest);

// Tutor-specific collection routes
// @route   POST /api/documents/tutor/collection
// @desc    Create or get a collection for a specific tutor
// @access  Public
router.post('/tutor/collection', createTutorCollection);

// @route   POST /api/documents/tutor/add
// @desc    Add documents to a tutor's collection
// @access  Public
router.post('/tutor/add', addDocumentsToTutorCollection);

// @route   POST /api/documents/tutor/query
// @desc    Query a specific tutor's collection
// @access  Public
router.post('/tutor/query', queryTutorCollection);

module.exports = router;