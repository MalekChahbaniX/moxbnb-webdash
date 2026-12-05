import { api } from '@/lib/api';

// Types for authentication
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  role?: 'GUEST' | 'CLIENT' | 'HOST' | 'PROVIDER' | 'ADMIN';
  // Provider specific fields
  serviceTypes?: string[];
  companyName?: string;
  specialization?: string;
  experience?: string;
  // Host specific fields
  propertyTypes?: string[];
  address?: string;
  city?: string;
  description?: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: {
    token?: string;
    refreshToken?: string;
    user?: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      role: string;
      isVerified?: boolean;
      avatar?: string;
    };
  };
}

// Authentication service
export const authService = {
  // Login user
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/login', credentials);
      
      if (response.data.success && response.data.data?.token) {
        // Store tokens in localStorage
        localStorage.setItem('token', response.data.data.token);
        if (response.data.data.refreshToken) {
          localStorage.setItem('refreshToken', response.data.data.refreshToken);
        }
        
        // Store user data
        if (response.data.data.user) {
          localStorage.setItem('user', JSON.stringify(response.data.data.user));
        }
      }
      
      return response.data;
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Login failed';
      throw new Error(errorMessage);
    }
  },

  // Register new user
  async register(userData: RegisterData): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/register', userData);
      
      if (response.data.success && response.data.data?.token) {
        // Store tokens in localStorage
        localStorage.setItem('token', response.data.data.token);
        if (response.data.data.refreshToken) {
          localStorage.setItem('refreshToken', response.data.data.refreshToken);
        }
        
        // Store user data
        if (response.data.data.user) {
          localStorage.setItem('user', JSON.stringify(response.data.data.user));
        }
      }
      
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      const errorMessage =
        data?.code === 'REGISTRATIONS_CLOSED' ? 'Les inscriptions sont temporairement fermées.'
        : data?.code === 'PASSWORD_TOO_SHORT' ? `Le mot de passe doit contenir au moins ${data.minLength} caractères.`
        : data?.code === 'MAINTENANCE' ? data.error
        : data?.error || data?.message || 'Registration failed';
      throw new Error(errorMessage);
    }
  },

  async verifyEmail(token: string): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/verify-email', { token });
      return response.data;
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || 'Email verification failed';
      throw new Error(errorMessage);
    }
  },

  async forgotPassword(email: string): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/forgot-password', { email });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || "La demande n'a pas pu être envoyée. Réessayez.");
    }
  },

  async resetPassword(token: string, newPassword: string): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/reset-password', { token, newPassword });
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      if (data?.code === 'PASSWORD_TOO_SHORT') {
        throw new Error(`Le mot de passe doit contenir au moins ${data.minLength} caractères.`);
      }
      if (data?.code === 'INVALID_TOKEN') {
        throw new Error('Ce lien est invalide ou a expiré. Demandez un nouveau lien.');
      }
      if (data?.code === 'MAINTENANCE') {
        throw new Error(data.error);
      }
      throw new Error(data?.error || 'Le mot de passe n\'a pas pu être changé.');
    }
  },

  async resendVerification(email: string): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/resend-verification', { email });
      return response.data;
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || 'Could not resend verification email';
      throw new Error(errorMessage);
    }
  },

  // Logout user.
  // The local session is cleared FIRST, synchronously: even if the page
  // navigates away right after (e.g. admin "Logout" button), the user is
  // really logged out. The server is then notified in the background.
  async logout(): Promise<void> {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    ['token', 'refreshToken', 'user'].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
    if (!token) return;
    try {
      await api.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
    } catch (error) {
      // The local session is already cleared: a failed API call is not blocking.
      console.error('Logout API call failed:', error);
    }
  },

  // Get current user
  async getCurrentUser(): Promise<any> {
    try {
      const response = await api.get('/auth/me');
      return response.data;
    } catch (error) {
      throw new Error('Failed to get current user');
    }
  },

  // Refresh token
  async refreshToken(): Promise<AuthResponse> {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await api.post<AuthResponse>('/auth/refresh-token', {
        refreshToken,
      });

      if (response.data.success && response.data.data?.token) {
        localStorage.setItem('token', response.data.data.token);
        if (response.data.data.refreshToken) {
          localStorage.setItem('refreshToken', response.data.data.refreshToken);
        }
      }

      return response.data;
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Token refresh failed';
      throw new Error(errorMessage);
    }
  },

  // Check if user is authenticated
  isAuthenticated(): boolean {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    return !!token;
  },

  // Get stored user data
  getUser(): any {
    const userStr = localStorage.getItem('user') || sessionStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  // Get auth token
  getToken(): string | null {
    return localStorage.getItem('token') || sessionStorage.getItem('token');
  },
};

export default authService;
