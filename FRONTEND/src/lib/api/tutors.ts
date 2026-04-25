const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export interface Tutor {
  _id: string;
  tutorId: string;
  name: string;
  specialization?: string;
  context?: string;
  collectionIds: string[];
  pdfFiles: {
    originalName: string;
    size: number;
    processedAt: string;
  }[];
  // YouTube functionality removed
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTutorRequest {
  name: string;
  specialization: string;
  context: string;
  systemPrompt?: string;
  chromaCollectionId?: string;
}

export interface TutorsResponse {
  success: boolean;
  message: string;
  data: {
    tutors: Tutor[];
    pagination: {
      current: number;
      limit: number;
      total: number;
      pages: number;
    };
  };
}

export interface TutorResponse {
  success: boolean;
  message: string;
  data: Tutor;
}

// Get all tutors
export async function getTutors(params?: {
  page?: number;
  limit?: number;
  specialization?: string;
  search?: string;
}): Promise<TutorsResponse> {
  const searchParams = new URLSearchParams();

  if (params?.page) searchParams.append('page', params.page.toString());
  if (params?.limit) searchParams.append('limit', params.limit.toString());
  if (params?.specialization)
    searchParams.append('specialization', params.specialization);
  if (params?.search) searchParams.append('search', params.search);

  const response = await fetch(
    `${API_BASE_URL}/tutor?${searchParams.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch tutors: ${response.statusText}`);
  }

  return response.json();
}

// Get single tutor by ID
export async function getTutorById(id: string): Promise<TutorResponse> {
  const response = await fetch(`${API_BASE_URL}/tutor/${id}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch tutor: ${response.statusText}`);
  }

  return response.json();
}

// Create new tutor
export async function createTutor(
  data: CreateTutorRequest
): Promise<TutorResponse> {
  const response = await fetch(`${API_BASE_URL}/tutor`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to create tutor');
  }

  return response.json();
}

// Update tutor
export async function updateTutor(
  id: string,
  data: Partial<CreateTutorRequest>
): Promise<TutorResponse> {
  const response = await fetch(`${API_BASE_URL}/tutor/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to update tutor');
  }

  return response.json();
}

// Delete tutor
export async function deleteTutor(
  id: string
): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`${API_BASE_URL}/tutor/${id}`, {
    method: 'DELETE'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to delete tutor');
  }

  return response.json();
}
