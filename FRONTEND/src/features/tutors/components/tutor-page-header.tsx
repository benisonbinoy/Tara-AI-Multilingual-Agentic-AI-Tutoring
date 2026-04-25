'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { IconPlus } from '@tabler/icons-react';
import { CreateTutorDialog } from './create-tutor-dialog';

interface TutorPageHeaderProps {
  onTutorCreated?: () => void;
}

export function TutorPageHeader({ onTutorCreated }: TutorPageHeaderProps) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  return (
    <>
      <div className='flex items-start justify-between'>
        <Heading
          title='AI Tutors'
          description='Create and manage AI tutors with specialized knowledge and context for personalized learning experiences.'
        />
        <Button
          onClick={() => setCreateDialogOpen(true)}
          className='text-xs md:text-sm'
        >
          <IconPlus className='mr-2 h-4 w-4' /> Create New Tutor
        </Button>
      </div>

      <CreateTutorDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onTutorCreated={onTutorCreated}
      />
    </>
  );
}
