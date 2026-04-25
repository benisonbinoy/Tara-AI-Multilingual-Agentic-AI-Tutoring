const { CloudClient } = require('chromadb');
const dotenv = require('dotenv');

dotenv.config();

const client = new CloudClient({
	apiKey: process.env.CHROMA_API_KEY || 'ck-GHUNEyw9wp84RuhGLjdyEPxyBA8XmDcg26pxuvnJTGYQ',
	tenant: process.env.CHROMA_TENANT || 'adebb2d0-1537-46e7-b36e-49abd33d61f6',
	database: process.env.CHROMA_DATABASE || 'Multi-FYP'
});

// Export a function that creates/returns a collection with a random name each time
function makeRandomName() {
	const prefix = process.env.CHROMA_COLLECTION_NAME || 'cid';
	const suffix = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
	return `${prefix}_${suffix}`;
}

const getCollection = async () => {
	const name = makeRandomName();
	return client.getOrCreateCollection({ name });
};

module.exports = getCollection;