import { apiService } from '@/services/api';
import { Collection, FieldInfo } from '@/types';
import { CollectionsCache, CollectionFieldsCache } from '../types';

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export interface FetchCollectionsParams {
  forceRefresh?: boolean;
}

export interface FetchFieldsParams {
  collection: string;
  forceRefresh?: boolean;
}

export interface CollectionsCacheEntry {
  data: Collection[];
  timestamp: number;
  expiresAt: number;
}

export interface FieldsCacheEntry {
  data: FieldInfo[];
  timestamp: number;
  expiresAt: number;
}

class CollectionsAPI {
  private collectionsCache: CollectionsCacheEntry | null = null;
  private fieldsCache: Record<string, FieldsCacheEntry> = {};

  /**
   * Fetch all collections with caching
   */
  async fetchCollections(params: FetchCollectionsParams = {}): Promise<Collection[]> {
    const { forceRefresh = false } = params;

    // Check cache first
    if (!forceRefresh && this.collectionsCache && this.collectionsCache.expiresAt > Date.now()) {
      return this.collectionsCache.data;
    }

    try {
      const response = await apiService.getCollections();
      const collections: Collection[] = response.collections.map(name => ({ name }));
      
      // Update cache
      this.collectionsCache = {
        data: collections,
        timestamp: Date.now(),
        expiresAt: Date.now() + CACHE_DURATION,
      };

      return collections;
    } catch (error) {
      // Return cached data if available and not expired
      if (this.collectionsCache && this.collectionsCache.expiresAt > Date.now()) {
        return this.collectionsCache.data;
      }
      throw error;
    }
  }

  /**
   * Fetch fields for a specific collection with caching
   */
  async fetchFields(params: FetchFieldsParams): Promise<FieldInfo[]> {
    const { collection, forceRefresh = false } = params;

    // Check cache first
    const cachedFields = this.fieldsCache[collection];
    if (!forceRefresh && cachedFields && cachedFields.expiresAt > Date.now()) {
      return cachedFields.data;
    }

    try {
      const fields = await apiService.getFields(collection);
      
      // Update cache
      this.fieldsCache[collection] = {
        data: fields,
        timestamp: Date.now(),
        expiresAt: Date.now() + CACHE_DURATION,
      };

      return fields;
    } catch (error) {
      // Return cached data if available and not expired
      const cachedFields = this.fieldsCache[collection];
      if (cachedFields && cachedFields.expiresAt > Date.now()) {
        return cachedFields.data;
      }
      throw error;
    }
  }

  /**
   * Get current cache state
   */
  getCacheState(): CollectionsCache {
    return {
      items: this.collectionsCache,
      fields: { ...this.fieldsCache },
    };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.collectionsCache = null;
    this.fieldsCache = {};
  }

  /**
   * Clear specific collection fields cache
   */
  clearFieldsCache(collection: string): void {
    delete this.fieldsCache[collection];
  }

  /**
   * Check if cache is expired
   */
  isCacheExpired(): boolean {
    return !this.collectionsCache || this.collectionsCache.expiresAt <= Date.now();
  }

  /**
   * Check if fields cache is expired for a specific collection
   */
  isFieldsCacheExpired(collection: string): boolean {
    const cachedFields = this.fieldsCache[collection];
    return !cachedFields || cachedFields.expiresAt <= Date.now();
  }
}

export const collectionsAPI = new CollectionsAPI();