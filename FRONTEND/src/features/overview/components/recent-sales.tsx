'use client';

import { useState, useEffect } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription
} from '@/components/ui/card';
import { getRecentActivity, type ActivityItem } from '@/lib/api/dashboard';
import { IconLoader2, IconRobot, IconFileText, IconBrain } from '@tabler/icons-react';

export function RecentSales() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchActivity() {
      try {
        setLoading(true);
        const response = await getRecentActivity();
        setActivities(response.data);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load activity data');
        console.error('Error fetching recent activity:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchActivity();
  }, []);

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'tutor_created':
        return <IconRobot className="h-4 w-4" />;
      case 'lesson_completed':
        return <IconFileText className="h-4 w-4" />;
      default:
        return <IconBrain className="h-4 w-4" />;
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    return 'Just now';
  };

  return (
    <Card className='h-full'>
      <CardHeader>
        <CardTitle>Recent Learning Activity</CardTitle>
        <CardDescription>Your latest AI tutor interactions and progress.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className='flex items-center justify-center py-8'>
            <IconLoader2 className='h-6 w-6 animate-spin' />
          </div>
        ) : error ? (
          <div className='text-center py-8'>
            <p className='text-sm text-muted-foreground'>Failed to load activity</p>
          </div>
        ) : activities.length === 0 ? (
          <div className='text-center py-8'>
            <IconRobot className='mx-auto h-12 w-12 text-muted-foreground mb-4' />
            <p className='text-sm text-muted-foreground'>No recent activity</p>
            <p className='text-xs text-muted-foreground'>Create an AI tutor to get started!</p>
          </div>
        ) : (
          <div className='space-y-8'>
            {activities.map((activity, index) => (
              <div key={activity.id || index} className='flex items-center'>
                <Avatar className='h-9 w-9'>
                  <AvatarFallback className='bg-primary/10 text-primary'>
                    {getActivityIcon(activity.type)}
                  </AvatarFallback>
                </Avatar>
                <div className='ml-4 space-y-1'>
                  <p className='text-sm leading-none font-medium'>{activity.title}</p>
                  <p className='text-muted-foreground text-sm'>{activity.description}</p>
                </div>
                <div className='ml-auto text-right'>
                  <div className='text-xs font-medium text-green-600'>{activity.status}</div>
                  <div className='text-xs text-muted-foreground'>{formatTime(activity.timestamp)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}