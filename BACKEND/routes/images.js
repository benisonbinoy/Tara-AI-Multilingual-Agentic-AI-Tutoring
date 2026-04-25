const express = require('express');
const axios = require('axios');
const { generateContent } = require('../config/gemini');
const router = express.Router();

// Helper function to generate educational SVG images using Gemini
const generateEducationalImages = async (keywords, context) => {
  console.log(`🤖 Generating educational images with Gemini for: ${keywords.join(', ')}`);

  try {
    // Generate multiple images in parallel
    const imagePromises = keywords.slice(0, 4).map(async (keyword, index) => {
      try {
        const prompt = `Create a detailed SVG diagram for educational content about "${keyword}" in the context of "${context}".

        Generate COMPLETE SVG code that visually represents the concept. For example:
        - For "Pythagorean theorem": Draw a right triangle with labeled sides a, b, c and the equation a² + b² = c²
        - For "circle": Draw a circle with radius, diameter, circumference labels
        - For "algorithm": Create a flowchart with boxes and arrows
        - For "neural network": Draw nodes connected with lines showing layers
        - For "equation": Show mathematical formulas with proper notation
        - For "graph": Create actual charts with axes and data points

        Respond with a JSON object:
        {
          "title": "Clear, descriptive title",
          "svg": "Complete SVG code here - make it 600x450, educational and visually clear",
          "description": "Brief explanation of what the diagram shows"
        }

        The SVG should be:
        - Educational and accurate
        - 600x450 viewBox
        - Use clear colors (#3B82F6, #10B981, #F59E0B, #8B5CF6)
        - Include proper labels and text
        - Visually represent the actual concept, not just decorative shapes`;

        console.log(`🎨 Generating image description for: ${keyword}`);
        const geminiResponse = await generateContent(prompt);

        // Parse the JSON response
        let imageData;
        try {
          // Extract JSON from the response (in case it's wrapped in markdown)
          const jsonMatch = geminiResponse.match(/\{[\s\S]*\}/);
          const jsonString = jsonMatch ? jsonMatch[0] : geminiResponse;
          imageData = JSON.parse(jsonString);
        } catch (parseError) {
          console.error(`❌ Failed to parse Gemini response for ${keyword}:`, parseError);
          // Fallback to a simple structure
          imageData = {
            title: `${keyword.charAt(0).toUpperCase() + keyword.slice(1)} Diagram`,
            svg: generateEducationalSVGFallback(keyword, index),
            description: `Educational diagram about ${keyword}`
          };
        }

        // Use SVG directly from Gemini response or generate from description
        const svg = imageData.svg || generateSVGFromDescription(imageData, keyword);

        return {
          url: `data:image/svg+xml,${encodeURIComponent(svg)}`,
          title: imageData.title || `${keyword} - Educational Diagram`,
          alt: imageData.description || `Educational diagram about ${keyword}`,
          relevance: 1.0 - (index * 0.1),
          source: 'Gemini Generated',
          educationalPoints: imageData.educational_points || []
        };

      } catch (error) {
        console.error(`❌ Error generating image for ${keyword}:`, error);

        // Fallback SVG generation
        return generateFallbackSVG(keyword, index);
      }
    });

    const generatedImages = await Promise.all(imagePromises);
    console.log(`✅ Generated ${generatedImages.length} educational images using Gemini`);

    return generatedImages;

  } catch (error) {
    console.error('❌ Critical error in Gemini image generation:', error);

    // Emergency fallback - generate simple SVGs
    return keywords.slice(0, 4).map((keyword, index) => generateFallbackSVG(keyword, index));
  }
};

