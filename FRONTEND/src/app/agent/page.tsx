'use client';

import { useEffect, useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { X, Mic, MicOff, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

// Indian languages supported by Gemini
const SUPPORTED_LANGUAGES = [
  { code: 'en-US', name: 'English', speech: 'en-US' },
  { code: 'hi-IN', name: 'हिंदी (Hindi)', speech: 'hi-IN' },
  { code: 'bn-IN', name: 'বাংলা (Bengali)', speech: 'bn-IN' },
  { code: 'ta-IN', name: 'தமிழ் (Tamil)', speech: 'ta-IN' },
  { code: 'te-IN', name: 'తెలుగు (Telugu)', speech: 'te-IN' },
  { code: 'ml-IN', name: 'മലയാളം (Malayalam)', speech: 'ml-IN' },
  { code: 'kn-IN', name: 'ಕನ್ನಡ (Kannada)', speech: 'kn-IN' },
  { code: 'gu-IN', name: 'ગુજરાતી (Gujarati)', speech: 'gu-IN' },
  { code: 'mr-IN', name: 'मराठी (Marathi)', speech: 'mr-IN' },
  { code: 'ur-IN', name: 'اردو (Urdu)', speech: 'ur-IN' }
];

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export default function AgentPage() {
  const router = useRouter();

  // Redirect to AI Language Tutor specific route on mount
  useEffect(() => {
    router.push('/agent/jbxmlqqhdtdlbtt485h1l');
  }, [router]);

  const [messages, setMessages] = useState<Message[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasWelcomed, setHasWelcomed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isHandsFree, setIsHandsFree] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('en-IN');
  const videoRef = useRef<HTMLVideoElement>(null);
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isHandsFreeRef = useRef(false);

  // Update refs when state changes
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);
  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);
  useEffect(() => {
    isHandsFreeRef.current = isHandsFree;
  }, [isHandsFree]);

  // Welcome message and speech synthesis
  useEffect(() => {
    if (!hasWelcomed) {
      const initializeAgent = async () => {
        // Get user's first name from localStorage or default to "there"
        const userName = localStorage.getItem('userFirstName') || 'there';
        const welcomeMessage = `Hey ${userName}! Let's start your learning session.`;

        const assistantMessage: Message = {
          role: 'assistant',
          content: welcomeMessage,
          timestamp: new Date().toISOString()
        };

        setMessages([assistantMessage]);

        // Speak the welcome message and then enable hands-free mode
        await speakText(welcomeMessage);
        setIsHandsFree(true);

        // Start listening after welcome message
        setTimeout(() => {
          if (
            !isListeningRef.current &&
            !isProcessingRef.current &&
            !isSpeakingRef.current
          ) {
            startListening();
          }
        }, 500);

        setHasWelcomed(true);
      };

      initializeAgent();
    }
  }, [hasWelcomed]);

  // Auto-play video
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(console.error);
    }
  }, []);

  const speakText = (text: string) => {
    return new Promise<void>((resolve) => {
      if ('speechSynthesis' in window) {
        // Stop any ongoing speech
        window.speechSynthesis.cancel();
        setIsSpeaking(true);

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.volume = 1;
        utterance.lang = selectedLanguage;

        // Wait for voices to load
        const setVoiceAndSpeak = () => {
          const voices = window.speechSynthesis.getVoices();
          const femaleKeywords = ['female','veena','heera','priya','neerja','swara','asha','ananya','divya','lakshmi','kajal','riya','sangeeta','sunita','tanya','natasha','aparna','anjali','isha','kavita','pooja','rani','shreya','trisha'];
          const isFemaleName = (name: string) => femaleKeywords.some(k => name.toLowerCase().includes(k));
          const sel = selectedLanguage.toLowerCase();
          const byPriority = (
            voices.filter(v => v.lang.toLowerCase() === 'en-in' && (isFemaleName(v.name) || v.name.toLowerCase().includes('female')))[0] ||
            voices.filter(v => v.lang.toLowerCase() === sel && (isFemaleName(v.name) || v.name.toLowerCase().includes('female')))[0] ||
            voices.filter(v => v.lang.toLowerCase().endsWith('-in') && (isFemaleName(v.name) || v.name.toLowerCase().includes('female')))[0] ||
            voices.find(v => v.lang.toLowerCase() === 'en-in') ||
            voices.find(v => v.lang.toLowerCase() === sel) ||
            voices.find(v => v.lang.toLowerCase().startsWith('en') && (isFemaleName(v.name) || v.name.toLowerCase().includes('female'))) ||
            voices.find(v => v.name.includes('Google UK English Female')) ||
            voices.find(v => v.name.includes('Samantha')) ||
            voices.find(v => v.name.includes('Microsoft Zira')) ||
            voices.find(v => v.name.match(/(Natural|Neural|Enhanced)/)) ||
            voices.find(v => v.lang.toLowerCase().startsWith('en'))
          );

          if (byPriority) {
            utterance.voice = byPriority;
            utterance.lang = byPriority.lang;
          }

          utterance.onend = () => {
            setIsSpeaking(false);
            resolve();
          };

          utterance.onerror = () => {
            setIsSpeaking(false);
            resolve();
          };

          window.speechSynthesis.speak(utterance);
        };

        // Check if voices are already loaded
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          setVoiceAndSpeak();
        } else {
          // Wait for voices to load
          window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak;
        }
      } else {
        resolve();
      }
    });
  };

  const startListening = () => {
    if (
      !('webkitSpeechRecognition' in window) &&
      !('SpeechRecognition' in window)
    ) {
      toast.error(
        'Speech Recognition Not Supported. Please use Chrome or Safari.'
      );
      return;
    }

    // Prevent multiple instances
    if (
      isListeningRef.current ||
      isProcessingRef.current ||
      isSpeakingRef.current
    ) {
      return;
    }

    // Stop any existing recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // Ignore errors when stopping
      }
    }

    setIsListening(true);
    setIsProcessing(false);

    const SpeechRecognition =
      window.webkitSpeechRecognition || window.SpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = selectedLanguage;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      // Only show toast if not in hands-free mode
      if (!isHandsFreeRef.current) {
        toast.success('Listening... Speak your question');
      }
    };

    recognition.onresult = async (event) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      setIsProcessing(true);

      await sendMessageToAgent(transcript);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      setIsProcessing(false);

      toast.error(
        `Speech Recognition Error: ${event.error}. Please try again.`
      );
    };

    recognition.onend = () => {
      setIsListening(false);
      // If in hands-free mode and recognition ended without processing, restart
      if (
        isHandsFreeRef.current &&
        !isProcessingRef.current &&
        !isSpeakingRef.current
      ) {
        setTimeout(() => {
          if (
            !isListeningRef.current &&
            !isProcessingRef.current &&
            !isSpeakingRef.current
          ) {
            startListening();
          }
        }, 1500);
      }
    };

    recognition.start();
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const sendMessageToAgent = async (message: string) => {
    try {
      if (!message || !message.trim()) {
        throw new Error('No message to send');
      }

      // Add user message immediately
      const userMessage: Message = {
        role: 'user',
        content: message,
        timestamp: new Date().toISOString()
      };
      setMessages((prev) => [...prev, userMessage]);

      // Send to Gemini via backend
      const response = await fetch(`${API_BASE_URL}/gemini/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: message,
          language: selectedLanguage,
          context: `You are an AI language tutor powered by Google Gemini 2.0 Flash. You can communicate in multiple Indian languages. If the user speaks in ${SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage)?.name || 'English'}, respond in the same language. Provide helpful, educational responses and encourage language learning.`
        })
      });

      const result = await response.json();

      if (response.ok && result.response) {
        // Add assistant response
        const assistantMessage: Message = {
          role: 'assistant',
          content: result.response,
          timestamp: new Date().toISOString()
        };

        setMessages((prev) => [...prev, assistantMessage]);

        // Speak the response and wait for it to finish
        await speakText(result.response);

        // Continue hands-free conversation
        if (isHandsFreeRef.current) {
          setTimeout(() => {
            if (
              !isListeningRef.current &&
              !isProcessingRef.current &&
              !isSpeakingRef.current
            ) {
              startListening();
            }
          }, 1500);
        }
      } else {
        throw new Error(result.error || 'Failed to get response from agent');
      }
    } catch (error) {
      console.error('Error processing message:', error);
      toast.error('Failed to process your message. Please try again.');
    } finally {
      setIsProcessing(false);

      // Resume hands-free conversation even after errors
      if (isHandsFreeRef.current) {
        setTimeout(() => {
          if (
            !isListeningRef.current &&
            !isProcessingRef.current &&
            !isSpeakingRef.current
          ) {
            startListening();
          }
        }, 2000);
      }
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className='fixed inset-0 flex items-center justify-center bg-black'>
      {/* Close Button */}
      <Button
        onClick={() => router.back()}
        size='icon'
        variant='ghost'
        className='fixed top-4 right-4 z-20 text-white hover:bg-white/10'
      >
        <X className='h-6 w-6' />
      </Button>

      {/* Centered Video */}
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        className='h-[100px] w-[100px] object-cover'
      >
        <source src='/AGENT.mp4' type='video/mp4' />
        Your browser does not support the video tag.
      </video>

      {/* Language Selector - Top Left */}
      <div className='fixed top-4 left-4 z-20'>
        <select
          value={selectedLanguage}
          onChange={(e) => setSelectedLanguage(e.target.value)}
          className='rounded border border-white/30 bg-black/60 px-2 py-1 text-xs text-white'
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option
              key={lang.code}
              value={lang.code}
              className='bg-black text-white'
            >
              {lang.name}
            </option>
          ))}
        </select>
      </div>

      {/* Chat Interface Overlay - Right Side */}
      <div className='fixed top-4 right-4 max-h-96 w-80 opacity-50 transition-opacity hover:opacity-80'>
        <div className='rounded-lg bg-black/60 p-3 backdrop-blur-sm'>
          {/* Messages */}
          <div className='mb-2 max-h-48 space-y-2 overflow-y-auto text-xs'>
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded p-2 text-xs ${
                    message.role === 'user'
                      ? 'bg-blue-600/80 text-white'
                      : 'bg-gray-700/80 text-gray-100'
                  }`}
                >
                  <p className='text-xs whitespace-pre-wrap'>
                    {message.content}
                  </p>
                  <div className='mt-1 flex items-center justify-end'>
                    <span className='text-[10px] opacity-60'>
                      {formatTimestamp(message.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Status Indicator - Bottom Center */}
      <div className='fixed bottom-8 left-1/2 -translate-x-1/2 transform'>
        <div className='rounded-lg bg-black/80 px-6 py-3 backdrop-blur-sm'>
          <div className='flex items-center justify-center gap-3'>
            {isSpeaking ? (
              <>
                <div className='h-3 w-3 animate-pulse rounded-full bg-green-400' />
                <span className='font-medium text-green-400'>
                  Agent Speaking...
                </span>
              </>
            ) : isProcessing ? (
              <>
                <Loader2 className='h-4 w-4 animate-spin text-blue-400' />
                <span className='font-medium text-blue-400'>Processing...</span>
              </>
            ) : isListening ? (
              <>
                <div className='h-3 w-3 animate-pulse rounded-full bg-red-400' />
                <span className='font-medium text-red-400'>Listening...</span>
              </>
            ) : isHandsFree ? (
              <>
                <div className='h-3 w-3 animate-pulse rounded-full bg-gray-400' />
                <span className='font-medium text-gray-400'>
                  Ready - Speak anytime
                </span>
              </>
            ) : (
              <>
                <Button
                  size='sm'
                  onClick={startListening}
                  className='border-white/30 bg-white/20 text-white hover:bg-white/30'
                >
                  <Mic className='mr-2 h-4 w-4' />
                  Start Conversation
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
