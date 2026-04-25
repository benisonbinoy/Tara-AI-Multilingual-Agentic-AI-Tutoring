const fs = require('fs').promises;
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { getChromaClient, isChromaConnected } = require('../config/chromadb');
const axios = require('axios');

// PDF processing (using pdf-parse)
const pdfParse = require('pdf-parse');

// YouTube functionality removed

// Initialize clients
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Fallback storage for when ChromaDB is not available
const vectorStore = new Map();

async function processPDFContent(buffer, filename) {
  try {
    console.log(`Processing PDF: ${filename}`);
    
    const data = await pdfParse(buffer);
    
    if (!data.text || data.text.trim().length === 0) {
      throw new Error(`No text content found in PDF: ${filename}`);
    }

    // Clean and chunk the text
    const cleanedText = data.text
      .replace(/\s+/g, ' ')
      .replace(/\n\s*\n/g, '\n')
      .trim();

    // Split into chunks for better processing
    const chunks = splitTextIntoChunks(cleanedText, 1000);

    return {
      source: 'pdf',
      filename: filename,
      content: chunks,
      totalPages: data.numpages,
      wordCount: cleanedText.split(' ').length
    };

  } catch (error) {
    console.error(`Error processing PDF ${filename}:`, error);
    throw error;
  }
}

// Smart vectorization with ChromaDB and fallback
async function vectorizeAndStore(tutorName, contentArray, userId = null) {
  // Create user-specific collection name if userId provided, otherwise use legacy approach
  const baseCollectionName = `tutor_${tutorName.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`;
  const collectionName = userId
    ? `${baseCollectionName}_user_${userId}_${Date.now()}`.substring(0, 50)
    : `${baseCollectionName}_${Date.now()}`.substring(0, 50);

  console.log(`🧠 Vectorizing content for tutor: ${tutorName}${userId ? ` (User: ${userId})` : ''}`);

  // Check if ChromaDB is connected
  if (isChromaConnected()) {
    try {
      console.log(`📚 Using ChromaDB for storage: ${collectionName}`);
      return await storeInChromaDB(tutorName, contentArray, collectionName);
    } catch (error) {
      console.log(`⚠️ ChromaDB operation failed: ${error.message}`);
      console.log(`💾 Falling back to local storage`);
      return await storeInLocalVector(tutorName, contentArray, collectionName);
    }
  } else {
    console.log(`💾 ChromaDB not connected, using local storage: ${collectionName}`);
    return await storeInLocalVector(tutorName, contentArray, collectionName);
  }
}

// ChromaDB storage function
async function storeInChromaDB(tutorName, contentArray, collectionName) {
  const chromaClient = getChromaClient();
  // get or create collection
  let collection;
  try {
    collection = await chromaClient.getCollection({ name: collectionName });
  } catch {
    collection = await chromaClient.createCollection({
      name: collectionName,
      metadata: {
        tutorName,
        createdAt: new Date().toISOString(),
        description: `Knowledge base for AI tutor ${tutorName}`
      }
    });
  }

  const documents = [];
  const metadatas = [];
  const ids = [];
  let documentCounter = 0;

  for (const contentSource of contentArray) {
    console.log(`📄 Processing ${contentSource.source} content: ${contentSource.content.length} chunks`);

    for (const chunk of contentSource.content) {
      documents.push(chunk);
      metadatas.push({
        source: contentSource.source,
        filename: contentSource.filename || 'unknown',
        chunkIndex: documentCounter,
        tutorName: tutorName,
        addedAt: new Date().toISOString(),
        wordCount: chunk.split(' ').length
      });
      ids.push(`${collectionName}_doc_${documentCounter}`);
      documentCounter++;
    }
  }

  // If OpenAI key available, embed client-side to guarantee retrievability in Cloud
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  let payload = { ids, documents, metadatas };
  if (OPENAI_API_KEY) {
    try {
      const embeddings = [];
      const url = 'https://api.openai.com/v1/embeddings';
      const model = 'text-embedding-3-small';
      for (const doc of documents) {
        const resp = await axios.post(
          url,
          { input: doc, model },
          { headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, 'Content-Type': 'application/json' } }
        );
        embeddings.push(resp.data.data[0].embedding);
      }
      payload.embeddings = embeddings;
      console.log(`🧩 Generated ${embeddings.length} embeddings for collection ${collectionName}`);
    } catch (e) {
      console.warn('Embedding generation failed, adding without embeddings:', e.message);
    }
  } else {
    console.log('OPENAI_API_KEY not set; adding documents without embeddings');
  }

  await collection.add(payload);

  console.log(`✅ Stored ${documents.length} docs in ChromaDB: ${collectionName}`);
  return [collectionName];
}