// Helper function to generate SVG from Gemini description
const generateSVGFromDescription = (imageData, keyword) => {
  const width = 600;
  const height = 450;

  let svgElements = '';

  if (imageData.elements && Array.isArray(imageData.elements)) {
    svgElements = imageData.elements.map(element => {
      if (element.type === 'shape') {
        switch (element.shape) {
          case 'circle':
            return `<circle ${Object.entries(element.props || {}).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
          case 'rect':
            return `<rect ${Object.entries(element.props || {}).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
          case 'text':
            return `<text ${Object.entries(element.props || {}).map(([k, v]) => `${k}="${v}"`).join(' ')}>${element.text || ''}</text>`;
          case 'line':
            return `<line ${Object.entries(element.props || {}).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
          case 'polygon':
            return `<polygon ${Object.entries(element.props || {}).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
          case 'path':
            return `<path ${Object.entries(element.props || {}).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
          default:
            return '';
        }
      }
      return '';
    }).join('\n    ');
  }

  return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:${imageData.colors?.primary || '#4f46e5'};stop-opacity:0.1"/>
        <stop offset="100%" style="stop-color:${imageData.colors?.secondary || '#1e40af'};stop-opacity:0.2"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg-gradient)"/>
    ${svgElements || `
    <circle cx="200" cy="150" r="60" fill="${imageData.colors?.primary || '#4f46e5'}" opacity="0.8"/>
    <text x="200" y="160" text-anchor="middle" fill="white" font-size="20" font-weight="bold">${keyword.toUpperCase()}</text>
    `}
    <text x="200" y="280" text-anchor="middle" fill="${imageData.colors?.secondary || '#1e40af'}" font-size="14" font-weight="bold">${imageData.title || keyword}</text>
  </svg>`;
};

// Generate educational SVG based on keyword context
const generateEducationalSVGFallback = (keyword, index) => {
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6'];
  const color = colors[index % colors.length];

  const lowerKeyword = keyword.toLowerCase();

  // Generate specific visual diagrams based on keyword
  if (lowerKeyword.includes('triangle') || lowerKeyword.includes('pythagor')) {
    return `<svg width="600" height="450" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
      <rect width="100%" height="100%" fill="#f8fafc"/>
      <polygon points="100,200 300,200 200,80" fill="none" stroke="${color}" stroke-width="3"/>
      <text x="150" y="220" text-anchor="middle" fill="${color}" font-size="16" font-weight="bold">a</text>
      <text x="250" y="220" text-anchor="middle" fill="${color}" font-size="16" font-weight="bold">b</text>
      <text x="150" y="140" text-anchor="middle" fill="${color}" font-size="16" font-weight="bold">c</text>
      <text x="200" y="260" text-anchor="middle" fill="#374151" font-size="18" font-weight="bold">a² + b² = c²</text>
      <circle cx="200" cy="200" r="15" fill="none" stroke="${color}" stroke-width="2"/>
    </svg>`;
  }

  if (lowerKeyword.includes('circle')) {
    return `<svg width="600" height="450" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
      <rect width="100%" height="100%" fill="#f8fafc"/>
      <circle cx="200" cy="150" r="80" fill="none" stroke="${color}" stroke-width="3"/>
      <line x1="200" y1="150" x2="280" y2="150" stroke="${color}" stroke-width="2"/>
      <line x1="120" y1="150" x2="280" y2="150" stroke="${color}" stroke-width="2" stroke-dasharray="5,5"/>
      <text x="240" y="155" fill="${color}" font-size="14" font-weight="bold">r</text>
      <text x="200" y="140" text-anchor="middle" fill="${color}" font-size="14" font-weight="bold">center</text>
      <text x="200" y="260" text-anchor="middle" fill="#374151" font-size="16" font-weight="bold">Circle Properties</text>
    </svg>`;
  }

  if (lowerKeyword.includes('algorithm') || lowerKeyword.includes('flowchart')) {
    return `<svg width="600" height="450" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
      <rect width="100%" height="100%" fill="#f8fafc"/>
      <rect x="150" y="30" width="100" height="40" rx="5" fill="${color}" opacity="0.1" stroke="${color}" stroke-width="2"/>
      <text x="200" y="55" text-anchor="middle" fill="${color}" font-size="12" font-weight="bold">START</text>
      <polygon points="125,100 275,100 250,140 150,140" fill="${color}" opacity="0.1" stroke="${color}" stroke-width="2"/>
      <text x="200" y="125" text-anchor="middle" fill="${color}" font-size="12" font-weight="bold">Decision?</text>
      <rect x="150" y="180" width="100" height="40" rx="5" fill="${color}" opacity="0.1" stroke="${color}" stroke-width="2"/>
      <text x="200" y="205" text-anchor="middle" fill="${color}" font-size="12" font-weight="bold">END</text>
      <line x1="200" y1="70" x2="200" y2="100" stroke="${color}" stroke-width="2" marker-end="url(#arrowhead)"/>
      <line x1="200" y1="140" x2="200" y2="180" stroke="${color}" stroke-width="2" marker-end="url(#arrowhead)"/>
      <defs><marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="${color}"/></marker></defs>
    </svg>`;
  }

  if (lowerKeyword.includes('neural') || lowerKeyword.includes('network') || lowerKeyword.includes('ai')) {
    return `<svg width="600" height="450" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
      <rect width="100%" height="100%" fill="#f8fafc"/>
      <circle cx="80" cy="100" r="15" fill="${color}" opacity="0.8"/>
      <circle cx="80" cy="150" r="15" fill="${color}" opacity="0.8"/>
      <circle cx="80" cy="200" r="15" fill="${color}" opacity="0.8"/>
      <circle cx="200" cy="120" r="15" fill="${color}" opacity="0.8"/>
      <circle cx="200" cy="180" r="15" fill="${color}" opacity="0.8"/>
      <circle cx="320" cy="150" r="15" fill="${color}" opacity="0.8"/>
      <line x1="95" y1="100" x2="185" y2="120" stroke="${color}" stroke-width="2" opacity="0.6"/>
      <line x1="95" y1="150" x2="185" y2="120" stroke="${color}" stroke-width="2" opacity="0.6"/>
      <line x1="95" y1="200" x2="185" y2="180" stroke="${color}" stroke-width="2" opacity="0.6"/>
      <line x1="215" y1="120" x2="305" y2="150" stroke="${color}" stroke-width="2" opacity="0.6"/>
      <line x1="215" y1="180" x2="305" y2="150" stroke="${color}" stroke-width="2" opacity="0.6"/>
      <text x="80" y="50" text-anchor="middle" fill="${color}" font-size="12" font-weight="bold">Input</text>
      <text x="200" y="50" text-anchor="middle" fill="${color}" font-size="12" font-weight="bold">Hidden</text>
      <text x="320" y="50" text-anchor="middle" fill="${color}" font-size="12" font-weight="bold">Output</text>
    </svg>`;
  }

  // Generic educational diagram
  return `<svg width="600" height="450" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
    <rect width="100%" height="100%" fill="#f8fafc"/>
    <rect x="150" y="100" width="100" height="60" rx="10" fill="${color}" opacity="0.1" stroke="${color}" stroke-width="3"/>
    <text x="200" y="135" text-anchor="middle" fill="${color}" font-size="16" font-weight="bold">${keyword}</text>
    <circle cx="100" cy="130" r="20" fill="${color}" opacity="0.2"/>
    <circle cx="300" cy="130" r="20" fill="${color}" opacity="0.2"/>
    <line x1="120" y1="130" x2="150" y2="130" stroke="${color}" stroke-width="2"/>
    <line x1="250" y1="130" x2="280" y2="130" stroke="${color}" stroke-width="2"/>
    <text x="200" y="230" text-anchor="middle" fill="#374151" font-size="14" font-weight="bold">Educational Concept</text>
  </svg>`;
};

// Helper function to generate fallback SVG (wrapper for compatibility)
const generateFallbackSVG = (keyword, index) => {
  const svg = generateEducationalSVGFallback(keyword, index);
  return {
    url: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    title: `${keyword.charAt(0).toUpperCase() + keyword.slice(1)} - Educational Diagram`,
    alt: `Educational diagram about ${keyword}`,
    relevance: 1.0 - (index * 0.1),
    source: 'SVG Fallback'
  };
};

// Enhanced searchImages function with educational content generation
const searchImages = async (keywords, context = '') => {
  console.log(`🔍 Searching educational images for: ${keywords.join(', ')}`);

  try {
    // Generate educational SVG images using Gemini
    const educationalImages = await generateEducationalImages(keywords, context);

    // If Gemini generation fails or returns few results, supplement with fallback SVGs
    const minImages = 4;
    const finalImages = [...educationalImages];

    if (finalImages.length < minImages) {
      console.log(`📝 Generating ${minImages - finalImages.length} fallback SVG images`);

      for (let i = finalImages.length; i < minImages; i++) {
        const keyword = keywords[i % keywords.length] || `concept-${i + 1}`;
        const fallbackImage = generateFallbackSVG(keyword, i);
        finalImages.push(fallbackImage);
      }
    }

    // Add educational metadata to all images
    return finalImages.map((image, index) => ({
      ...image,
      id: `edu-img-${Date.now()}-${index}`,
      category: 'educational',
      isGenerated: true,
      educationalValue: true,
      suggestedUse: 'diagram, illustration, or visual aid for learning'
    }));

  } catch (error) {
    console.error('❌ Error in searchImages:', error);

    // Fallback: generate simple SVG images for all keywords
    console.log('🔄 Falling back to simple SVG generation');
    return keywords.map((keyword, index) => generateFallbackSVG(keyword, index));
  }
};

// POST /api/images/search
router.post('/search', async (req, res) => {
  try {
    const { keywords, context } = req.body;

    console.log('🔍 Image search request:', { keywords, context });

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Keywords array is required'
      });
    }

    // Search for images
    const images = await searchImages(keywords, context);

    // Sort by relevance and limit results
    const sortedImages = images
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, 8);

    console.log(`🎉 Returning ${sortedImages.length} images`);

    res.json({
      success: true,
      images: sortedImages,
      total: sortedImages.length,
      keywords: keywords
    });

  } catch (error) {
    console.error('💥 Error in image search:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error during image search',
      error: error.message
    });
  }
});

// GET /api/images/test
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Images API is working',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;