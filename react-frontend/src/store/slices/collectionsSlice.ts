import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { collectionsAPI } from '../services/collectionsAPI';
import type { CollectionsState, Collection, FieldInfo } from '../types';

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

const initialState: CollectionsState = {
  items: [],
  selectedId: null,
  fields: {},
  loading: false,
  error: null,
  cache: {
    items: null,
    fields: {},
  },
};

/**
 * Async thunk for fetching collections
 */
export const fetchCollections = createAsyncThunk(
  'collections/fetchCollections',
  async ({ forceRefresh = false }: { forceRefresh?: boolean } = {}) => {
    return await collectionsAPI.fetchCollections({ forceRefresh });
  }
);

/**
 * Async thunk for fetching collection fields
 */
export const fetchCollectionFields = createAsyncThunk(
  'collections/fetchFields',
  async ({ collection, forceRefresh = false }: { collection: string; forceRefresh?: boolean }) => {
    const fields = await collectionsAPI.fetchFields({ collection, forceRefresh });
    return { collection, fields };
  }
);

/**
 * Async thunk for refreshing all cached data
 */
export const refreshCollectionsData = createAsyncThunk(
  'collections/refreshData',
  async () => {
    const collections = await collectionsAPI.fetchCollections({ forceRefresh: true });
    return collections;
  }
);

const collectionsSlice = createSlice({
  name: 'collections',
  initialState,
  reducers: {
    /**
     * Set selected collection
     */
    setSelectedCollection: (state, action: PayloadAction<string | null>) => {
      state.selectedId = action.payload;
    },

    /**
     * Clear error state
     */
    clearError: (state) => {
      state.error = null;
    },

    /**
     * Clear cache
     */
    clearCache: (state) => {
      state.cache = {
        items: null,
        fields: {},
      };
      collectionsAPI.clearCache();
    },

    /**
     * Clear specific collection fields cache
     */
    clearFieldsCache: (state, action: PayloadAction<string>) => {
      delete state.cache.fields[action.payload];
      collectionsAPI.clearFieldsCache(action.payload);
    },

    /**
     * Update cache timestamp
     */
    updateCacheTimestamp: (state, action: PayloadAction<{ type: 'items' | 'fields'; collection?: string }>) => {
      const { type, collection } = action.payload;
      const now = Date.now();
      const expiresAt = now + CACHE_DURATION;

      if (type === 'items' && state.cache.items) {
        state.cache.items.timestamp = now;
        state.cache.items.expiresAt = expiresAt;
      } else if (type === 'fields' && collection && state.cache.fields[collection]) {
        state.cache.fields[collection].timestamp = now;
        state.cache.fields[collection].expiresAt = expiresAt;
      }
    },

    /**
     * Set loading state
     */
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    /**
     * Set error state
     */
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },

    /**
     * Set collections manually (for testing or external updates)
     */
    setCollections: (state, action: PayloadAction<Collection[]>) => {
      state.items = action.payload;
      state.cache.items = {
        data: action.payload,
        timestamp: Date.now(),
        expiresAt: Date.now() + CACHE_DURATION,
      };
    },

    /**
     * Set fields for a specific collection
     */
    setCollectionFields: (state, action: PayloadAction<{ collection: string; fields: FieldInfo[] }>) => {
      const { collection, fields } = action.payload;
      state.fields[collection] = fields;
      state.cache.fields[collection] = {
        data: fields,
        timestamp: Date.now(),
        expiresAt: Date.now() + CACHE_DURATION,
      };
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch collections
      .addCase(fetchCollections.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCollections.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.error = null;
        
        // Update cache
        state.cache.items = {
          data: action.payload,
          timestamp: Date.now(),
          expiresAt: Date.now() + CACHE_DURATION,
        };
      })
      .addCase(fetchCollections.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch collections';
      })

      // Fetch collection fields
      .addCase(fetchCollectionFields.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCollectionFields.fulfilled, (state, action) => {
        state.loading = false;
        const { collection, fields } = action.payload;
        state.fields[collection] = fields;
        state.error = null;
        
        // Update cache
        state.cache.fields[collection] = {
          data: fields,
          timestamp: Date.now(),
          expiresAt: Date.now() + CACHE_DURATION,
        };
      })
      .addCase(fetchCollectionFields.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch collection fields';
      })

      // Refresh collections data
      .addCase(refreshCollectionsData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(refreshCollectionsData.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.error = null;
        
        // Update cache
        state.cache.items = {
          data: action.payload,
          timestamp: Date.now(),
          expiresAt: Date.now() + CACHE_DURATION,
        };
      })
      .addCase(refreshCollectionsData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to refresh collections';
      });
  },
});

// Actions
export const {
  setSelectedCollection,
  clearError,
  clearCache,
  clearFieldsCache,
  updateCacheTimestamp,
  setLoading,
  setError,
  setCollections,
  setCollectionFields,
} = collectionsSlice.actions;

// Selectors
export const selectCollections = (state: { collections: CollectionsState }) => state.collections.items;
export const selectSelectedCollection = (state: { collections: CollectionsState }) => state.collections.selectedId;
export const selectCollectionFields = (state: { collections: CollectionsState }, collection: string) => 
  state.collections.fields[collection] || [];
export const selectCollectionsLoading = (state: { collections: CollectionsState }) => state.collections.loading;
export const selectCollectionsError = (state: { collections: CollectionsState }) => state.collections.error;
export const selectCollectionsCache = (state: { collections: CollectionsState }) => state.collections.cache;

// Memoized selectors
export const selectCollectionByName = (state: { collections: CollectionsState }, name: string) =>
  state.collections.items.find(item => item.name === name);

export const selectSelectedCollectionFields = (state: { collections: CollectionsState }) => {
  const selectedId = state.collections.selectedId;
  return selectedId ? state.collections.fields[selectedId] || [] : [];
};

export const selectCollectionsWithFields = (state: { collections: CollectionsState }) =>
  state.collections.items.map(collection => ({
    ...collection,
    fields: state.collections.fields[collection.name] || [],
  }));

export const selectCachedCollections = (state: { collections: CollectionsState }) => {
  const cache = state.collections.cache.items;
  if (cache && cache.expiresAt > Date.now()) {
    return cache.data;
  }
  return null;
};

export const selectCachedFields = (state: { collections: CollectionsState }, collection: string) => {
  const cache = state.collections.cache.fields[collection];
  if (cache && cache.expiresAt > Date.now()) {
    return cache.data;
  }
  return null;
};

export default collectionsSlice.reducer;