// Enhanced local vector storage with embeddings simulation
async function storeInLocalVector(tutorName, contentArray, collectionName) {
  console.log(`💾 Using enhanced local storage for: ${collectionName}`);
  
  const documents = [];
  let documentCounter = 0;
  
  for (const contentSource of contentArray) {
    console.log(`📄 Processing ${contentSource.source} content: ${contentSource.content.length} chunks`);
    
    for (const chunk of contentSource.content) {
      // Create enhanced document with keyword extraction
      const keywords = extractKeywords(chunk);
      const document = {
        id: `${collectionName}_doc_${documentCounter}`,
        content: chunk,
        keywords: keywords,
        metadata: {
          source: contentSource.source,
          filename: contentSource.filename || 'unknown',
          chunkIndex: documentCounter,
          tutorName,
          addedAt: new Date().toISOString(),
          wordCount: chunk.split(' ').length
        }
      };
      
      documents.push(document);
      documentCounter++;
    }
  }
  
  // Store in enhanced local storage
  vectorStore.set(collectionName, {
    name: collectionName,
    documents: documents,
    metadata: {
      tutorName,
      createdAt: new Date().toISOString(),
      totalDocuments: documents.length,
      storageType: 'local_enhanced'
    }
  });
  
  console.log(`✅ Successfully stored ${documents.length} documents in local vector storage: ${collectionName}`);
  return [collectionName];
}

// Simple keyword extraction for better search
function extractKeywords(text) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should']);
  
  return text.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.has(word))
    .slice(0, 10); // Top 10 keywords
}

// Smart content retrieval with ChromaDB and enhanced fallback
async function getStoredContent(collectionId, query) {
  console.log(`🔍 Querying collection: ${collectionId} with query: "${query.substring(0, 50)}..."`);

  // Try ChromaDB first if connected
  if (isChromaConnected()) {
    try {
      const chromaClient = getChromaClient();
      const collection = await chromaClient.getCollection({ name: collectionId });

      // Generate OpenAI embeddings for the query to match storage embeddings
      const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
      let queryPayload = {
        queryTexts: [query],
        nResults: 3,
        include: ['documents', 'metadatas', 'distances']
      };

      if (OPENAI_API_KEY) {
        try {
          console.log(`🧩 Generating OpenAI embeddings for query: "${query.substring(0, 30)}..."`);
          const url = 'https://api.openai.com/v1/embeddings';
          const model = 'text-embedding-3-small';
          const resp = await axios.post(
            url,
            { input: query, model },
            { headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, 'Content-Type': 'application/json' } }
          );
          const queryEmbedding = resp.data.data[0].embedding;

          // Use embeddings instead of text for query
          queryPayload = {
            queryEmbeddings: [queryEmbedding],
            nResults: 3,
            include: ['documents', 'metadatas', 'distances']
          };
          console.log(`✅ Generated query embedding with ${queryEmbedding.length} dimensions`);
        } catch (embeddingError) {
          console.warn('Query embedding generation failed, using text query:', embeddingError.message);
        }
      }

      const results = await collection.query(queryPayload);

      if (results.documents && results.documents[0] && results.documents[0].length > 0) {
        console.log(`✅ Found ${results.documents[0].length} relevant chunks from ChromaDB`);
        return results.documents[0].join('\n\n');
      }
    } catch (error) {
      console.log(`⚠️ ChromaDB query failed, trying local storage: ${error.message}`);
    }
  }

  // Fallback to enhanced local search
  return getLocalStoredContent(collectionId, query);
}

// Enhanced local content retrieval with keyword matching
function getLocalStoredContent(collectionId, query) {
  const collection = vectorStore.get(collectionId);
  if (!collection) {
    console.log(`❌ Collection not found in local storage: ${collectionId}`);
    return '';
  }
  
  console.log(`💾 Using enhanced local search for: ${collectionId}`);
  const queryKeywords = extractKeywords(query);
  const queryLower = query.toLowerCase();
  
  // Score documents based on multiple factors
  const scoredDocs = collection.documents.map(doc => {
    let score = 0;
    
    // Exact phrase matching (highest score)
    if (doc.content.toLowerCase().includes(queryLower)) {
      score += 100;
    }
    
    // Keyword matching
    const keywordMatches = queryKeywords.filter(keyword => 
      doc.keywords.includes(keyword) || doc.content.toLowerCase().includes(keyword)
    ).length;
    score += keywordMatches * 20;
    
    // Word proximity and frequency
    const words = queryLower.split(/\s+/);
    words.forEach(word => {
      if (word.length > 2) {
        const regex = new RegExp(word, 'gi');
        const matches = (doc.content.match(regex) || []).length;
        score += matches * 5;
      }
    });
    
    return { doc, score };
  });
  
  // Sort by score and get top 3
  const topDocs = scoredDocs
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  
  if (topDocs.length > 0) {
    console.log(`✅ Found ${topDocs.length} relevant chunks from local storage (scores: ${topDocs.map(d => d.score).join(', ')})`);
    return topDocs.map(item => item.doc.content).join('\n\n');
  } else {
    console.log(`⚠️ No relevant content found in local collection: ${collectionId}`);
    return '';
  }
}

// extractVideoId function removed

function splitTextIntoChunks(text, maxLength) {
  const chunks = [];
  const sentences = text.split(/[.!?]+/);
  let currentChunk = '';

  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) continue;

    if (currentChunk.length + trimmedSentence.length + 1 <= maxLength) {
      currentChunk += (currentChunk ? '. ' : '') + trimmedSentence;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk + '.');
      }
      currentChunk = trimmedSentence;
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk + '.');
  }

  return chunks.filter(chunk => chunk.trim().length > 0);
}

module.exports = {
  processPDFContent,
  vectorizeAndStore,
  getStoredContent
};
