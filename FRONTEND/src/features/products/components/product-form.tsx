'use client';

import { FileUploader } from '@/components/file-uploader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AITutor } from '@/constants/mock-api';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

const MAX_FILE_SIZE = 5000000;
const ACCEPTED_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

const formSchema = z.object({
  name: z.string().min(2, {
    message: 'AI Tutor name must be at least 2 characters.'
  }),
  contextFiles: z
    .any()
    .optional()
    .refine(
      (files) => !files || files?.length <= 10,
      'Maximum 10 files allowed.'
    )
    .refine(
      (files) => !files || files?.every((file: File) => file?.size <= MAX_FILE_SIZE),
      `Max file size is 5MB per file.`
    )
    .refine(
      (files) => !files || files?.every((file: File) => ACCEPTED_FILE_TYPES.includes(file?.type)),
      'Only PDF, images, and document files are accepted.'
    ),
  contextLinks: z.string().optional(),
  contextPdfs: z
    .any()
    .optional()
    .refine(
      (files) => !files || files?.length <= 5,
      'Maximum 5 PDF files allowed.'
    )
    .refine(
      (files) => !files || files?.every((file: File) => file?.size <= MAX_FILE_SIZE),
      `Max file size is 5MB per file.`
    )
    .refine(
      (files) => !files || files?.every((file: File) => file?.type === 'application/pdf'),
      'Only PDF files are accepted.'
    )
});

export default function ProductForm({
  initialData,
  pageTitle
}: {
  initialData: AITutor | null;
  pageTitle: string;
}) {
  const defaultValues = {
    name: initialData?.name || '',
    contextFiles: undefined,
    contextLinks: initialData?.contextLinks || '',
    contextPdfs: undefined
  };

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    values: defaultValues
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    // Generate a temporary session ID for now (backend will handle this later)
    const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    
    // Redirect to tutor session page
    window.location.href = `/tutor/${sessionId}`;
  }

  return (
    <Card className='mx-auto w-full'>
      <CardHeader>
        <CardTitle className='text-left text-2xl font-bold'>
          {pageTitle}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
            <FormField
              control={form.control}
              name='name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>AI Tutor Name</FormLabel>
                  <FormControl>
                    <Input placeholder='Enter AI tutor name' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='contextPdfs'
              render={({ field }) => (
                <div className='space-y-6'>
                  <FormItem className='w-full'>
                    <FormLabel>Context PDFs (Max 5 files)</FormLabel>
                    <FormControl>
                      <FileUploader
                        value={field.value}
                        onValueChange={field.onChange}
                        maxFiles={5}
                        maxSize={5 * 1024 * 1024}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                </div>
              )}
            />

            <FormField
              control={form.control}
              name='contextFiles'
              render={({ field }) => (
                <div className='space-y-6'>
                  <FormItem className='w-full'>
                    <FormLabel>Context Files (Max 10 files)</FormLabel>
                    <FormControl>
                      <FileUploader
                        value={field.value}
                        onValueChange={field.onChange}
                        maxFiles={10}
                        maxSize={5 * 1024 * 1024}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                </div>
              )}
            />

            <FormField
              control={form.control}
              name='contextLinks'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Context Links</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder='Enter relevant URLs (one per line)'
                      className='resize-none'
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type='submit'>Create AI Tutor Session</Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
