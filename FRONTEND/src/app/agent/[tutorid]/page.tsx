'use client';

import { useEffect, useState, useRef } from 'react';

// Debug log to confirm this file is loaded
console.log('🚀 Agent [tutorid] page loaded with debugging - Port 5001 fix applied');
import { Button } from '@/components/ui/button';
import { X, Mic, MicOff, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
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

interface Tutor {
  _id: string;
  tutorId: string;
  name: string;
  collectionIds?: string[];
  pdfFiles?: Array<{ originalName: string; size: number }>;
  // YouTube functionality removed
  specialization?: string;
  context?: string;
  createdAt: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export default function DynamicAgentPage() {
  const router = useRouter();
  const params = useParams();
  const tutorId = params.tutorid as string;

  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasWelcomed, setHasWelcomed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isHandsFree, setIsHandsFree] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('en-IN');
  const [conversationId, setConversationId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const isListeningRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isHandsFreeRef = useRef(false);
  const lastMessageTimeRef = useRef(0);
  const restartTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

  // Fetch tutor data and initialize session
  useEffect(() => {
    if (tutorId) {
      console.log('🔧 Initializing tutor session for:', tutorId);
      console.log('🔗 API Base URL:', API_BASE_URL);
      fetchTutor();
      initializeSession();
    }
  }, [tutorId]);

  // Welcome message and speech synthesis
  useEffect(() => {
    if (!hasWelcomed && tutor) {
      const initializeAgent = async () => {
        // Get user's first name from localStorage or default to "there"
        const userName = localStorage.getItem('userFirstName') || 'there';
        const welcomeMessage = `Hey ${userName}! I'm ${tutor.name}, your AI tutor. Let's start your learning session.`;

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
        scheduleRestart(500);

        setHasWelcomed(true);
      };

      initializeAgent();
    }
  }, [hasWelcomed, tutor]);

  // Auto-play video
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(console.error);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Cancel speech synthesis
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      
      // Stop speech recognition
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // Ignore errors when stopping
        }
      }

      // Stop media recorder
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) {
          // Ignore errors when stopping
        }
      }
      
      // Clear restart timeout
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
      }
    };
  }, []);

  const fetchTutor = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/tutor/${tutorId}`);
      const result = await response.json();

      if (result.success) {
        setTutor(result.data);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error fetching tutor:', error);
      toast.error('Failed to load tutor information');
    }
  };

  const initializeSession = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/tutor/session/init`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tutorId: tutorId,
          userId: 'user123' // This should come from auth context
        })
      });

      const result = await response.json();
      if (result.conversationId) {
        setConversationId(result.conversationId);
      }
    } catch (error) {
      console.error('Error initializing session:', error);
    }
  };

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
          const sel = selectedLanguage.toLowerCase();

          // Define consistent female voice selection with fallbacks
          const selectFemaleVoice = () => {
            // Priority order for consistent female voice selection
            const femaleVoicePatterns = [
              // Specific female voice names
              /^microsoft.*zira/i,
              /^google.*female/i,
              /samantha/i,
              /karen/i,
              /susan/i,
              /tessa/i,
              /veena/i,
              /heera/i,
              /priya/i,
              /asha/i,
              /lakshmi/i,
              /kavita/i,

              // Generic female patterns
              /female/i,
              /woman/i,
              /neural.*f/i,
              /enhanced.*f/i
            ];

            // First try exact language match with female voice
            for (const pattern of femaleVoicePatterns) {
              const voice = voices.find(v =>
                v.lang.toLowerCase() === sel &&
                pattern.test(v.name)
              );
              if (voice) return voice;
            }

            // Then try language family match (e.g., 'en' for 'en-IN')
            const langBase = sel.split('-')[0];
            for (const pattern of femaleVoicePatterns) {
              const voice = voices.find(v =>
                v.lang.toLowerCase().startsWith(langBase) &&
                pattern.test(v.name)
              );
              if (voice) return voice;
            }

            // Fallback to any female voice
            for (const pattern of femaleVoicePatterns) {
              const voice = voices.find(v => pattern.test(v.name));
              if (voice) return voice;
            }

            // Last resort: any available voice for the language
            return voices.find(v => v.lang.toLowerCase() === sel) ||
                   voices.find(v => v.lang.toLowerCase().startsWith(langBase)) ||
                   voices[0];
          };

          const selectedVoice = selectFemaleVoice();
          if (selectedVoice) {
            utterance.voice = selectedVoice;
            utterance.lang = selectedVoice.lang;
            console.log(`Selected voice: ${selectedVoice.name} (${selectedVoice.lang})`);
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

  // Live speech recording using MediaRecorder and Gemini 2.5 Pro
  const startLiveAudioRecording = async () => {
    try {
      console.log('🎯 Starting live audio recording...');
      console.log('Current states:', { isListening, isProcessing, isSpeaking, conversationId });

      if (isListening || isProcessingRef.current || isSpeakingRef.current) {
        console.log('❌ Already in progress, skipping');
        return;
      }

      if (!conversationId) {
        console.log('❌ No conversation ID available');
        toast.error('No active conversation session. Please refresh the page.');
        return;
      }

      // Check browser support
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('MediaDevices API not supported in this browser');
      }

      if (!window.MediaRecorder) {
        throw new Error('MediaRecorder API not supported in this browser');
      }

      // Request microphone access
      console.log('🎤 Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      console.log('✅ Microphone access granted');
      setIsListening(true);
      isListeningRef.current = true;
      audioChunksRef.current = [];

      // Create MediaRecorder
      console.log('🔄 Creating MediaRecorder...');
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      mediaRecorderRef.current = mediaRecorder;
      console.log('📹 MediaRecorder created successfully');

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        console.log('🎤 Audio recording stopped');
        setIsListening(false);
        isListeningRef.current = false;

        // Stop all tracks to release the microphone
        stream.getTracks().forEach(track => track.stop());

        if (audioChunksRef.current.length > 0) {
          // Create audio blob
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          console.log(`🎵 Audio blob created: ${audioBlob.size} bytes`);

          // Process the audio with Gemini 2.5 Pro
          await processLiveAudio(audioBlob);
        } else {
          console.log('❌ No audio data recorded');
          toast.error('No audio recorded. Please try again.');
          scheduleRestart(1000);
        }
      };

      // Start recording
      mediaRecorder.start();
      console.log('🎤 Live audio recording started with Gemini 2.5 Pro');

      if (!isHandsFreeRef.current) {
        toast.success('🎤 Recording... Speak your question (recording will stop automatically)');
      }

      // Auto-stop recording after 5 seconds for hands-free mode
      if (isHandsFreeRef.current) {
        setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            console.log('🔄 Auto-stopping hands-free recording after 5 seconds');
            mediaRecorderRef.current.stop();
          }
        }, 5000);
      } else {
        // For manual mode, auto-stop after 10 seconds
        setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            console.log('🔄 Auto-stopping manual recording after 10 seconds');
            mediaRecorderRef.current.stop();
          }
        }, 10000);
      }

    } catch (error) {
      console.error('🚨 Error starting live audio recording:', error);
      setIsListening(false);
      isListeningRef.current = false;

      if (error.name === 'NotAllowedError') {
        toast.error('Microphone access denied. Please allow microphone access and try again.');
      } else {
        toast.error('Failed to start recording. Please check your microphone and try again.');
      }
    }
  };

  // Process live audio with Gemini 2.5 Pro
  const processLiveAudio = async (audioBlob: Blob) => {
    try {
      setIsProcessing(true);
      isProcessingRef.current = true;

      if (!conversationId) {
        toast.error('No active conversation session');
        return;
      }

      console.log('🔄 Processing audio with Gemini 2.5 Pro...');

      // Create FormData to send audio file
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      formData.append('language', selectedLanguage);

      const response = await fetch(`${API_BASE_URL}/tutor/live-speech/${conversationId}`, {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        console.log(`🎯 Live speech processed successfully`);
        console.log(`📝 Transcription: "${result.data.transcription}"`);
        console.log(`📖 ChromaDB context was ${result.data.contextUsed ? 'used' : 'not available'} for collection: ${result.data.collectionId || 'none'}`);

        // Add user message (transcription)
        const userMessage: Message = {
          role: 'user',
          content: result.data.transcription,
          timestamp: new Date().toISOString()
        };

        // Add assistant response
        const assistantMessage: Message = {
          role: 'assistant',
          content: result.data.response,
          timestamp: new Date().toISOString()
        };

        setMessages((prev) => [...prev, userMessage, assistantMessage]);

        // Speak the response
        await speakText(result.data.response);

        if (!isHandsFreeRef.current) {
          toast.success('✅ Live speech processed successfully!');
        }
      } else {
        throw new Error(result.error || 'Failed to process live audio');
      }
    } catch (error) {
      console.error('💥 Error processing live audio:', error);
      toast.error('Failed to process audio. Please try again.');
    } finally {
      setIsProcessing(false);
      isProcessingRef.current = false;
      scheduleRestart(2000);
    }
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
      console.log('🎤 Speech recognition started');
      // Only show toast if not in hands-free mode
      if (!isHandsFreeRef.current) {
        toast.success('Listening... Speak your question');
      }
    };

    recognition.onresult = async (event) => {
      console.log('🎤 Speech recognition result:', event.results);
      const transcript = event.results[0][0].transcript;
      const confidence = event.results[0][0].confidence;
      console.log(`📝 Transcript: "${transcript}" (confidence: ${confidence})`);

      setIsListening(false);

      // Debounce mechanism - prevent processing messages too quickly
      const now = Date.now();
      if (now - lastMessageTimeRef.current < 2000) {
        console.log('Message too soon after last one, skipping...');
        return;
      }

      // Only process if we're not already processing and have valid transcript
      if (!isProcessingRef.current && transcript && transcript.trim()) {
        lastMessageTimeRef.current = now;
        console.log(`🚀 Processing transcript: "${transcript}"`);
        await sendMessageToTutor(transcript);
      } else {
        console.log('❌ Skipping processing:', {
          isProcessing: isProcessingRef.current,
          hasTranscript: Boolean(transcript && transcript.trim())
        });
      }
    };

    recognition.onerror = (event) => {
      console.error('🚨 Speech recognition error:', {
        error: event.error,
        message: (event as any).message || 'No additional message',
        timestamp: new Date().toISOString()
      });
      setIsListening(false);
      setIsProcessing(false);

      // More specific error handling
      let errorMessage = `Speech Recognition Error: ${event.error}`;
      if (event.error === 'no-speech') {
        errorMessage = 'No speech detected. Please speak louder or check your microphone.';
      } else if (event.error === 'aborted') {
        errorMessage = 'Speech recognition was aborted.';
      } else if (event.error === 'audio-capture') {
        errorMessage = 'Microphone access denied or not available.';
      } else if (event.error === 'network') {
        errorMessage = 'Network error. Please check your internet connection.';
      } else if (event.error === 'not-allowed') {
        errorMessage = 'Microphone permission denied. Please allow microphone access.';
      } else if (event.error === 'service-not-allowed') {
        errorMessage = 'Speech service not allowed. Check browser settings.';
      }

      toast.error(errorMessage);
    };

    recognition.onend = () => {
      console.log('🔇 Speech recognition ended');
      setIsListening(false);
      scheduleRestart();
    };

    recognition.start();
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const scheduleRestart = (delay = 2000) => {
    // Clear any existing timeout
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }

    // Only schedule restart if in hands-free mode
    if (isHandsFreeRef.current) {
      restartTimeoutRef.current = setTimeout(() => {
        if (
          !isListeningRef.current &&
          !isProcessingRef.current &&
          !isSpeakingRef.current &&
          isHandsFreeRef.current
        ) {
          startLiveAudioRecording();
        }
      }, delay);
    }
  };

  const sendMessageToTutor = async (message: string) => {
    try {
      if (!message || !message.trim()) {
        throw new Error('No message to send');
      }

      // Prevent duplicate processing
      if (isProcessingRef.current) {
        console.log('Already processing a message, skipping...');
        return;
      }

      setIsProcessing(true);

      // Add user message immediately
      const userMessage: Message = {
        role: 'user',
        content: message,
        timestamp: new Date().toISOString()
      };
      setMessages((prev) => [...prev, userMessage]);

      // For AI Language Tutor, use the old Gemini endpoint
      if (
        tutor?.name === 'AI Language Tutor' ||
        tutor?.tutorId === 'jbxmlqqhdtdlbtt485h1l'
      ) {
        // Send to Gemini via backend for AI Language Tutor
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
          await speakText(result.response);
        } else {
          throw new Error(result.error || 'Failed to get response from agent');
        }
      } else {
        // For other tutors, use the enhanced speech-text endpoint with ChromaDB RAG context
        if (!conversationId) {
          toast.error('No active conversation session');
          return;
        }

        console.log(`🎯 Using enhanced speech-text endpoint with ChromaDB context for tutor: ${tutorId}`);

        const response = await fetch(
          `${API_BASE_URL}/tutor/speech-text/${conversationId}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              message: message,
              language: selectedLanguage
            })
          }
        );

        const result = await response.json();

        if (result.success) {
          // Add assistant response
          const assistantMessage: Message = {
            role: 'assistant',
            content: result.data.response,
            timestamp: new Date().toISOString()
          };

          console.log(`📖 ChromaDB context was ${result.data.contextUsed ? 'used' : 'not available'} for collection: ${result.data.collectionId || 'none'}`);

          setMessages((prev) => [...prev, assistantMessage]);
          await speakText(result.data.response);
        } else {
          throw new Error(result.error || 'Failed to get response from tutor');
        }
      }

      // Continue hands-free conversation after completing response
      scheduleRestart(2500); // Longer delay to ensure speech is complete
    } catch (error) {
      console.error('Error processing message:', error);
      toast.error('Failed to process your message. Please try again.');
    } finally {
      setIsProcessing(false);

      // Resume hands-free conversation even after errors
      scheduleRestart(3000); // Even longer delay after errors
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!tutor) {
    return (
      <div className='fixed inset-0 flex items-center justify-center bg-black'>
        <Loader2 className='h-8 w-8 animate-spin text-white' />
      </div>
    );
  }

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
        className='h-[600px] w-[600px] object-cover'>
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

      {/* Tutor Info - Top Center */}
      <div className='fixed top-4 left-1/2 z-20 -translate-x-1/2 transform'>
        <div className='rounded-lg bg-black/60 px-4 py-2 backdrop-blur-sm'>
          <div className='text-center text-white'>
            <h2 className='text-lg font-semibold'>{tutor.name}</h2>
            {tutor.specialization && (
              <p className='text-sm text-gray-300'>{tutor.specialization}</p>
            )}
          </div>
        </div>
      </div>

      {/* Chat Interface Overlay - Right Side */}
      <div className='fixed top-20 right-4 max-h-96 w-80 opacity-50 transition-opacity hover:opacity-80'>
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
                  {tutor.name} Speaking...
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
                <div className={`h-3 w-3 rounded-full ${isListening ? 'animate-pulse bg-red-500' : 'animate-pulse bg-green-500'}`} />
                <span className={`font-medium ${isListening ? 'text-red-400' : 'text-green-400'}`}>
                  {isListening ? '🎤 Listening...' : '✅ Ready - Speak anytime'}
                </span>
                {!isListening && (
                  <Button
                    size='sm'
                    onClick={startLiveAudioRecording}
                    className='ml-2 border-white/30 bg-white/10 text-white hover:bg-white/20 text-xs px-2 py-1'
                  >
                    🎤 Speak
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  size='sm'
                  onClick={startLiveAudioRecording}
                  className='border-white/30 bg-white/20 text-white hover:bg-white/30'
                >
                  <Mic className='mr-2 h-4 w-4' />
                  🎤 Live Speech (Gemini 2.5 Pro)
                </Button>
                <Button
                  size='sm'
                  onClick={() => {
                    // Simple test with text message
                    const testMessage = "Hello, can you tell me about the resume?";
                    sendMessageToTutor(testMessage);
                  }}
                  className='ml-2 border-white/30 bg-green-600/30 text-white hover:bg-green-500/40'
                >
                  💬 Test Text
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
