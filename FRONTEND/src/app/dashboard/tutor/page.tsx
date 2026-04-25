'use client';
import { useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Separator } from '@/components/ui/separator';
import TutorListingPage from '@/features/tutors/components/tutor-listing';
import { TutorPageHeader } from '@/features/tutors/components/tutor-page-header';

export default function Page() {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleTutorCreated = () => {
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <PageContainer scrollable={false}>
      <div className='flex flex-1 flex-col space-y-4'>
        <TutorPageHeader onTutorCreated={handleTutorCreated} />
        <Separator />
        <TutorListingPage key={refreshKey} />
      </div>
    </PageContainer>
  );
}
