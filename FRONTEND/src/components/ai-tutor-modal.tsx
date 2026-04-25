'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AiTutorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AiTutorModal: React.FC<AiTutorModalProps> = ({
  isOpen,
  onClose
}) => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isMounted || !isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Black overlay with 60% opacity */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      />

      {/* Close button - top left */}
      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-10 p-2 text-gray-400 hover:text-gray-200 transition-colors"
        aria-label="Close"
      >
        <X size={24} />
      </button>

      {/* Video container with shining border */}
      <div className="relative z-10">
        <div className="relative">
          {/* Shining border effect */}
          <div className="absolute inset-0 rounded-lg p-[20px]">
            <div className="relative w-full h-full rounded-lg">
              {/* Animated gradient border */}
              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-400 via-purple-500 via-pink-500 via-red-500 via-yellow-500 via-green-500 to-blue-400 bg-[length:400%_400%] animate-[shimmer_3s_ease-in-out_infinite] p-[2px]">
                <div className="w-full h-full bg-black rounded-lg" />
              </div>
            </div>
          </div>

          {/* Video element */}
          <video
            className="relative z-10 w-[300px] max-w-4xl h-auto rounded-lg shadow-2xl"
            controls
            autoPlay
            src="/AGENT.mp4"
            onError={(e) => {
              console.error('Video failed to load:', e);
            }}
          >
            Your browser does not support the video tag.
          </video>
        </div>
      </div>
    </div>
  );
};
