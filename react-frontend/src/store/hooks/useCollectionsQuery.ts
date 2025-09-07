import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useAppDispatch, useAppSelector } from '../hooks';
import { 
  fetchCollections, 
  fetchCollectionFields, 
  refreshCollectionsData,
  selectCollections,
  selectCollectionsLoading,
  selectCollectionsError,
  selectSelectedCollectionId,
  selectCollectionFields,
  selectCachedCollections,
  selectCachedFields,
  selectCollectionsNeedRefresh,
  selectFieldsNeedRefresh,
  setSelectedCollection,
  clearError
} from '../slices/collectionsSlice';
import { collectionsAPI } from '../services/collectionsAPI';

// React Query keys
const COLLECTIONS_KEY = 'collections';
const COLLECTION_FIELDS_KEY = (collection: string) => `collection-fields-${collection}`;

/**
 * Hook for fetching collections with React Query integration
 */
export function useCollectionsQuery(options: { 
  enabled?: boolean; 
  forceRefresh?: boolean;
  staleTime?: number;
} = {}) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  
  const { enabled = true, forceRefresh = false, staleTime = 5 * 60 * 1000 } = options;
  
  // Get Redux state
  const collections = useAppSelector(selectCollections);
  const loading = useAppSelector(selectCollectionsLoading);
  const error = useAppSelector(selectCollectionsError);
  const cachedCollections = useAppSelector(selectCachedCollections);
  const needsRefresh = useAppSelector(selectCollectionsNeedRefresh);

  // React Query for collections
  const { 
    data: queryData, 
    isLoading: queryLoading, 
    error: queryError,
    refetch,
    isStale 
  } = useQuery(
    COLLECTIONS_KEY,
    async () => {
      const result = await dispatch(fetchCollections({ forceRefresh })).unwrap();
      return result;
    },
    {
      enabled: enabled && (forceRefresh || needsRefresh || !cachedCollections),
      staleTime,
      cacheTime: 10 * 60 * 1000, // 10 minutes
      initialData: cachedCollections || collections,
      onSuccess: (data) => {
        // Update Redux store with fresh data
        if (data !== collections) {
          // Data is already updated via dispatch, but we can sync React Query cache
        }
      },
    }
  );

  // Refresh mutation
  const refreshMutation = useMutation(
    async () => {
      const result = await dispatch(refreshCollectionsData()).unwrap();
      return result;
    },
    {
      onSuccess: (data) => {
        // Update React Query cache
        queryClient.setQueryData(COLLECTIONS_KEY, data);
      },
    }
  );

  return {
    collections: queryData || collections,
    loading: queryLoading || loading,
    error: queryError || error,
    refetch,
    refresh: refreshMutation.mutate,
    isRefreshing: refreshMutation.isLoading,
    isStale,
  };
}

/**
 * Hook for fetching collection fields with React Query integration
 */
export function useCollectionFieldsQuery(collection: string, options: { 
  enabled?: boolean; 
  forceRefresh?: boolean;
  staleTime?: number;
} = {}) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  
  const { enabled = true, forceRefresh = false, staleTime = 5 * 60 * 1000 } = options;
  
  // Get Redux state
  const fields = useAppSelector((state) => selectCollectionFields(state, collection));
  const cachedFields = useAppSelector((state) => selectCachedFields(state, collection));
  const needsRefresh = useAppSelector((state) => selectFieldsNeedRefresh(state, collection));

  // React Query for fields
  const { 
    data: queryData, 
    isLoading: queryLoading, 
    error: queryError,
    refetch 
  } = useQuery(
    COLLECTION_FIELDS_KEY(collection),
    async () => {
      const result = await dispatch(fetchCollectionFields({ collection, forceRefresh })).unwrap();
      return result;
    },
    {
      enabled: enabled && !!collection && (forceRefresh || needsRefresh || !cachedFields),
      staleTime,
      cacheTime: 10 * 60 * 1000, // 10 minutes
      initialData: cachedFields || fields,
    }
  );

  return {
    fields: queryData || fields,
    loading: queryLoading,
    error: queryError,
    refetch,
  };
}

/**
 * Hook for managing selected collection
 */
export function useSelectedCollection() {
  const dispatch = useAppDispatch();
  const selectedId = useAppSelector(selectSelectedCollectionId);

  const setSelected = (collectionId: string | null) => {
    dispatch(setSelectedCollection(collectionId));
  };

  return {
    selectedCollectionId: selectedId,
    setSelectedCollection: setSelected,
  };
}

/**
 * Hook for collection error handling
 */
export function useCollectionsError() {
  const dispatch = useAppDispatch();
  const error = useAppSelector(selectCollectionsError);

  const clear = () => {
    dispatch(clearError());
  };

  return {
    error,
    clearError: clear,
  };
}

/**
 * Hook for manual cache management
 */
export function useCollectionsCache() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const clearAllCache = () => {
    collectionsAPI.clearCache();
    queryClient.removeQueries(COLLECTIONS_KEY);
    // Clear all collection fields queries
    queryClient.removeQueries(COLLECTION_FIELDS_KEY(''), { exact: false });
  };

  const clearCollectionCache = (collection: string) => {
    collectionsAPI.clearFieldsCache(collection);
    queryClient.removeQueries(COLLECTION_FIELDS_KEY(collection));
  };

  const invalidateCollections = () => {
    queryClient.invalidateQueries(COLLECTIONS_KEY);
  };

  const invalidateFields = (collection: string) => {
    queryClient.invalidateQueries(COLLECTION_FIELDS_KEY(collection));
  };

  return {
    clearAllCache,
    clearCollectionCache,
    invalidateCollections,
    invalidateFields,
  };
}

/**
 * Combined hook for all collections functionality
 */
export function useCollections() {
  const collectionsQuery = useCollectionsQuery();
  const selectedCollection = useSelectedCollection();
  const fieldsQuery = useCollectionFieldsQuery(selectedCollection.selectedCollectionId || '');
  const errorHandler = useCollectionsError();
  const cacheManager = useCollectionsCache();

  return {
    ...collectionsQuery,
    ...selectedCollection,
    fields: fieldsQuery.fields,
    fieldsLoading: fieldsQuery.loading,
    fieldsError: fieldsQuery.error,
    refetchFields: fieldsQuery.refetch,
    ...errorHandler,
    ...cacheManager,
  };
}