const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export interface DashboardStats {
  totalTutors: number;
  totalConversations: number;
  recentTutors: number;
  tutorsWithContent: number;
  tutorGrowth: number;
  lastUpdated: string;
}

export interface ActivityItem {
  id: string;
  type: string;
  title: string;
  description: string;
  timestamp: string;
  status: string;
}

export interface DashboardStatsResponse {
  success: boolean;
  message: string;
  data: DashboardStats;
}

export interface ActivityResponse {
  success: boolean;
  message: string;
  data: ActivityItem[];
}

// Get dashboard statistics
export async function getDashboardStats(): Promise<DashboardStatsResponse> {
  const response = await fetch(`${API_BASE_URL}/dashboard/stats`);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch dashboard stats: ${response.statusText}`);
  }
  
  return response.json();
}

// Get recent learning activity
export async function getRecentActivity(): Promise<ActivityResponse> {
  const response = await fetch(`${API_BASE_URL}/dashboard/activity`);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch recent activity: ${response.statusText}`);
  }
  
  return response.json();
}