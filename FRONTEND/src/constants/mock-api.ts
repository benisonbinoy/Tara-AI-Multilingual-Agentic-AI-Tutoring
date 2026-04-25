////////////////////////////////////////////////////////////////////////////////
// 🛑 Nothing in here has anything to do with Nextjs, it's just a fake database
////////////////////////////////////////////////////////////////////////////////

import { faker } from '@faker-js/faker';
import { matchSorter } from 'match-sorter'; // For filtering

export const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Define the shape of AI Tutor data
export type AITutor = {
  photo_url: string;
  name: string;
  created_at: string;
  id: number;
  updated_at: string;
  contextFiles?: FileList;
  contextLinks?: string;
  contextPdfs?: FileList;
};

// Mock AI tutor data store
export const fakeProducts = {
  records: [] as AITutor[], // Holds the list of AI tutor objects

  // Initialize with sample data
  initialize() {
    const sampleProducts: AITutor[] = [];
    function generateRandomAITutorData(id: number): AITutor {
      const categories = [
        'Mathematics',
        'Science',
        'Language Arts',
        'Computer Science',
        'History',
        'Geography',
        'Art & Design',
        'Music'
      ];

      const aiTutorNames = [
        'MathMaster AI',
        'ScienceSage AI',
        'GrammarGuide AI',
        'CodeCoach AI',
        'HistoryHelper AI',
        'GeoGuide AI',
        'ArtAssistant AI',
        'MusicMentor AI',
        'PhysicsPal AI',
        'ChemistryCoach AI',
        'LiteratureLover AI',
        'AlgebraAce AI'
      ];

      const aiTutorDescriptions = [
        'Personalized AI tutor specializing in advanced mathematical concepts and problem-solving techniques.',
        'Interactive science tutor covering physics, chemistry, and biology with hands-on experiments.',
        'Expert language arts tutor focusing on grammar, writing skills, and literary analysis.',
        'Programming mentor teaching multiple languages from beginner to advanced levels.',
        'Historical knowledge guide bringing past events to life through interactive storytelling.',
        'Geography expert helping students explore world cultures and geographical phenomena.',
        'Creative arts tutor inspiring students in drawing, painting, and digital design.',
        'Music theory and practice instructor covering composition, theory, and performance.'
      ];

      return {
        id,
        name: faker.helpers.arrayElement(aiTutorNames),
        created_at: faker.date
          .between({ from: '2022-01-01', to: '2023-12-31' })
          .toISOString(),
        photo_url: `https://api.slingacademy.com/public/sample-products/${id}.png`,
        updated_at: faker.date.recent().toISOString(),
        contextLinks: faker.internet.url()
      };
    }

    // Generate remaining records
    for (let i = 1; i <= 20; i++) {
      sampleProducts.push(generateRandomAITutorData(i));
    }

    this.records = sampleProducts;
  },

  // Get all AI tutors with optional category filtering and search
  async getAll({
    categories = [],
    search
  }: {
    categories?: string[];
    search?: string;
  }) {
    let tutors = [...this.records];

    // Search functionality across name field
    if (search) {
      tutors = matchSorter(tutors, search, {
        keys: ['name']
      });
    }

    return tutors;
  },

  // Get paginated results with optional category filtering and search
  async getAITutors({
    page = 1,
    limit = 10,
    categories,
    search
  }: {
    page?: number;
    limit?: number;
    categories?: string;
    search?: string;
  }) {
    await delay(1000);
    const categoriesArray = categories ? categories.split('.') : [];
    const allTutors = await this.getAll({
      categories: categoriesArray,
      search
    });
    const totalTutors = allTutors.length;

    // Pagination logic
    const offset = (page - 1) * limit;
    const paginatedTutors = allTutors.slice(offset, offset + limit);

    // Mock current time
    const currentTime = new Date().toISOString();

    // Return paginated response
    return {
      success: true,
      time: currentTime,
      message: 'Sample data for testing and learning purposes',
      total_products: totalTutors,
      offset,
      limit,
      products: paginatedTutors
    };
  },

  // Get a specific AI tutor by its ID
  async getTutorById(id: number) {
    await delay(1000); // Simulate a delay

    // Find the AI tutor by its ID
    const tutor = this.records.find((tutor) => tutor.id === id);

    if (!tutor) {
      return {
        success: false,
        message: `AI Tutor with ID ${id} not found`
      };
    }

    // Mock current time
    const currentTime = new Date().toISOString();

    return {
      success: true,
      time: currentTime,
      message: `AI Tutor with ID ${id} found`,
      product: tutor
    };
  }
};

// Initialize sample AI tutors
fakeProducts.initialize();
