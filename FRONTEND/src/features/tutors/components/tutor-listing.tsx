'use client';

import { useEffect, useState } from 'react';
import { getTutors, Tutor } from '@/lib/api/tutors';
import { TutorTable } from './tutor-tables';
import { columns } from './tutor-tables/columns';
import { useToast } from '@/components/ui/use-toast';
import { useSearchParams } from 'next/navigation';

type TutorListingPageProps = {};

export default function TutorListingPage({}: TutorListingPageProps) {
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [totalTutors, setTotalTutors] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const searchParams = useSearchParams();

  // Get search params using Next.js useSearchParams hook
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search');
  const pageLimit = Number(searchParams.get('limit')) || 10;
  const specialization = searchParams.get('specialization');

  const fetchTutors = async () => {
    try {
      setIsLoading(true);
      const response = await getTutors({
        page,
        limit: pageLimit,
        search: search || undefined,
        specialization: specialization || undefined
      });

      if (response.success) {
        setTutors(response.data.tutors);
        setTotalTutors(response.data.pagination.total);
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      console.error('Error fetching tutors:', error);
      toast.error('Failed to fetch tutors. Please try again.');
      setTutors([]);
      setTotalTutors(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTutors();
  }, [page, search, pageLimit, specialization, toast]);

  if (isLoading) {
    return (
      <div className='flex h-64 items-center justify-center'>
        <div className='h-8 w-8 animate-spin rounded-full border-b-2 border-gray-900'></div>
      </div>
    );
  }

  return (
    <TutorTable data={tutors} totalItems={totalTutors} columns={columns} />
  );
}
