import axios from 'axios';
import type {
  ApiResponse,
  HealthResponse,
  CollectionsResponse,
  PivotQuery,
  PivotData,
  UserProfile,
  FileUploadResponse,
  FieldInfo
} from '@/types';

class ApiService {
  private baseURL: string;

  constructor() {
    this.baseURL = (import.meta as any).env?.VITE_API_BASE || '/api';
  }

  setBaseURL(url: string) {
    this.baseURL = url;
  }

  private async request<T>(method: string, endpoint: string, data?: any): Promise<T> {
    try {
      const response = await axios({
        method,
        url: `${this.baseURL}${endpoint}`,
        data,
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        throw new Error(error.response?.data?.error || error.message);
      }
      throw error;
    }
  }

  async checkHealth(): Promise<HealthResponse> {
    return this.request<HealthResponse>('GET', '/health');
  }

  async getCollections(): Promise<CollectionsResponse> {
    return this.request<CollectionsResponse>('GET', '/collections');
  }

  async queryPivot(query: PivotQuery): Promise<PivotData> {
    return this.request<PivotData>('POST', '/query', query);
  }

  async peekData(collection: string, limit: number = 50): Promise<any[]> {
    return this.request<any[]>('POST', '/peek', { collection, limit });
  }

  async uploadFile(file: File, options: {
    sheet?: string;
    startRow?: number;
  } = {}): Promise<FileUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    if (options.sheet) formData.append('sheet', options.sheet);
    if (options.startRow) formData.append('startRow', options.startRow.toString());

    const response = await axios.post(`${this.baseURL}/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async exportToCSV(data: any[]): Promise<Blob> {
    const response = await axios.post(`${this.baseURL}/export/csv`, data, {
      responseType: 'blob',
    });
    return response.data;
  }

  // User preferences
  async getUserProfiles(userId: string): Promise<UserProfile[]> {
    return this.request<UserProfile[]>('GET', `/prefs/${userId}`);
  }

  async saveUserProfile(userId: string, profile: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserProfile> {
    return this.request<UserProfile>('POST', `/prefs/${userId}`, profile);
  }

  async deleteUserProfile(userId: string, profileId: string): Promise<ApiResponse> {
    return this.request<ApiResponse>('DELETE', `/prefs/${userId}/${profileId}`);
  }

  // Field discovery
  async getFields(collection: string): Promise<FieldInfo[]> {
    return this.request<FieldInfo[]>('GET', `/fields/${collection}`);
  }

  // Utility methods
  formatNumber(value: number, format?: { decimals?: number; prefix?: string; suffix?: string }): string {
    if (format) {
      const { decimals = 2, prefix = '', suffix = '' } = format;
      return `${prefix}${value.toFixed(decimals)}${suffix}`;
    }
    return value.toString();
  }

  downloadFile(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
}

export const apiService = new ApiService();