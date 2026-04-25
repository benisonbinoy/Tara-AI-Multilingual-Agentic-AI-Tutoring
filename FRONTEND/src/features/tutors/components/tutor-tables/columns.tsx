'use client';
import { DataTableColumnHeader } from '@/components/ui/table/data-table-column-header';
import { Tutor } from '@/lib/api/tutors';
import { Column, ColumnDef } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { IconFile, IconDatabase, IconVolume, IconVideo, IconEdit, IconTrash } from '@tabler/icons-react';
import { deleteTutor } from '@/lib/api/tutors';

export const columns: ColumnDef<Tutor>[] = [
  {
    accessorKey: 'name',
    header: ({ column }: { column: Column<Tutor, unknown> }) => (
      <DataTableColumnHeader column={column} title='Tutor Name' />
    ),
    cell: ({ cell }) => (
      <div className='font-medium text-gray-900 min-w-[150px]'>{cell.getValue<string>()}</div>
    ),
    size: 200,
    meta: {
      label: 'Name',
      placeholder: 'Search tutors...',
      variant: 'text'
    },
    enableColumnFilter: true
  },
  {
    accessorKey: 'content',
    header: ({ column }: { column: Column<Tutor, unknown> }) => (
      <DataTableColumnHeader column={column} title='Content Sources' />
    ),
    size: 180,
    cell: ({ row }) => {
      const tutor = row.original;
      const pdfCount = tutor.pdfFiles?.length || 0;
      const collectionCount = tutor.collectionIds?.length || 0;

      return (
        <div className='flex items-center gap-3 min-w-[140px]'>
          {pdfCount > 0 && (
            <div
              className='flex items-center gap-1.5 px-2 py-1 bg-red-50 border border-red-200 rounded-md'
              title={`${pdfCount} PDF file${pdfCount > 1 ? 's' : ''}`}
            >
              <IconFile className='h-3.5 w-3.5 text-red-600' />
              <span className='text-xs font-medium text-red-700'>{pdfCount} PDF{pdfCount > 1 ? 's' : ''}</span>
            </div>
          )}
          {collectionCount > 0 && (
            <div
              className='flex items-center gap-1.5 px-2 py-1 bg-blue-50 border border-blue-200 rounded-md'
              title={`${collectionCount} vectorized collection${collectionCount > 1 ? 's' : ''}`}
            >
              <IconDatabase className='h-3.5 w-3.5 text-blue-600' />
              <span className='text-xs font-medium text-blue-700'>{collectionCount} DB{collectionCount > 1 ? 's' : ''}</span>
            </div>
          )}
          {pdfCount === 0 && collectionCount === 0 && (
            <span className='text-muted-foreground text-xs px-2 py-1 bg-gray-50 border border-gray-200 rounded-md'>No content</span>
          )}
        </div>
      );
    }
  },
  {
    id: 'actions',
    header: ({ column }: { column: Column<Tutor, unknown> }) => (
      <DataTableColumnHeader column={column} title='Actions' />
    ),
    size: 320,
    cell: ({ row }) => {
      const tutor = row.original;

      return (
        <div className='flex items-center gap-2 flex-wrap min-w-[300px]'>
          <Button
            variant='ghost'
            size='sm'
            className='h-8 px-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-300 transition-all duration-200'
            onClick={() => {
              window.location.href = `/agent/${tutor.tutorId || tutor._id}`;
            }}
            title='Audio Chat'
          >
            <IconVolume className='h-3.5 w-3.5 text-blue-600 mr-1.5' />
            <span className='text-xs font-medium text-blue-700'>Audio</span>
          </Button>

          <Button
            variant='ghost'
            size='sm'
            className='h-8 px-3 bg-purple-50 hover:bg-purple-100 border border-purple-200 hover:border-purple-300 transition-all duration-200'
            onClick={() => {
              window.location.href = `/tutor/${tutor.tutorId || tutor._id}/video`;
            }}
            title='Video Chat'
          >
            <IconVideo className='h-3.5 w-3.5 text-purple-600 mr-1.5' />
            <span className='text-xs font-medium text-purple-700'>Video</span>
          </Button>

          <Button
            variant='ghost'
            size='sm'
            className='h-8 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 hover:border-emerald-300 transition-all duration-200'
            onClick={() => {
              window.location.href = `/dashboard/tutor/${tutor._id}`;
            }}
            title='Edit Tutor'
          >
            <IconEdit className='h-3.5 w-3.5 text-emerald-600 mr-1.5' />
            <span className='text-xs font-medium text-emerald-700'>Edit</span>
          </Button>

          <Button
            variant='ghost'
            size='sm'
            className='h-8 px-3 bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-300 transition-all duration-200'
            onClick={async () => {
              if (confirm('Are you sure you want to delete this tutor?')) {
                try {
                  const response = await deleteTutor(tutor._id);
                  if (response.success) {
                    window.location.reload();
                  } else {
                    alert('Failed to delete tutor');
                  }
                } catch (error) {
                  console.error('Error deleting tutor:', error);
                  alert('Failed to delete tutor');
                }
              }
            }}
            title='Delete Tutor'
          >
            <IconTrash className='h-3.5 w-3.5 text-red-600 mr-1.5' />
            <span className='text-xs font-medium text-red-700'>Delete</span>
          </Button>
        </div>
      );
    }
  }
];
