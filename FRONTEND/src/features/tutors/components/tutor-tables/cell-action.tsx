'use client';
import { AlertModal } from '@/components/modal/alert-modal';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Tutor, deleteTutor } from '@/lib/api/tutors';
import { Edit, MoreHorizontal, Trash, Volume2, Video } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/use-toast';

interface CellActionProps {
  data: Tutor;
}

export const CellAction: React.FC<CellActionProps> = ({ data }) => {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const onConfirm = async () => {
    try {
      setLoading(true);
      const response = await deleteTutor(data._id);

      if (response.success) {
        toast.success('Tutor deleted successfully');
        router.refresh();
      } else {
        throw new Error('Failed to delete tutor');
      }
    } catch (error) {
      console.error('Error deleting tutor:', error);
      toast.error('Failed to delete tutor. Please try again.');
    } finally {
      setLoading(false);
      setOpen(false);
    }
  };

  return (
    <>
      <AlertModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={onConfirm}
        loading={loading}
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant='ghost' className='h-8 w-8 p-0'>
            <span className='sr-only'>Open menu</span>
            <MoreHorizontal className='h-4 w-4' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuLabel>Actions</DropdownMenuLabel>

          <DropdownMenuItem
            onClick={() => {
              // Route to the agent page for audio-only interface
              router.push(`/agent/${data.tutorId || data._id}`);
            }}
          >
            <Volume2 className='mr-2 h-4 w-4' />
            Audio only
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              router.push(`/tutor/${data.tutorId || data._id}/video`);
            }}
          >
            <Video className='mr-2 h-4 w-4' />
            Include Video
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => router.push(`/dashboard/tutor/${data._id}`)}
          >
            <Edit className='mr-2 h-4 w-4' /> Update
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setOpen(true)}>
            <Trash className='mr-2 h-4 w-4' /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
