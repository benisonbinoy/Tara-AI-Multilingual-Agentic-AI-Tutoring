'use client';
import { DataTableColumnHeader } from '@/components/ui/table/data-table-column-header';
import { AITutor } from '@/constants/data';
import { Column, ColumnDef } from '@tanstack/react-table';
import Image from 'next/image';
import { CellAction } from './cell-action';

export const columns: ColumnDef<AITutor>[] = [
  {
    accessorKey: 'photo_url',
    header: 'IMAGE',
    cell: ({ row }) => {
      return (
        <div className='relative aspect-square'>
          <Image
            src={row.getValue('photo_url')}
            alt={row.getValue('name')}
            fill
            className='rounded-lg'
          />
        </div>
      );
    }
  },
  {
    id: 'name',
    accessorKey: 'name',
    header: ({ column }: { column: Column<AITutor, unknown> }) => (
      <DataTableColumnHeader column={column} title='AI Tutor Name' />
    ),
    cell: ({ cell }) => <div>{cell.getValue<AITutor['name']>()}</div>,
    meta: {
      label: 'Name',
      placeholder: 'Search AI tutors...',
      variant: 'text'
    },
    enableColumnFilter: true
  },
  {
    accessorKey: 'contextLinks',
    header: 'CONTEXT LINKS',
    cell: ({ row }) => {
      const links = row.getValue('contextLinks') as string;
      if (!links) return <div className='text-muted-foreground'>No links</div>;
      
      const linkCount = links.split('\n').filter(link => link.trim()).length;
      return <div className='text-sm'>{linkCount} link{linkCount !== 1 ? 's' : ''}</div>;
    }
  },
  {
    accessorKey: 'created_at',
    header: 'CREATED',
    cell: ({ row }) => {
      const date = new Date(row.getValue('created_at'));
      return <div className='text-sm'>{date.toLocaleDateString()}</div>;
    }
  },
  {
    id: 'actions',
    cell: ({ row }) => <CellAction data={row.original} />
  }
];
