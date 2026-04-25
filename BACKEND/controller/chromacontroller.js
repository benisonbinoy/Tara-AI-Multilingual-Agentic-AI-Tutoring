const { getChromaClient, isChromaConnected } = require('../config/chromadb');

async function getOrCreateCollectionByName(name) {
  if (!isChromaConnected()) {
    throw new Error('ChromaDB not connected');
  }
  const client = getChromaClient();
  try {
    return await client.getCollection({ name });
  } catch (e) {
    // Create collection without specifying embedding function
    // OpenAI embeddings are handled by contentProcessor.js
    return await client.createCollection({ name });
  }
}

// Add new documents to ChromaDB
const addNewDocument = async (req, res) => {
  try {
    const { documents, ids, metadatas, collectionId } = req.body;
    if (!documents || !Array.isArray(documents) || documents.length === 0) {
      return res.status(400).json({ error: 'documents[] is required' });
    }
    if (!collectionId) {
      return res.status(400).json({ error: 'collectionId is required' });
    }
    const collection = await getOrCreateCollectionByName(collectionId);
    await collection.add({ ids, documents, metadatas });
    res.json({ message: 'Documents added successfully', count: documents.length, collectionId });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' });
  }
};

// Query documents from ChromaDB (RAG retrieval)
const queryDocuments = async (req, res) => {
  try {
    const { query, nResults = 3, collectionId } = req.body;
    if (!query) return res.status(400).json({ error: 'query is required' });
    if (!collectionId) return res.status(400).json({ error: 'collectionId is required' });
    const collection = await getOrCreateCollectionByName(collectionId);
    const results = await collection.query({ queryTexts: [query], nResults, include: ['documents','metadatas','distances'] });
    res.json({ results });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' });
  }
};

// Create or get a collection for a specific tutor
const createTutorCollection = async (req, res) => {
  try {
    const { collectionId, tutorContext } = req.body;
    
    if (!collectionId || !tutorContext) {
      return res.status(400).json({ error: 'Collection ID and tutor context are required' });
    }

    // Try to get existing collection first
    const collection = await getOrCreateCollectionByName(collectionId);

    // Add tutor context as initial document
    const contextId = `context_${collectionId}_${Date.now()}`;
    await collection.add({
      ids: [contextId],
      documents: [tutorContext],
      metadatas: [{
        type: 'context',
        tutorId: collectionId,
        createdAt: new Date().toISOString()
      }]
    });

    res.json({
      success: true,
      message: 'Tutor collection created/updated successfully',
      collectionId,
      contextId
    });
  } catch (error) {
    console.error('Error creating tutor collection:', error);
    res.status(500).json({ 
      error: 'Failed to create tutor collection', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
};

// Add documents to a specific tutor's collection
const addDocumentsToTutorCollection = async (req, res) => {
  try {
    const { collectionId, documents, metadatas } = req.body;
    
    if (!collectionId || !documents || !Array.isArray(documents)) {
      return res.status(400).json({ error: 'Collection ID and documents array are required' });
    }

    const collection = await getOrCreateCollectionByName(collectionId);
    
    // Generate IDs if not provided
    const ids = documents.map((_, index) => `doc_${collectionId}_${Date.now()}_${index}`);
    
    // Add default metadata if not provided
    const docMetadatas = metadatas || documents.map(() => ({
      type: 'document',
      addedAt: new Date().toISOString()
    }));

    await collection.add({
      ids,
      documents,
      metadatas: docMetadatas
    });

    res.json({
      success: true,
      message: 'Documents added to tutor collection successfully',
      collectionId,
      documentIds: ids,
      count: documents.length
    });
  } catch (error) {
    console.error('Error adding documents to tutor collection:', error);
    res.status(500).json({ 
      error: 'Failed to add documents to collection', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
};

// Query a specific tutor's collection
const queryTutorCollection = async (req, res) => {
  try {
    const { collectionId, query, nResults = 3 } = req.body;
    
    if (!collectionId || !query) {
      return res.status(400).json({ error: 'Collection ID and query are required' });
    }

    const collection = await getOrCreateCollectionByName(collectionId);
    const results = await collection.query({ 
      queryTexts: [query], 
      nResults 
    });

    res.json({
      success: true,
      collectionId,
      query,
      results: {
        documents: results.documents[0] || [],
        metadatas: results.metadatas[0] || [],
        distances: results.distances[0] || []
      }
    });
  } catch (error) {
    console.error('Error querying tutor collection:', error);
    res.status(500).json({ 
      error: 'Failed to query collection', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
};

module.exports = { 
  addNewDocument, 
  queryDocuments,
  createTutorCollection,
  addDocumentsToTutorCollection,
  queryTutorCollection
};
