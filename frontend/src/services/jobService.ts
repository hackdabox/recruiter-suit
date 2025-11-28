import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL
  ? `${process.env.REACT_APP_API_URL}/api`
  : 'http://localhost:5000/api';

// Outlook OAuth2 configuration
export const OUTLOOK_CONFIG = {
  clientId: 'a56f8e7f-3970-4f0a-b3b5-016e4a623ec1',
  authority: 'https://login.microsoftonline.com/b3235290-db90-4365-b033-ae68284de5bd',
  redirectUri: 'http://localhost:5000/api/outlook/callback',
  scopes: ['User.Read', 'Mail.Read']
};

export interface Job {
  _id: string;
  title: string;
  company: string;
  description?: string;
  requirements?: {
    skills: string[];
    experience: number;
    education: string[];
    certifications: string[];
  };
  keywords?: string[];
  createdAt: string;
}

export const jobService = {
  uploadJD: async (file: File, company?: string) => {
    const formData = new FormData();
    formData.append('jd', file);
    if (company) formData.append('company', company);

    try {
      const response = await axios.post(`${API_BASE_URL}/jobs/upload`, formData, {
        headers: { 
          'Content-Type': 'multipart/form-data' 
        },
      });
      return response.data;
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  },

  importText: async (
    text: string,
    options?: { company?: string; title?: string; fileName?: string }
  ) => {
    const payload: Record<string, any> = { text };
    if (options?.company) payload.company = options.company;
    if (options?.title) payload.title = options.title;
    if (options?.fileName) payload.fileName = options.fileName;

    try {
      const response = await axios.post(`${API_BASE_URL}/jobs/import-text`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });
      return response.data;
    } catch (error) {
      console.error('Import text error:', error);
      throw error;
    }
  },

  getAllJobs: async () => {
    const response = await axios.get(`${API_BASE_URL}/jobs`);
    return response.data;
  },

  getJob: async (id: string) => {
    const response = await axios.get(`${API_BASE_URL}/jobs/${id}`);
    return response.data;
  },

  // Outlook integration
  initiateOutlookAuth: async (email: string) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/outlook/initiate-auth`, { email });
      return response.data;
    } catch (error) {
      console.error('Outlook auth error:', error);
      throw error;
    }
  },

  importFromOutlook: async (email: string) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/outlook/import`, { email });
      return response.data;
    } catch (error) {
      console.error('Outlook import error:', error);
      throw error;
    }
  },

  getOutlookAuthStatus: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/outlook/auth-status`);
      return response.data;
    } catch (error) {
      console.error('Error checking Outlook auth status:', error);
      return { authenticated: false };
    }
  }
};