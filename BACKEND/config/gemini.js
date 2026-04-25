const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize the Google AI SDK with your API key
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Create a reusable model instance
const getGeminiModel = async () => {
    try {
        // Initialize the model (Gemini-Pro)
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        return model;
    } catch (error) {
        console.error('Error initializing Gemini model:', error);
        throw error;
    }
};

// Helper function to generate content
const generateContent = async (prompt, options = {}) => {
    try {
        const model = await getGeminiModel();
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error('Error generating content with Gemini:', error);
        throw error;
    }
};

// Helper function for chat conversations
const startChat = async () => {
    try {
        const model = await getGeminiModel();
        return model.startChat({
            history: [],
            generationConfig: {
                maxOutputTokens: 2048,
                temperature: 0.9,
                topP: 1,
                topK: 1,
            },
        });
    } catch (error) {
        console.error('Error starting chat with Gemini:', error);
        throw error;
    }
};

module.exports = {
    getGeminiModel,
    generateContent,
    startChat
};
