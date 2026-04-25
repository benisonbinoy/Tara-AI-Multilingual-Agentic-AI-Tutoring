'use client';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useRouter } from 'next/navigation';
import { Upload, FileText, CheckCircle, Loader2, Database, Sparkles, BrainCircuit } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

const tutorSchema = z.object({
  name: z
    .string()
    .min(1, 'Tutor name is required')
    .max(100, 'Name must be less than 100 characters')
});

type TutorFormValues = z.infer<typeof tutorSchema>;

interface ProcessingStage {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<any>;
  completed: boolean;
  active: boolean;
  error?: string;
}

interface CreateTutorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTutorCreated?: () => void;
}

export function CreateTutorDialog({
  open,
  onOpenChange,
  onTutorCreated
}: CreateTutorDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [showProgress, setShowProgress] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStage, setCurrentStage] = useState(0);
  const { toast } = useToast();
  const router = useRouter();

  const [processingStages, setProcessingStages] = useState<ProcessingStage[]>([
    {
      id: 'upload',
      name: 'Uploading Files',
      description: 'Uploading PDF files to server',
      icon: Upload,
      completed: false,
      active: false
    },
    {
      id: 'extract',
      name: 'Extracting Content',
      description: 'Reading and extracting text from PDFs',
      icon: FileText,
      completed: false,
      active: false
    },
    {
      id: 'process',
      name: 'Processing Text',
      description: 'Cleaning and chunking content for analysis',
      icon: BrainCircuit,
      completed: false,
      active: false
    },
    {
      id: 'vectorize',
      name: 'Creating Embeddings',
      description: 'Converting text to vector embeddings',
      icon: Sparkles,
      completed: false,
      active: false
    },
    {
      id: 'store',
      name: 'Storing Knowledge',
      description: 'Saving vectorized content to database',
      icon: Database,
      completed: false,
      active: false
    },
    {
      id: 'finalize',
      name: 'Finalizing Tutor',
      description: 'Creating AI tutor with processed knowledge',
      icon: CheckCircle,
      completed: false,
      active: false
    }
  ]);

  const form = useForm<TutorFormValues>({
    resolver: zodResolver(tutorSchema),
    defaultValues: {
      name: ''
    }
  });

  const resetProgress = () => {
    setShowProgress(false);
    setProgress(0);
    setCurrentStage(0);
    setProcessingStages(stages =>
      stages.map(stage => ({
        ...stage,
        completed: false,
        active: false,
        error: undefined
      }))
    );
  };

  const updateStage = (stageIndex: number, updates: Partial<ProcessingStage>) => {
    setProcessingStages(stages =>
      stages.map((stage, index) =>
        index === stageIndex ? { ...stage, ...updates } : stage
      )
    );
  };

  const simulateProgress = async () => {
    const stages = processingStages;
    
    for (let i = 0; i < stages.length; i++) {
      setCurrentStage(i);
      updateStage(i, { active: true });
      
      // Simulate processing time for each stage
      const delays = [800, 1200, 1500, 2000, 1000, 600]; // Different delays for realism
      const progressIncrement = 100 / stages.length;
      
      // Gradual progress within each stage
      for (let j = 0; j <= 10; j++) {
        const stageProgress = (i * progressIncrement) + (j * progressIncrement / 10);
        setProgress(Math.min(stageProgress, 100));
        await new Promise(resolve => setTimeout(resolve, delays[i] / 10));
      }
      
      updateStage(i, { completed: true, active: false });
    }
  };

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;

    const pdfFiles = Array.from(files).filter(
      (file) => file.type === 'application/pdf'
    );

    if (pdfFiles.length === 0) {
      toast.error('Please select only PDF files');
      return;
    }

    setSelectedFiles(pdfFiles);
  };


  const onSubmit = async (data: TutorFormValues) => {
    try {
      if (selectedFiles.length === 0) {
        toast.error('Please upload at least one PDF file');
        return;
      }

      setIsLoading(true);
      setShowProgress(true);
      resetProgress();

      // Start progress simulation
      const progressPromise = simulateProgress();

      const formData = new FormData();
      formData.append('name', data.name);

      selectedFiles.forEach((file) => {
        formData.append(`pdfFiles`, file);
      });

      const API_BASE_URL =
        process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
      
      const response = await fetch(
        `${API_BASE_URL}/tutor/create-with-content`,
        {
          method: 'POST',
          body: formData
        }
      );

      const result = await response.json();

      // Wait for progress simulation to complete
      await progressPromise;

      if (result.success) {
        // Show completion
        setProgress(100);
        
        setTimeout(() => {
          const stats = result.data?.processingStats;
          const message = stats 
            ? `AI Tutor "${data.name}" created successfully! Processed ${stats.files} PDF(s) (${stats.totalSizeMB} MB), extracted ${stats.chunks} knowledge chunks, and created ${stats.collections} vector database(s).`
            : `AI Tutor "${data.name}" created successfully with ${result.data?.processedFiles || selectedFiles.length} PDF(s) processed.`;
          
          toast.success(message);

          form.reset();
          setSelectedFiles([]);
          resetProgress();
          onOpenChange(false);

          // Call the callback to refresh the tutor list
          if (onTutorCreated) {
            onTutorCreated();
          }

          router.refresh();
        }, 1000);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error creating tutor:', error);
      
      // Show error on current stage
      if (currentStage < processingStages.length) {
        updateStage(currentStage, { 
          error: error instanceof Error ? error.message : 'Processing failed',
          active: false 
        });
      }
      
      toast.error(error instanceof Error ? error.message : 'Failed to create tutor. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={!isLoading ? onOpenChange : () => {}}>
      <DialogContent className='max-h-[80vh] overflow-y-auto sm:max-w-[700px]'>
        <DialogHeader>
          <DialogTitle>
            {showProgress ? 'Processing AI Tutor' : 'Create New AI Tutor'}
          </DialogTitle>
          <DialogDescription>
            {showProgress 
              ? 'Please wait while we process your PDF materials and create your AI tutor...'
              : 'Create a new AI tutor by uploading PDF materials. The content will be processed and vectorized for intelligent responses.'
            }
          </DialogDescription>
        </DialogHeader>

        {/* Progress View */}
        {showProgress ? (
          <div className="space-y-6">
            {/* Overall Progress */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Overall Progress</span>
                <span className="text-muted-foreground">{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            {/* Processing Stages */}
            <div className="space-y-3">
              {processingStages.map((stage, index) => {
                const Icon = stage.icon;
                return (
                  <div key={stage.id} className={`flex items-center space-x-3 p-3 rounded-lg transition-all duration-300 ${
                    stage.active 
                      ? 'bg-primary/10 border border-primary/20' 
                      : stage.completed 
                        ? 'bg-green-50 border border-green-200' 
                        : stage.error
                          ? 'bg-red-50 border border-red-200'
                          : 'bg-muted/20'
                  }`}>
                    <div className={`flex-shrink-0 transition-all duration-300 ${
                      stage.active 
                        ? 'text-primary animate-pulse' 
                        : stage.completed 
                          ? 'text-green-600' 
                          : stage.error
                            ? 'text-red-600'
                            : 'text-muted-foreground'
                    }`}>
                      {stage.active ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : stage.completed ? (
                        <CheckCircle className="h-5 w-5" />
                      ) : (
                        <Icon className="h-5 w-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className={`text-sm font-medium truncate ${
                          stage.active 
                            ? 'text-primary' 
                            : stage.completed 
                              ? 'text-green-700' 
                              : stage.error
                                ? 'text-red-700'
                                : 'text-foreground'
                        }`}>
                          {stage.name}
                        </p>
                        {stage.active && (
                          <div className="flex space-x-1">
                            <div className="w-1 h-1 bg-primary rounded-full animate-bounce" style={{animationDelay: '0ms'}} />
                            <div className="w-1 h-1 bg-primary rounded-full animate-bounce" style={{animationDelay: '150ms'}} />
                            <div className="w-1 h-1 bg-primary rounded-full animate-bounce" style={{animationDelay: '300ms'}} />
                          </div>
                        )}
                      </div>
                      <p className={`text-xs truncate ${
                        stage.error ? 'text-red-600' : 'text-muted-foreground'
                      }`}>
                        {stage.error || stage.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* File Processing Info */}
            <div className="bg-muted/50 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Processing Files</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {selectedFiles.map((file, index) => (
                  <div key={index} className="flex items-center justify-between text-xs bg-background rounded px-2 py-1">
                    <span className="truncate">{file.name}</span>
                    <span className="text-muted-foreground ml-2">
                      {(file.size / 1024 / 1024).toFixed(1)} MB
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-6'>
            <div className='space-y-6'>
              {/* Tutor Name */}
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tutor Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='e.g., Math Professor, Python Coding Expert'
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Give your AI tutor a descriptive name
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* PDF File Upload */}
              <div className='space-y-3'>
                <FormLabel>Upload PDF Materials</FormLabel>
                <div className='rounded-lg border-2 border-dashed border-gray-300 p-6'>
                  <div className='text-center'>
                    <FileText className='mx-auto h-12 w-12 text-gray-400' />
                    <div className='mt-4'>
                      <label htmlFor='pdf-upload' className='cursor-pointer'>
                        <Button
                          type='button'
                          variant='outline'
                          className='w-full'
                          asChild
                        >
                          <span>
                            <Upload className='mr-2 h-4 w-4' />
                            Select PDF Files
                          </span>
                        </Button>
                        <input
                          id='pdf-upload'
                          type='file'
                          multiple
                          accept='.pdf'
                          className='hidden'
                          onChange={(e) => handleFileSelect(e.target.files)}
                        />
                      </label>
                    </div>
                    <p className='mt-2 text-sm text-gray-500'>
                      Upload PDF files containing the knowledge you want the
                      tutor to learn from
                    </p>
                  </div>
                </div>

                {/* Selected Files Display */}
                {selectedFiles.length > 0 && (
                  <div className='mt-3 space-y-2'>
                    <p className='text-sm font-medium text-gray-700'>
                      Selected Files:
                    </p>
                    <div className='space-y-1'>
                      {selectedFiles.map((file, index) => (
                        <div
                          key={index}
                          className='flex items-center justify-between rounded bg-gray-50 px-3 py-2'
                        >
                          <div className='flex items-center'>
                            <FileText className='mr-2 h-4 w-4 text-red-500' />
                            <span className='truncate text-sm'>
                              {file.name}
                            </span>
                          </div>
                          <span className='text-xs text-gray-500'>
                            {(file.size / 1024 / 1024).toFixed(2)} MB
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type='submit' disabled={isLoading}>
                {isLoading ? 'Processing Content...' : 'Create Tutor'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
        )}

        {/* Progress View Footer */}
        {showProgress && (
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              disabled={true}
              className="cursor-not-allowed opacity-50"
            >
              Processing...
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
