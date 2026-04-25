'use client';

import { useEffect, useState, useRef } from 'react';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useToast } from '@/components/ui/use-toast';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Loader2,
  MessageCircle,
  Bot
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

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
  audioUrl?: string;
}

export default function TutorPage() {
  const params = useParams();
  const tutorId = params.tutorid as string;

  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const { toast } = useToast();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchTutor();
    initializeSession();
  }, [tutorId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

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
    } finally {
      setIsLoading(false);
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
      if (result.success) {
        setConversationId(result.data.conversationId);
        if (result.data.messages && result.data.messages.length > 0) {
          setMessages(result.data.messages);
        }
      }
    } catch (error) {
      console.error('Error initializing session:', error);
    }
  };

  const startRecording = async () => {
    try {
      if (
        !('webkitSpeechRecognition' in window) &&
        !('SpeechRecognition' in window)
      ) {
        toast.error(
          'Speech Recognition Not Supported. Please use Chrome or Safari for speech recognition'
        );
        return;
      }

      setIsRecording(true);
      setIsProcessing(false);

      const SpeechRecognition =
        window.webkitSpeechRecognition || window.SpeechRecognition;
      const recognition = new SpeechRecognition();

      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        toast.info('Listening... Speak your question to the tutor');
      };

      recognition.onresult = async (event) => {
        const transcript = event.results[0][0].transcript;
        setIsRecording(false);
        setIsProcessing(true);

        await sendMessageToTutor(transcript);
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
        setIsProcessing(false);

        toast.error(
          `Speech Recognition Error: ${event.error}. Please try again.`
        );
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.start();
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      setIsRecording(false);
      toast.error('Could not start speech recognition. Please try again.');
    }
  };

  const stopRecording = () => {
    // Speech recognition will stop automatically after silence
    // This function is kept for UI consistency
    setIsRecording(false);
  };

  const sendMessageToTutor = async (message: string) => {
    if (!conversationId) {
      toast.error('No active conversation session');
      setIsProcessing(false);
      return;
    }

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

      // Send text to backend for AI response
      const response = await fetch(
        `${API_BASE_URL}/tutor/chat/${conversationId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: message,
            tutorId: tutorId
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

        setMessages((prev) => [...prev, assistantMessage]);

        // Use Web Speech API for text-to-speech
        speakText(result.data.response);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error processing message:', error);
      toast.error('Failed to process your message. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Web Speech API text-to-speech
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
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      // Detect language from text
      const detectedLang = detectLanguage(text);
      utterance.lang = detectedLang;
      console.log('Detected language:', detectedLang, 'for text:', text.substring(0, 50));

      const setVoiceAndSpeak = () => {
        const voices = window.speechSynthesis.getVoices();
        const femaleKeywords = ['female','veena','heera','priya','neerja','swara','asha','ananya','divya','lakshmi','kajal','riya','sangeeta','sunita','tanya','natasha','aparna','anjali','isha','kavita','pooja','rani','shreya','trisha','samantha','zira','karen','susan','hazel','tessa','moira','fiona','alex','allison','ava','emma','olivia','sophia','isabella','mia','charlotte','amelia','harper','evelyn','abigail','emily','ella','elizabeth','camila','luna','sofia','avery','mila','aria','scarlett','penelope','layla','chloe','victoria','madison','eleanor'];
        const isFemaleName = (name: string) => femaleKeywords.some(k => name.toLowerCase().includes(k));
        const isFemaleVoice = (voice: SpeechSynthesisVoice) => {
          const nameLower = voice.name.toLowerCase();
          return isFemaleName(nameLower) ||
                 nameLower.includes('female') ||
                 nameLower.includes('woman') ||
                 nameLower.includes('lady') ||
                 (!nameLower.includes('male') && !nameLower.includes('man') && !nameLower.includes('boy'));
        };

        // Filter to only female voices from the start
        const femaleVoices = voices.filter(isFemaleVoice);
        console.log('Available female voices:', femaleVoices.map(v => `${v.name} (${v.lang})`));

        // Get the base language code (e.g., 'en' from 'en-US', 'ml' from 'ml-IN')
        const baseLang = detectedLang.split('-')[0];
        const targetLang = detectedLang.toLowerCase();

        const byPriority = (
          // First priority: Exact language match with female voice
          femaleVoices.find(v => v.lang.toLowerCase() === targetLang) ||

          // Second priority: Base language match with female voice
          femaleVoices.find(v => v.lang.toLowerCase().startsWith(baseLang + '-')) ||

          // Third priority: Any voice with the base language (even if not confirmed female)
          voices.find(v => v.lang.toLowerCase() === targetLang) ||
          voices.find(v => v.lang.toLowerCase().startsWith(baseLang + '-')) ||

          // Fallback for English specifically
          (baseLang === 'en' ? (
            femaleVoices.find(v => v.lang.toLowerCase() === 'en-us' && (v.name.includes('Samantha') || v.name.includes('Ava') || v.name.includes('Allison'))) ||
            femaleVoices.find(v => v.lang.toLowerCase() === 'en-gb' && (v.name.includes('Kate') || v.name.includes('Serena'))) ||
            femaleVoices.find(v => v.lang.toLowerCase() === 'en-au' && (v.name.includes('Karen') || v.name.includes('Catherine'))) ||
            femaleVoices.find(v => v.lang.toLowerCase() === 'en-in' && isFemaleName(v.name)) ||
            femaleVoices.find(v => v.lang.toLowerCase().startsWith('en'))
          ) : null) ||

          // Final fallback to first female voice available
          femaleVoices[0] ||

          // Last resort: any available voice
          voices[0]
        );

        if (byPriority) {
          utterance.voice = byPriority;
          utterance.lang = byPriority.lang;
          console.log(`Selected voice for ${detectedLang}:`, `${byPriority.name} (${byPriority.lang})`);
        } else {
          console.warn(`No suitable voice found for ${detectedLang}! Using browser default.`);
          // If no suitable voice is available, we still proceed but log a warning
          // The browser will use its default voice with the detected language
        }

        window.speechSynthesis.speak(utterance);
      };

      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoiceAndSpeak();
      } else {
        window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak;
      }
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className='flex min-h-screen items-center justify-center'>
        <Loader2 className='h-8 w-8 animate-spin' />
      </div>
    );
  }

  if (!tutor) {
    return (
      <div className='flex min-h-screen items-center justify-center'>
        <Card className='max-w-md'>
          <CardContent className='p-6 text-center'>
            <h2 className='mb-2 text-xl font-semibold'>Tutor Not Found</h2>
            <p className='text-gray-600'>
              The tutor you&apos;re looking for doesn&apos;t exist or has been removed.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className='mx-auto max-w-4xl space-y-6 p-6'>
      {/* Tutor Header */}
      <Card>
        <CardHeader>
          <div className='flex items-center space-x-4'>
            <Avatar className='h-12 w-12'>
              <AvatarFallback className='text-lg'>
                {tutor.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </AvatarFallback>
            </Avatar>
            <div className='flex-1'>
              <CardTitle className='text-2xl'>{tutor.name}</CardTitle>
              <div className='mt-2 flex flex-wrap gap-2'>
                {tutor.specialization && (
                  <Badge variant='secondary'>{tutor.specialization}</Badge>
                )}
                {tutor.collectionIds && tutor.collectionIds.length > 0 && (
                  <Badge variant='outline'>
                    {tutor.collectionIds.length} Knowledge Base
                    {tutor.collectionIds.length > 1 ? 's' : ''}
                  </Badge>
                )}
                {tutor.pdfFiles && tutor.pdfFiles.length > 0 && (
                  <Badge variant='outline'>
                    {tutor.pdfFiles.length} PDF
                    {tutor.pdfFiles.length > 1 ? 's' : ''}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Chat Interface */}
      <Card className='flex h-[600px] flex-col'>
        <CardHeader className='flex-shrink-0'>
          <CardTitle className='flex items-center gap-2'>
            <MessageCircle className='h-5 w-5' />
            Live Speech-to-Speech Conversation
          </CardTitle>
        </CardHeader>
        <CardContent className='flex flex-1 flex-col p-0'>
          {/* Messages */}
          <ScrollArea className='flex-1 p-4'>
            <div className='space-y-4'>
              {messages.length === 0 ? (
                <div className='py-12 text-center text-gray-500'>
                  <Bot className='mx-auto mb-4 h-12 w-12 text-gray-300' />
                  <p className='mb-2 text-lg font-medium'>
                    Ready to help you learn!
                  </p>
                  <p>
                    Click the microphone to start a conversation with{' '}
                    {tutor.name}
                  </p>
                </div>
              ) : (
                messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg p-3 ${
                        message.role === 'user'
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                    >
                      <p className='whitespace-pre-wrap'>{message.content}</p>
                      <div className='mt-2 flex items-center justify-between gap-2'>
                        <span className='text-xs opacity-70'>
                          {formatTimestamp(message.timestamp)}
                        </span>
                        {message.audioUrl && (
                          <Button
                            size='sm'
                            variant='ghost'
                            className='h-6 p-1'
                            onClick={() => {
                              const audio = new Audio(message.audioUrl);
                              audio.play().catch(console.error);
                            }}
                          >
                            <Volume2 className='h-3 w-3' />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Recording Controls */}
          <div className='flex-shrink-0 border-t p-4'>
            <div className='flex items-center justify-center gap-4'>
              <Button
                size='lg'
                variant={isRecording ? 'destructive' : 'default'}
                disabled={isProcessing}
                onClick={isRecording ? stopRecording : startRecording}
                className='w-32'
              >
                {isProcessing ? (
                  <>
                    <Loader2 className='mr-2 h-5 w-5 animate-spin' />
                    Processing
                  </>
                ) : isRecording ? (
                  <>
                    <MicOff className='mr-2 h-5 w-5' />
                    Stop
                  </>
                ) : (
                  <>
                    <Mic className='mr-2 h-5 w-5' />
                    Record
                  </>
                )}
              </Button>

              {isRecording && (
                <div className='flex items-center gap-2 text-red-500'>
                  <div className='h-2 w-2 animate-pulse rounded-full bg-red-500' />
                  <span className='text-sm font-medium'>Recording...</span>
                </div>
              )}
            </div>

            <p className='mt-2 text-center text-sm text-gray-500'>
              Click Record to ask a question, then click Stop to get an audio
              response
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
