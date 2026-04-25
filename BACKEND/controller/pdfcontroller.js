const pdfParse = require('pdf-parse');
const { getChromaClient, isChromaConnected } = require('../config/chromadb');


// OpenAI Embedding Vectorizer
const axios = require('axios');
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

async function vectorizeChunks(chunks) {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY not set in environment');
  const url = 'https://api.openai.com/v1/embeddings';
  // Use 'text-embedding-ada-002' or another embedding model
  const model = 'text-embedding-3-small';
  const vectors = [];
  // OpenAI API has a max tokens/requests limit, so batch if needed
  for (const text of chunks) {
    const response = await axios.post(url, {
      input: text,
      model
    }, {
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    if (response.data && response.data.data && response.data.data[0] && response.data.data[0].embedding) {
      vectors.push(response.data.data[0].embedding);
    } else {
      throw new Error('Failed to get embedding from OpenAI');
    }
  }
  return vectors;
}

// Helper: Split text into chunks
function splitText(text, chunkSize = 1000) {
  const chunks = [];
  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push(text.slice(i, i + chunkSize));
  }
  return chunks;
}

// Controller: Handle PDF upload, vectorize, and ingest
const uploadPdfAndIngest = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
  // Debug: confirm file is in memory and not written to disk
  console.log('[upload] received file:', { originalname: req.file.originalname, hasBuffer: !!req.file.buffer, path: req.file.path });
  // Use in-memory buffer from multer.memoryStorage()
  const dataBuffer = req.file.buffer;
  const pdfData = await pdfParse(dataBuffer);
  const textChunks = splitText(pdfData.text);
  const baseId = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const ids = textChunks.map((_, i) => `${baseId}-chunk-${i}`);
  const metadatas = textChunks.map((_, i) => ({ filename: req.file.originalname, chunk: i }));
    // Determine collection to use
    let collectionId = req.body.collectionId || req.query.collectionId;
    if (!collectionId) {
      const safeBase = (req.file.originalname || 'pdf').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      collectionId = `upload_${safeBase}_${Date.now()}`.substring(0, 50);
    }

    if (!isChromaConnected()) {
      return res.status(503).json({ error: 'ChromaDB not connected', details: 'Try again later or use tutor/create-with-content endpoint' });
    }

    const client = getChromaClient();
    let collection;
    try {
      collection = await client.getCollection({ name: collectionId });
    } catch (e) {
      collection = await client.createCollection({ name: collectionId });
    }

    // Try to embed; if embeddings fail, fall back to adding documents only
    let payload = { ids, documents: textChunks, metadatas };
    try {
      const embeddings = await vectorizeChunks(textChunks);
      payload.embeddings = embeddings;
    } catch (embedErr) {
      console.log('Embedding failed or API key missing; adding documents without embeddings:', embedErr.message);
    }

    await collection.add(payload);
    // Return collection id (name)
    res.json({ 
      message: 'PDF processed and ingested', 
      chunks: textChunks.length, 
      collectionId: collectionId 
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to process PDF', details: error.message });
  }
};

module.exports = { uploadPdfAndIngest };
