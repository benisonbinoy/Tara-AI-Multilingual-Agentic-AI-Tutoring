const { CloudClient } = require('chromadb');

let chromaClient = null;

const connectChromaDB = async () => {
  try {
    console.log('🔗 Connecting to ChromaDB Cloud...');

    const apiKey = process.env.CHROMA_API_KEY;
    const tenant = process.env.CHROMA_TENANT;
    const database = process.env.CHROMA_DATABASE;

    if (!apiKey || !tenant || !database) {
      throw new Error('CHROMA_API_KEY, CHROMA_TENANT, and CHROMA_DATABASE are required');
    }

    chromaClient = new CloudClient({ apiKey, tenant, database });

    // Test the connection by listing collections
    const collections = await chromaClient.listCollections();
    console.log(`✅ ChromaDB Cloud connected. Collections: ${collections.length}`);
    return chromaClient;

  } catch (error) {
    console.error('❌ Error connecting to ChromaDB:', error.message);
    console.log('🔄 ChromaDB connection failed - operations will use fallback storage');
    chromaClient = null;
    return null;
  }
};

// Get the current ChromaDB client instance
const getChromaClient = () => {
  return chromaClient;
};

// Check if ChromaDB is connected
const isChromaConnected = () => {
  return chromaClient !== null;
};

// Graceful shutdown
const closeChromaConnection = async () => {
  if (chromaClient) {
    try {
      console.log('🔌 Closing ChromaDB connection...');
      // ChromaDB client doesn't have explicit close method
      chromaClient = null;
      console.log('✅ ChromaDB connection closed');
    } catch (error) {
      console.error('Error closing ChromaDB connection:', error);
    }
  }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
  await closeChromaConnection();
});

process.on('SIGTERM', async () => {
  await closeChromaConnection();
});

module.exports = {
  connectChromaDB,
  getChromaClient,
  isChromaConnected,
  closeChromaConnection
};
