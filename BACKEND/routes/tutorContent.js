const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { processPDFContent, vectorizeAndStore } = require('../controller/contentProcessor');
const { createTutorWithCollections } = require('../controller/tutorController');

const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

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

    console.log(`Processing tutor: ${name}`);
    console.log(`PDF files: ${pdfFiles.length}`);

    // Process PDF content
    const pdfContents = [];
    for (const file of pdfFiles) {
      try {
        const content = await processPDFContent(file.buffer, file.originalname);
        pdfContents.push(content);
        console.log(`Processed PDF: ${file.originalname}`);
      } catch (error) {
        console.error(`Error processing PDF ${file.originalname}:`, error);
        throw new Error(`Failed to process PDF: ${file.originalname}`);
      }
    }

    // Use only PDF content
    const allContent = pdfContents;

    // Vectorize and store in ChromaDB
    const collectionIds = await vectorizeAndStore(name, allContent);
    console.log(`Created ChromaDB collections: ${collectionIds.join(', ')}`);

    // Create tutor with collection IDs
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

    res.status(201).json({
      success: true,
      message: 'Tutor created successfully with processed content',
      data: {
        tutor: tutor,
        processedFiles: pdfFiles.length,
        collectionIds: collectionIds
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

module.exports = router;