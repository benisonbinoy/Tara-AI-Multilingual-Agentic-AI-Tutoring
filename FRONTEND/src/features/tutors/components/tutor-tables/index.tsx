'use client';

import { DataTable } from '@/components/ui/table/data-table';
import { DataTableSearchableColumn, DataTableViewOptionsColumn } from '@/types';
import { Tutor } from '@/lib/api/tutors';
import { columns } from './columns';
import { useDataTable } from '@/hooks/use-data-table';
import { ColumnDef } from '@tanstack/react-table';

interface TutorTableProps {
  data: Tutor[];
  totalItems: number;
  columns: ColumnDef<Tutor>[];
}

export function TutorTable({ data, totalItems, columns }: TutorTableProps) {
  const { table } = useDataTable({
    data,
    columns,
    pageCount: Math.ceil(totalItems / 10), // Assuming 10 items per page
    searchableColumns: [
      {
        id: 'name' as keyof Tutor,
        title: 'Name'
      },
      {
        id: 'specialization' as keyof Tutor,
        title: 'Specialization'
      }
    ] satisfies DataTableSearchableColumn<Tutor>[],
    viewOptionsColumns: [
      {
        id: 'name' as keyof Tutor,
        title: 'Name'
      },
      {
        id: 'specialization' as keyof Tutor,
        title: 'Specialization'
      },
      {
        id: 'active' as keyof Tutor,
        title: 'Status'
      },
      {
        id: 'createdAt' as keyof Tutor,
        title: 'Created'
      }
    ] satisfies DataTableViewOptionsColumn<Tutor>[]
  });

  return (
    <DataTable
      table={table}
      columns={columns}
      searchableColumns={[
        {
          id: 'name' as keyof Tutor,
          title: 'Name'
        }
      ]}
      viewOptionsColumns={[
        {
          id: 'name' as keyof Tutor,
          title: 'Name'
        },
        {
          id: 'specialization' as keyof Tutor,
          title: 'Specialization'
        }
      ]}
      totalItems={totalItems}
    />
  );
}
