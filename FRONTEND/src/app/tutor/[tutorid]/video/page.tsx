'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { IconMicrophone, IconMicrophoneOff, IconSettings, IconMenu2, IconX, IconSend } from '@tabler/icons-react';

interface ContextImage {
  url: string;
  alt: string;
  relevance: number;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export default function VideoPage() {
  const routeParams = useParams();
  const tutorId = (routeParams?.tutorid as string) || '';
  const [isListening, setIsListening] = useState(false);
  const [isAvatarSpeaking, setIsAvatarSpeaking] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [contextImages, setContextImages] = useState<ContextImage[]>([]);
  const [avatarImage, setAvatarImage] = useState('/assets/Tara Looping.gif');
  const [staticAvatarImage, setStaticAvatarImage] = useState(() => {
    // Create a static version using CSS to pause the GIF animation
    return '/assets/Tara Looping.gif';
  });
  const [conversation, setConversation] = useState<Message[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showChatHistory, setShowChatHistory] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const speechRecognitionRef = useRef<any>(null);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      speechRecognitionRef.current = new SpeechRecognition();
      speechRecognitionRef.current.continuous = false;
      speechRecognitionRef.current.interimResults = true;
      speechRecognitionRef.current.lang = 'en-US';
      speechRecognitionRef.current.maxAlternatives = 1;

      speechRecognitionRef.current.onresult = (event: any) => {
        // Don't process if AI is currently speaking
        if (isAvatarSpeaking || isProcessing) {
          console.log('Ignoring speech input - AI is speaking or processing');
          return;
        }

        let transcript = '';
        let isFinal = false;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          transcript += result[0].transcript;
          if (result.isFinal) {
            isFinal = true;
          }
        }

        setCurrentTranscript(transcript);
        console.log('Speech recognition transcript:', transcript, 'isFinal:', isFinal);

        // If final result and has meaningful content, process with Gemini
        if (isFinal && transcript.trim().length > 2) {
          console.log('Processing final transcript:', transcript);
          setIsListening(false);
          processUserInput(transcript.trim());
          setCurrentTranscript('');
        }
      };

      speechRecognitionRef.current.onstart = () => {
        console.log('Speech recognition started');
        setIsListening(true);
      };

      speechRecognitionRef.current.onend = () => {
        console.log('Speech recognition ended');
        setIsListening(false);
      };

      speechRecognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error, event);
        setIsListening(false);

        // Handle specific errors
        switch (event.error) {
          case 'no-speech':
            console.log('No speech detected');
            break;
          case 'audio-capture':
            console.error('Microphone access denied or unavailable');
            break;
          case 'not-allowed':
            console.error('Microphone permission denied');
            break;
          case 'network':
            console.error('Network error during speech recognition');
            break;
          default:
            console.error('Unknown speech recognition error:', event.error);
        }
      };

      speechRecognitionRef.current.onsoundstart = () => {
        console.log('Sound detected');
      };

      speechRecognitionRef.current.onsoundend = () => {
        console.log('Sound ended');
      };

      speechRecognitionRef.current.onspeechstart = () => {
        console.log('Speech started');
      };

      speechRecognitionRef.current.onspeechend = () => {
        console.log('Speech ended');
      };
    } else {
      console.error('Speech recognition not supported in this browser');
    }
  }, [isAvatarSpeaking, isProcessing]);

  const startListening = async () => {
    // Don't start listening if AI is speaking or processing
    if (speechRecognitionRef.current && !isProcessing && !isAvatarSpeaking && !isListening) {
      try {
        // Check microphone permissions first
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            // Close the stream immediately after checking permissions
            stream.getTracks().forEach(track => track.stop());
            console.log('Microphone access granted');
          } catch (permissionError) {
            console.error('Microphone permission denied:', permissionError);
            alert('Microphone access is required for voice interaction. Please allow microphone access and try again.');
            return;
          }
        }

        setIsListening(true);
        speechRecognitionRef.current.start();
        console.log('Starting speech recognition...');
      } catch (error) {
        console.error('Error starting speech recognition:', error);
        setIsListening(false);
      }
    } else {
      console.log('Cannot start listening:', {
        hasRecognition: !!speechRecognitionRef.current,
        isProcessing,
        isAvatarSpeaking,
        isListening
      });
    }
  };

  const stopListening = () => {
    if (speechRecognitionRef.current) {
      setIsListening(false);
      speechRecognitionRef.current.stop();
    }
  };

  const processUserInput = async (userInput: string) => {
    if (!userInput.trim() || isProcessing) return;

    try {
      setIsProcessing(true);

      // Add user message to conversation
      const userMessage: Message = {
        role: 'user',
        content: userInput,
        timestamp: new Date()
      };
      setConversation(prev => [...prev, userMessage]);

      // Call Gemini API
      const response = await callGeminiAPI(userInput);

      // Add assistant response to conversation
      const assistantMessage: Message = {
        role: 'assistant',
        content: response.text,
        timestamp: new Date()
      };
      setConversation(prev => [...prev, assistantMessage]);

      // Start speaking immediately (async - don't wait)
      const speakPromise = speakText(response.text);

      // Generate images in parallel while speaking
      const combinedContext = `${userInput} ${response.text}`;
      const imagePromise = fetchContextImages(combinedContext);

      // Wait for both to complete (but speech starts first)
      await Promise.all([speakPromise, imagePromise]);

    } catch (error) {
      console.error('Error processing user input:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const callGeminiAPI = async (input: string) => {
    try {
      // Use your existing Gemini endpoint
      const response = await fetch(`${API_BASE_URL}/gemini/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: input,
          language: 'en-US',
          context: `You are an AI video tutor. Provide helpful, educational responses. Keep responses concise but informative.`
        })
      });

      const result = await response.json();

      if (response.ok && result.response) {
        return {
          text: result.response,
          duration: 3000
        };
      } else {
        throw new Error(result.error || 'Failed to get response from Gemini');
      }
    } catch (error) {
      console.error('Gemini API Error:', error);
      return {
        text: `I understand you're asking about: ${input}. Let me help you with that...`,
        duration: 3000
      };
    }
  };

  const fetchContextImages = async (context: string) => {
    try {
      // First priority: Use enhanced educational SVG generation with actual visual diagrams
      try {
        console.log('🎨 Trying enhanced educational image generation...');

        // Extract keywords for educational diagram generation
        const keywords = extractKeywords(context);
        if (keywords.length > 0) {
          const backendResponse = await fetch(`${API_BASE_URL}/images/search`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              keywords: keywords.slice(0, 4),
              context: context
            })
          });

          if (backendResponse.ok) {
            const backendData = await backendResponse.json();
            console.log('✅ Enhanced educational images response:', backendData);

            if (backendData.success && backendData.images && backendData.images.length > 0) {
              const enhancedImages: ContextImage[] = backendData.images.map((img: any) => ({
                url: img.url,
                alt: img.alt || img.title || 'Educational diagram',
                relevance: img.relevance || 1,
                source: img.source || 'Enhanced Educational'
              }));
              setContextImages(enhancedImages);
              console.log(`🎉 Successfully loaded ${enhancedImages.length} enhanced educational diagrams!`);
              return; // Success - use these enhanced visuals
            }
          }
        }
      } catch (e) {
        console.log('enhanced educational images failed, trying fallback:', e);
      }

      // Second priority: Use Gemini 2.5 to generate structured image cards as text-based SVG
      try {
        const resp = await fetch(`${API_BASE_URL}/gemini/image-cards`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: context, tutorId })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.success && Array.isArray(data.cards)) {
            const imgs: ContextImage[] = data.cards.slice(0, 4).map((card: any, i: number) => {
              const url = buildSVGCard({
                title: String(card.title || 'Topic'),
                summary: String(card.summary || ''),
                color: String(card.color || '#4F46E5'),
                keywords: Array.isArray(card.keywords) ? card.keywords : []
              });
              return {
                url,
                alt: `${card.title || 'Topic'} — ${card.summary || ''}`,
                relevance: 1 - i * 0.05
              };
            });
            setContextImages(imgs);
            console.log(`📝 Used text-based SVG cards as fallback`);
            return; // Use text-based cards if enhanced diagrams fail
          }
        }
      } catch (e) {
        console.log('image-cards generation failed, will use legacy fallback:', e);
      }

      // Third priority: Legacy fallback system
      const keywords = extractKeywords(context);
      console.log('🔍 Searching for images with keywords:', keywords);

      if (keywords.length === 0) {
        console.log('❌ No keywords found, skipping image fetch');
        return;
      }

      // Show loading state
      setContextImages([]);

      const allImages: ContextImage[] = [];

      // Try backend Google Images search first
      try {
        console.log('🌐 Trying backend Google Images search...');

        const backendResponse = await fetch(`${API_BASE_URL}/images/search`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            keywords: keywords.slice(0, 3),
            context: context
          })
        });

        if (backendResponse.ok) {
          const backendData = await backendResponse.json();
          console.log('✅ Backend images response:', backendData);

          if (backendData.success && backendData.images && backendData.images.length > 0) {
            const backendImages = backendData.images.map((img: any) => ({
              url: img.url,
              alt: img.alt || img.title || 'Educational content',
              relevance: img.relevance || 1,
              source: 'Backend'
            }));
            allImages.push(...backendImages);
            console.log(`🎉 Added ${backendImages.length} backend images`);
          }
        } else {
          console.log('⚠️ Backend image search not available, using fallbacks');
        }
      } catch (backendError) {
        console.log('📡 Backend image search failed, using alternatives:', backendError);
      }

      // If backend fails, use working alternatives
      if (allImages.length === 0) {
        console.log('🔄 Using alternative image sources...');

        for (const keyword of keywords.slice(0, 3)) {
          // Use Lorem Picsum as a reliable source
          const randomId = Math.floor(Math.random() * 1000) + 100;
          const picsumImages = [
            {
              url: `https://picsum.photos/id/${randomId}/400/300`,
              alt: `${keyword} educational content`,
              relevance: calculateRelevance(keyword, context),
              source: 'Picsum'
            }
          ];
          allImages.push(...picsumImages);

          // Also add some educational themed images
          const educationalImages = [
            {
              url: `https://images.unsplash.com/photo-1581092795442-77dc3d0a5ad1?w=400&h=300&fit=crop&crop=center`,
              alt: `${keyword} learning`,
              relevance: calculateRelevance(keyword, context),
              source: 'Unsplash'
            }
          ];
          allImages.push(...educationalImages);
        }

        console.log(`📚 Added ${allImages.length} alternative images`);
      }

      // If still no images, use educational placeholders that always work
      if (allImages.length === 0) {
        console.log('🎨 Creating educational placeholders...');
        const fallbackImages = keywords.slice(0, 4).map((keyword, index) => {
          const colorScheme = getColorForKeyword(keyword);
          return {
            url: `data:image/svg+xml,${encodeURIComponent(`
              <svg width="600" height="450" xmlns="http://www.w3.org/2000/svg">
                <rect width="600" height="450" fill="#${colorScheme.split('/')[0]}"/>
                <text x="300" y="225" text-anchor="middle" fill="#${colorScheme.split('/')[1]}" font-family="Arial, sans-serif" font-size="32" font-weight="bold">
                  ${keyword.charAt(0).toUpperCase() + keyword.slice(1)}
                </text>
                <circle cx="150" cy="120" r="40" fill="#${colorScheme.split('/')[1]}" opacity="0.3"/>
                <circle cx="450" cy="330" r="35" fill="#${colorScheme.split('/')[1]}" opacity="0.2"/>
              </svg>
            `)}`,
            alt: keyword,
            relevance: 1 - (index * 0.1),
            source: 'SVG Placeholder'
          };
        });
        allImages.push(...fallbackImages);
        console.log(`🎨 Created ${fallbackImages.length} SVG placeholders`);
      }

      // Display the images
      if (allImages.length > 0) {
        const sortedImages = allImages
          .sort((a, b) => b.relevance - a.relevance)
          .slice(0, 8);

        setContextImages(sortedImages);
        console.log(`🎉 Successfully loaded ${sortedImages.length} images from various sources!`);
      }

    } catch (error) {
      console.error('💥 Critical error in fetchContextImages:', error);

      // Emergency SVG fallback that will always work
      setContextImages([
        {
          url: `data:image/svg+xml,${encodeURIComponent(`
            <svg width="600" height="450" xmlns="http://www.w3.org/2000/svg">
              <rect width="600" height="450" fill="#4f46e5"/>
              <text x="300" y="225" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="28" font-weight="bold">
                📚 Learning
              </text>
              <circle cx="300" cy="150" r="60" fill="white" opacity="0.2"/>
            </svg>
          `)}`,
          alt: 'Learning in progress',
          relevance: 1,
          source: 'Emergency SVG'
        }
      ]);
    }
  };

  const calculateRelevance = (keyword: string, context: string): number => {
    // Calculate how relevant this keyword is to the context
    const contextLower = context.toLowerCase();
    const keywordLower = keyword.toLowerCase();

    // Count occurrences of keyword in context
    const occurrences = (contextLower.match(new RegExp(keywordLower, 'g')) || []).length;

    // Base relevance on occurrences and keyword importance
    const baseRelevance = Math.min(occurrences * 0.3, 1);

    // Add randomness for variety
    return Math.max(0.3, baseRelevance + (Math.random() * 0.3));
  };

  const getColorForKeyword = (keyword: string): string => {
    // Generate colors based on keyword themes
    const colors = {
      'science': 'e3f2fd/1976d2',
      'math': 'f3e5f5/7b1fa2',
      'history': 'fff3e0/f57c00',
      'language': 'e8f5e8/388e3c',
      'art': 'fce4ec/c2185b',
      'technology': '263238/ffffff',
      'biology': 'e0f2f1/00695c',
      'physics': 'e8eaf6/3f51b5',
      'chemistry': 'fff8e1/ff8f00',
      'geography': 'e1f5fe/0277bd'
    };

    const keywordLower = keyword.toLowerCase();
    for (const [theme, color] of Object.entries(colors)) {
      if (keywordLower.includes(theme)) {
        return color;
      }
    }

    // Default color scheme
    return 'f5f5f5/757575';
  };

  // --- Local SVG card rendering helpers (for Gemini image-cards) ---
  function escapeXml(s: string) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function wrapText(text: string, max = 36) {
    const words = (text || '').split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      if (!w) continue;
      if ((current + ' ' + w).trim().length > max) {
        if (current) lines.push(current);
        current = w;
      } else {
        current = (current ? current + ' ' : '') + w;
      }
      if (lines.length >= 5) break;
    }
    if (current) lines.push(current);
    return lines.slice(0, 5);
  }

  function pickColors(primary: string): [string, string] {
    const safe = /^#?[0-9a-fA-F]{6}$/.test(primary) ? (primary.startsWith('#') ? primary : '#' + primary) : '#4F46E5';
    const fg = '#FFFFFF';
    return [safe, fg];
  }

  function shade(hex: string, percent: number) {
    const h = (hex || '#4F46E5').replace('#','');
    const num = parseInt(h,16);
    let r = (num >> 16) + Math.round(255 * percent/100);
    let g = ((num >> 8) & 0x00FF) + Math.round(255 * percent/100);
    let b = (num & 0x0000FF) + Math.round(255 * percent/100);
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    const toHex = (v:number) => v.toString(16).padStart(2,'0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function buildSVGCard({ title, summary, color, keywords }: { title: string; summary: string; color: string; keywords: string[] }) {
    const W = 480, H = 360, P = 22;
    const titleLines = wrapText(title, 26);
    const summaryLines = wrapText(summary, 44);
    const [bg, fg] = pickColors(color);
    let y = P + 26;
    const titleSvg = titleLines.map((line, i) => {
      const yy = y + i * 26;
      return `<text x=\"${P}\" y=\"${yy}\" font-weight=\"700\" font-size=\"20\" fill=\"${fg}\">${escapeXml(line)}</text>`;
    }).join('');
    y += titleLines.length * 26 + 10;
    const summarySvg = summaryLines.map((line, i) => {
      const yy = y + i * 22;
      return `<text x=\"${P}\" y=\"${yy}\" font-size=\"16\" fill=\"${fg}\" opacity=\"0.9\">${escapeXml(line)}</text>`;
    }).join('');
    const chips = (keywords || []).slice(0,3).map((k, i) => {
      const chipY = H - P - 28;
      const x = P + i * 150;
      const label = escapeXml(k);
      return `<g><rect x=\"${x}\" y=\"${chipY}\" rx=\"14\" ry=\"14\" width=\"140\" height=\"28\" fill=\"${fg}\" opacity=\"0.15\"/><text x=\"${x+12}\" y=\"${chipY+19}\" font-size=\"14\" fill=\"${fg}\">${label}</text></g>`;
    }).join('');
    const svg = `<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<svg width=\"${W}\" height=\"${H}\" viewBox=\"0 0 ${W} ${H}\" xmlns=\"http://www.w3.org/2000/svg\">\n  <defs>\n    <linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"${shade(bg, -10)}\"/>\n      <stop offset=\"100%\" stop-color=\"${shade(bg, 10)}\"/>\n    </linearGradient>\n  </defs>\n  <rect width=\"${W}\" height=\"${H}\" rx=\"14\" fill=\"url(#g)\"/>\n  <circle cx=\"60\" cy=\"60\" r=\"36\" fill=\"${fg}\" opacity=\"0.12\"/>\n  <circle cx=\"${W-70}\" cy=\"${H-80}\" r=\"46\" fill=\"${fg}\" opacity=\"0.12\"/>\n  ${titleSvg}\n  ${summarySvg}\n  ${chips}\n</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  const extractKeywords = (text: string): string[] => {
    // Enhanced keyword extraction with better educational term detection
    const stopWords = new Set([
      'this', 'that', 'with', 'have', 'will', 'from', 'they', 'been', 'said',
      'each', 'which', 'their', 'what', 'when', 'where', 'would', 'could',
      'should', 'hello', 'well', 'thank', 'thanks', 'good', 'great', 'fine',
      'nice', 'help', 'please', 'doing', 'today', 'always', 'ready', 'asking',
      'happy', 'hear', 'fantastic', 'eager', 'know', 'need', 'want', 'about',
      'tell', 'teach', 'explain', 'understand'
    ]);

    // Extract words and clean them
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 2) // Allow shorter educational terms
      .filter(word => !stopWords.has(word))
      .filter(word => !/^(am|is|are|was|were|do|does|did|can|will|shall|should|would|could|may|might)$/.test(word));

    // Enhanced educational/academic keywords with broader coverage
    const priorityKeywords = [
      // Math & Geometry
      'triangle', 'triangles', 'geometry', 'mathematics', 'math', 'algebra', 'calculus',
      'square', 'circle', 'rectangle', 'polygon', 'angle', 'angles', 'shape', 'shapes',
      'equation', 'formula', 'theorem', 'proof',

      // Sciences
      'science', 'biology', 'chemistry', 'physics', 'anatomy', 'molecule', 'atom',
      'planet', 'solar', 'system', 'gravity', 'energy', 'force', 'motion',

      // Other subjects
      'history', 'literature', 'geography', 'economics', 'philosophy', 'psychology',
      'computer', 'programming', 'technology', 'engineering', 'medicine',
      'language', 'grammar', 'writing', 'reading',

      // Learning terms
      'learn', 'study', 'education', 'research', 'analysis', 'theory',
      'concept', 'principle', 'method', 'technique', 'process', 'system',
      'lesson', 'tutorial', 'practice', 'exercise', 'problem', 'solution'
    ];

    // Specific subject mappings for better image search
    const subjectMappings = new Map([
      ['triangles', 'triangle geometry mathematics'],
      ['triangle', 'triangle geometry mathematics'],
      ['geometry', 'geometric shapes mathematics'],
      ['math', 'mathematics numbers equations'],
      ['mathematics', 'mathematics numbers formulas'],
      ['algebra', 'algebra mathematics equations'],
      ['biology', 'biology science nature animals'],
      ['chemistry', 'chemistry science laboratory molecules'],
      ['physics', 'physics science experiments motion'],
      ['history', 'history ancient civilization timeline'],
      ['geography', 'geography world map countries'],
      ['programming', 'programming computer code technology']
    ]);

    // Score words based on importance
    const wordScores = new Map<string, number>();

    words.forEach(word => {
      let score = 1;

      // Priority keywords get much higher scores
      if (priorityKeywords.some(priority => word.includes(priority) || priority.includes(word))) {
        score += 5;
      }

      // Exact matches get highest priority
      if (priorityKeywords.includes(word)) {
        score += 10;
      }

      // Subject-specific terms get extra boost
      if (subjectMappings.has(word)) {
        score += 8;
      }

      // Longer words generally more important
      if (word.length > 6) {
        score += 1;
      }

      // Count frequency
      const currentScore = wordScores.get(word) || 0;
      wordScores.set(word, currentScore + score);
    });

    // Sort by score and return top keywords
    const sortedWords = Array.from(wordScores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([word]) => word)
      .slice(0, 5);

    // Expand keywords using subject mappings
    const expandedKeywords: string[] = [];
    sortedWords.forEach(word => {
      expandedKeywords.push(word);
      if (subjectMappings.has(word)) {
        const mappedTerms = subjectMappings.get(word)!.split(' ');
        expandedKeywords.push(...mappedTerms.slice(0, 2)); // Add first 2 mapped terms
      }
    });

    const finalKeywords = [...new Set(expandedKeywords)].slice(0, 6);

    console.log('Original text:', text);
    console.log('Extracted keywords:', finalKeywords);
    console.log('Top word scores:', Array.from(wordScores.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10));

    return finalKeywords.length > 0 ? finalKeywords : ['learning', 'education', 'knowledge'];
  };

  // Language detection function
  const detectLanguage = (text: string): string => {
    // Malayalam script detection
    if (/[\u0D00-\u0D7F]/.test(text)) {
      return 'ml-IN'; // Malayalam
    }
    // Hindi script detection
    if (/[\u0900-\u097F]/.test(text)) {
      return 'hi-IN'; // Hindi
    }
    // Tamil script detection
    if (/[\u0B80-\u0BFF]/.test(text)) {
      return 'ta-IN'; // Tamil
    }
    // Bengali script detection
    if (/[\u0980-\u09FF]/.test(text)) {
      return 'bn-IN'; // Bengali
    }
    // Default to English
    return 'en-US';
  };

  const speakText = (text: string) => {
    return new Promise<void>((resolve) => {
      if ('speechSynthesis' in window) {
        // Stop any ongoing speech recognition before speaking
        if (speechRecognitionRef.current && isListening) {
          stopListening();
        }

        // Cancel any existing speech
        window.speechSynthesis.cancel();

        // Wait a moment to ensure cancellation is complete
        setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.rate = 0.85; // Slightly slower for better clarity
          utterance.pitch = 1.1; // Slightly higher pitch for friendlier tone
          utterance.volume = 1;

          // Detect language from text
          const detectedLang = detectLanguage(text);
          utterance.lang = detectedLang;
          console.log('Detected language:', detectedLang, 'for text:', text.substring(0, 50));

          const setVoiceAndSpeak = () => {
            const voices = window.speechSynthesis.getVoices();
            console.log('Available voices:', voices.map(v => `${v.name} (${v.lang})`));

            const femaleKeywords = ['female','veena','heera','priya','neerja','swara','asha','ananya','divya','lakshmi','kajal','riya','sangeeta','sunita','tanya','natasha','aparna','anjali','isha','kavita','pooja','rani','shreya','trisha','samantha','zira','karen','susan','hazel','tessa','moira','fiona','alex','allison','ava','emma','olivia','sophia','isabella','mia','charlotte','amelia','harper','evelyn','abigail','emily','ella','elizabeth','camila','luna','sofia','avery','mila','aria','scarlett','penelope','layla','chloe','victoria','madison','eleanor','catherine','kate','serena','helen','mary','anna','linda','barbara','jennifer','maria','lisa','nancy','betty','sandra','donna','carol','ruth','sharon','michelle','laura','sarah','kimberly','deborah','dorothy','amy','angela','brenda','emma','margaret','samantha','zara','lara','kate','lily','rose','grace','alice','nina','claire','joy','hope','faith','belle','gina','eva','ruby','iris','jade','pearl','sage','dawn','ivy','may','june','april','autumn','summer','winter','crystal','diamond','star','luna','nova','aurora','celeste','sky','rain','sunny','breeze','ocean','river','willow','daisy','violet','lily','rose','jasmine','lotus','poppy','tulip','orchid','magnolia'];
            const isFemaleName = (name: string) => femaleKeywords.some(k => name.toLowerCase().includes(k));
            const isFemaleVoice = (voice: SpeechSynthesisVoice) => {
              const nameLower = voice.name.toLowerCase();

              // First check for explicitly male voices to exclude
              const isMale = nameLower.includes('male') ||
                            nameLower.includes('man') ||
                            nameLower.includes('boy') ||
                            nameLower.includes('masculine') ||
                            nameLower.includes('aaron') ||
                            nameLower.includes('albert') ||
                            nameLower.includes('arthur') ||
                            nameLower.includes('daniel') ||
                            nameLower.includes('eddy') ||
                            nameLower.includes('fred') ||
                            nameLower.includes('gordon') ||
                            nameLower.includes('grandpa') ||
                            nameLower.includes('hattori') ||
                            nameLower.includes('jacques') ||
                            nameLower.includes('junior') ||
                            nameLower.includes('majed') ||
                            nameLower.includes('martin') ||
                            nameLower.includes('rishi');

              if (isMale) {
                console.log(`❌ Excluding male voice: "${voice.name}"`);
                return false;
              }

              // Then check for female voices
              const isFemale = isFemaleName(nameLower) ||
                     nameLower.includes('female') ||
                     nameLower.includes('woman') ||
                     nameLower.includes('lady') ||
                     nameLower.includes('girl') ||
                     nameLower.includes('alice') ||
                     nameLower.includes('alva') ||
                     nameLower.includes('amélie') ||
                     nameLower.includes('amira') ||
                     nameLower.includes('anna') ||
                     nameLower.includes('catherine') ||
                     nameLower.includes('carmit') ||
                     nameLower.includes('damayanti') ||
                     nameLower.includes('daria') ||
                     nameLower.includes('ellen') ||
                     nameLower.includes('flo') ||
                     nameLower.includes('grandma') ||
                     nameLower.includes('helena') ||
                     nameLower.includes('ioana') ||
                     nameLower.includes('joana') ||
                     nameLower.includes('kanya') ||
                     nameLower.includes('karen') ||
                     nameLower.includes('kathy') ||
                     nameLower.includes('kyoko') ||
                     nameLower.includes('lana') ||
                     nameLower.includes('laura') ||
                     nameLower.includes('lekha') ||
                     nameLower.includes('lesya') ||
                     nameLower.includes('li-mu') ||
                     nameLower.includes('linh') ||
                     nameLower.includes('luciana') ||
                     nameLower.includes('marie') ||
                     nameLower.includes('martha') ||
                     nameLower.includes('meijia');

              // Additional debug logging for video mode
              if (detectedLang === 'en-US' || detectedLang === 'en-us') {
                console.log(`🔍 Voice check: "${voice.name}" (${voice.lang}) - Female: ${isFemale}`);
              }

              return isFemale;
            };

            // Filter to only female voices from the start
            const femaleVoices = voices.filter(isFemaleVoice);
            console.log('Available female voices:', femaleVoices.map(v => `${v.name} (${v.lang})`));

            // Get the base language code (e.g., 'en' from 'en-US', 'ml' from 'ml-IN')
            const baseLang = detectedLang.split('-')[0];
            const targetLang = detectedLang.toLowerCase();

            // Chrome-specific voice prioritization for consistent female voices
            const isChrome = /Chrome/.test(navigator.userAgent) && !/Edg/.test(navigator.userAgent);
            console.log(`🌐 Browser: ${isChrome ? 'Chrome' : 'Other'}, Language: ${detectedLang}`);

            const preferredVoice = (
              // First priority: Google UK English Female (en-GB) as specifically requested
              femaleVoices.find(v => v.name === 'Google UK English Female' && v.lang === 'en-GB') ||
              femaleVoices.find(v => v.name.includes('Google UK English Female')) ||
              femaleVoices.find(v => v.name.includes('UK English Female')) ||

              // Second priority: Other Google female voices
              femaleVoices.find(v => v.name.includes('Google') && v.name.includes('Female')) ||

              // Third priority: Alice voice (previous top priority)
              femaleVoices.find(v => v.name.includes('Alice')) ||

              // Fourth priority: System-specific known female voices
              femaleVoices.find(v => v.name.includes('Kathy')) ||              // Kathy (en-US)
              femaleVoices.find(v => v.name.includes('Catherine')) ||          // Catherine (en-AU)
              femaleVoices.find(v => v.name.includes('Karen')) ||              // Karen (en-AU)
              femaleVoices.find(v => v.name.includes('Martha')) ||             // Martha (en-GB)
              femaleVoices.find(v => v.name.includes('Flo') && v.lang.includes('en')) ||  // Flo (English variants)
              femaleVoices.find(v => v.name.includes('Grandma') && v.lang.includes('en')) ||  // Grandma (English variants)

              // Fifth priority: Other quality female voices
              femaleVoices.find(v => v.name.includes('Anna')) ||               // Anna (de-DE)
              femaleVoices.find(v => v.name.includes('Marie')) ||              // Marie (fr-FR)
              femaleVoices.find(v => v.name.includes('Helena')) ||             // Helena (de-DE)
              femaleVoices.find(v => v.name.includes('Laura')) ||              // Laura (sk-SK)

              // Sixth priority: Exact language match with any female voice
              femaleVoices.find(v => v.lang.toLowerCase() === targetLang) ||

              // Seventh priority: Base language match with female voice
              femaleVoices.find(v => v.lang.toLowerCase().startsWith(baseLang + '-')) ||

              // Final fallback to first female voice available (ANY LANGUAGE)
              femaleVoices[0]
            );

            // If no female voice found, explicitly warn and don't set any voice (let browser use default)
            if (!preferredVoice && femaleVoices.length === 0) {
              console.warn(`❌ NO FEMALE VOICES AVAILABLE for ${detectedLang}! Refusing to use male voice.`);
              console.log('Available voices:', voices.map(v => `${v.name} (${v.lang})`));
            }

            if (preferredVoice) {
              utterance.voice = preferredVoice;
              utterance.lang = preferredVoice.lang;
              console.log(`Selected voice for ${detectedLang}:`, `${preferredVoice.name} (${preferredVoice.lang})`);
            } else {
              console.warn(`No suitable voice found for ${detectedLang}! Using browser default.`);
              // If no suitable voice is available, we still proceed but log a warning
              // The browser will use its default voice with the detected language
            }

            utterance.onstart = () => {
              console.log('Speech started');
              setIsAvatarSpeaking(true);
            };

            utterance.onend = () => {
              console.log('Speech ended');
              setIsAvatarSpeaking(false);
              resolve();
            };

            utterance.onerror = (event) => {
              console.error('Speech error:', event);
              setIsAvatarSpeaking(false);
              resolve();
            };

            utterance.onpause = () => {
              console.log('Speech paused');
            };

            utterance.onresume = () => {
              console.log('Speech resumed');
            };

            try {
              window.speechSynthesis.speak(utterance);
              console.log('Speech synthesis started for:', text.substring(0, 50) + '...');
            } catch (error) {
              console.error('Error starting speech synthesis:', error);
              setIsAvatarSpeaking(false);
              resolve();
            }
          };

          const voices = window.speechSynthesis.getVoices();
          if (voices.length > 0) {
            setVoiceAndSpeak();
          } else {
            // Wait for voices to be loaded
            let voiceLoadAttempts = 0;
            const maxVoiceLoadAttempts = 10;

            const loadVoices = () => {
              voiceLoadAttempts++;
              const newVoices = window.speechSynthesis.getVoices();

              if (newVoices.length > 0) {
                setVoiceAndSpeak();
              } else if (voiceLoadAttempts < maxVoiceLoadAttempts) {
                setTimeout(loadVoices, 100);
              } else {
                console.log('Using default voice after timeout');
                setVoiceAndSpeak();
              }
            };

            window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak;
            loadVoices();
          }
        }, 100);
      } else {
        console.error('Speech synthesis not supported');
        resolve();
      }
    });
  };

  // GIF animation is controlled by the image src and CSS classes

  // Start with empty images - only show when real images are fetched
  useEffect(() => {
    setContextImages([]);
  }, []);

  return (
    <div className="h-screen bg-white relative overflow-hidden">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-20 bg-white/95 backdrop-blur-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              onClick={() => setIsChatOpen(!isChatOpen)}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <IconMenu2 className="h-4 w-4" />
              Chat
            </Button>
            <h1 className="text-xl font-semibold text-gray-900">AI Video Tutor</h1>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchContextImages('triangle geometry mathematics')}
            >
              Test Images
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => speakText('Hello! I am your AI video tutor. I can help you learn various subjects including mathematics, science, and many other topics. How can I assist you today?')}
            >
              Test Speech
            </Button>
            <Button variant="outline" size="sm">
              <IconSettings className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="pt-20 h-full flex">
        {/* Context Images Grid */}
        <div className="flex-1 p-6 overflow-y-auto">
          {contextImages.length > 0 && (
            <>
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-2">Visual Context</h2>
                <p className="text-gray-600 text-sm">Images related to our conversation</p>
              </div>

              <div className="masonry-grid">
                {contextImages.map((image, index) => {
                  // Random sizes for natural layout
                  const sizes = ['small', 'medium', 'large'];
                  const randomSize = sizes[index % sizes.length];

                  const sizeClasses = {
                    small: 'w-64 h-48',
                    medium: 'w-72 h-56',
                    large: 'w-80 h-64'
                  };

                  return (
                    <div
                      key={index}
                      className={`inline-block m-2 group cursor-pointer overflow-hidden rounded-lg border border-gray-200 bg-gray-50 hover:shadow-lg transition-all duration-300 ${sizeClasses[randomSize]}`}
                      style={{
                        animationDelay: `${index * 0.1}s`,
                        animation: 'fadeInUp 0.5s ease-out forwards'
                      }}
                    >
                      <img
                        src={image.url}
                        alt={image.alt}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        onError={(e) => {
                          // Remove failed images instead of showing placeholder
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {contextImages.length === 0 && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-400">
                <p className="text-lg mb-2">🎨</p>
                <p className="mb-1">Visual context will appear here</p>
                <p className="text-sm">Start a conversation to see related images</p>
              </div>
            </div>
          )}
        </div>

        {/* Avatar Section */}
        <div className="w-120 flex flex-col justify-end p-6">
          <div className="relative w-96 h-96 mx-auto">
            {/* Avatar Container */}
            <div className="relative w-full h-full rounded-full border-4 border-gray-200 overflow-hidden bg-gradient-to-br from-blue-50 to-purple-50 shadow-xl">
              {/* GIF with proper animation control */}
              <div className="relative w-full h-full">
                {/* Avatar Image - Always show the GIF */}
                <img
                  src={isAvatarSpeaking ? '/assets/Tara Looping.gif' : staticAvatarImage}
                  alt="AI Tutor Avatar"
                  className={`w-full h-full object-cover transition-all duration-500 ${
                    isAvatarSpeaking ? 'avatar-speaking' : 'avatar-static'
                  }`}
                  style={{
                    filter: isAvatarSpeaking
                      ? 'brightness(1.1) saturate(1.2) drop-shadow(0 0 20px rgba(34, 197, 94, 0.4))'
                      : 'brightness(1.0) drop-shadow(0 0 10px rgba(59, 130, 246, 0.3))',
                    transform: isAvatarSpeaking ? 'scale(1.05)' : 'scale(1.0)',
                    borderRadius: '50%'
                  }}
                  onError={(e) => {
                    console.error('Avatar image failed to load:', e);
                    const target = e.target as HTMLImageElement;
                    // If static image fails, try GIF; if GIF fails, use fallback
                    if (target.src.includes('Tara_Static.png')) {
                      console.log('Static image failed, trying GIF');
                      target.src = '/assets/Tara Looping.gif';
                    } else {
                      console.log('Using SVG fallback');
                      target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"%3E%3Ccircle cx="160" cy="160" r="120" fill="%234f46e5"/%3E%3Ccircle cx="140" cy="140" r="15" fill="white"/%3E%3Ccircle cx="180" cy="140" r="15" fill="white"/%3E%3Cpath d="M 130 200 Q 160 220 190 200" stroke="white" stroke-width="4" fill="none"/%3E%3C/svg%3E';
                    }
                  }}
                />

                {/* Status overlay */}
                {/* <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${
                  isAvatarSpeaking ? 'opacity-0' : 'opacity-100'
                }`}>
                  <div className="text-white text-xs bg-black bg-opacity-50 px-3 py-2 rounded-full backdrop-blur-sm">
                    {isProcessing ? '🤔 Thinking...' : '💭 Ready to help'}
                  </div>
                </div> */}
              </div>

              {/* Speaking Indicator */}
              {isAvatarSpeaking && (
                <div className="absolute inset-0 border-4 border-green-400 rounded-full animate-pulse"></div>
              )}
            </div>

            {/* Status Indicator */}
            <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-green-500 border-2 border-white"></div>
          </div>
        </div>
      </div>

      {/* Voice Controls */}
      <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 flex items-center gap-4">
        <Button
          size="lg"
          onClick={isListening ? stopListening : startListening}
          disabled={isProcessing}
          className={`w-16 h-16 rounded-full ${
            isListening
              ? 'bg-red-500 hover:bg-red-600 animate-pulse'
              : 'bg-blue-500 hover:bg-blue-600'
          } transition-all duration-300 shadow-lg text-white`}
        >
          {isListening ? (
            <IconMicrophone className="h-8 w-8" />
          ) : (
            <IconMicrophoneOff className="h-8 w-8" />
          )}
        </Button>

        <div className="px-4 py-2 bg-white border border-gray-200 rounded-lg shadow-sm">
          <p className="text-gray-900 text-sm font-medium">
            {isProcessing ? 'Processing...' : isListening ? 'Listening...' : 'Click to speak'}
          </p>
          {currentTranscript && (
            <p className="text-gray-600 text-xs mt-1 max-w-xs truncate">
              "{currentTranscript}"
            </p>
          )}
        </div>
      </div>

      {/* Chat Side Panel */}
      <div className={`fixed top-0 right-0 h-full w-96 bg-white border-l border-gray-200 shadow-xl transform transition-transform duration-300 z-30 ${
        isChatOpen ? 'translate-x-0' : 'translate-x-full'
      }`}>
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Conversation</h3>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setShowChatHistory(!showChatHistory)}
              variant="outline"
              size="sm"
              className="text-xs"
            >
              {showChatHistory ? 'Hide History' : 'Show History'}
            </Button>
            <Button
              onClick={() => setIsChatOpen(false)}
              variant="ghost"
              size="sm"
            >
              <IconX className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4" style={{ height: 'calc(100vh - 140px)' }}>
          {showChatHistory ? (
            <div className="space-y-4">
              {conversation.map((msg, index) => (
                <div
                  key={index}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-lg p-3 ${
                      msg.role === 'user'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    <p className="text-sm">{msg.content}</p>
                    <div className="text-xs opacity-70 mt-1">
                      {msg.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-500">
                <p className="mb-2">Chat history is hidden</p>
                <p className="text-sm">Click "Show History" to view conversation</p>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-gray-200">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Type a message..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyPress={(e) => {
                if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                  processUserInput(e.currentTarget.value);
                  e.currentTarget.value = '';
                }
              }}
            />
            <Button size="sm">
              <IconSend className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Audio element for speech synthesis */}
      <audio ref={audioRef} className="hidden" />

      {/* CSS for animations and masonry layout */}
      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .masonry-grid {
          column-count: 3;
          column-gap: 16px;
          column-fill: balance;
        }

        .masonry-grid > div {
          break-inside: avoid;
          margin-bottom: 16px;
        }

        /* Avatar animation control */
        .avatar-static {
          filter: grayscale(30%) brightness(0.8);
          /* Create a static effect by using a background image */
          background-image: url('/assets/Tara Looping.gif');
          background-size: cover;
          background-position: center;
          /* Hide the actual img when static */
        }

        .avatar-static img {
          opacity: 0;
        }

        .avatar-speaking {
          filter: grayscale(0%) brightness(1);
          transform: scale(1.02);
          box-shadow: 0 0 20px rgba(59, 130, 246, 0.3);
        }

        .avatar-speaking img {
          opacity: 1;
        }

        @media (max-width: 768px) {
          .masonry-grid {
            column-count: 2;
          }
        }

        @media (max-width: 480px) {
          .masonry-grid {
            column-count: 1;
          }
        }
      `}</style>
    </div>
  );
}
