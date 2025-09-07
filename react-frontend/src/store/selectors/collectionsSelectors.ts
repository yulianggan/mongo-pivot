import { createSelector } from '@reduxjs/toolkit';
import { RootState } from '../types';

// Basic selectors
export const selectCollectionsState = (state: RootState) => state.collections;

export const selectCollections = createSelector(
  [selectCollectionsState],
  (collectionsState) => collectionsState.items
);

export const selectSelectedCollectionId = createSelector(
  [selectCollectionsState],
  (collectionsState) => collectionsState.selectedId
);

export const selectCollectionsLoading = createSelector(
  [selectCollectionsState],
  (collectionsState) => collectionsState.loading
);

export const selectCollectionsError = createSelector(
  [selectCollectionsState],
  (collectionsState) => collectionsState.error
);

export const selectCollectionFields = createSelector(
  [selectCollectionsState, (state: RootState, collectionName: string) => collectionName],
  (collectionsState, collectionName) => collectionsState.fields[collectionName] || []
);

// Memoized selectors
export const selectCollectionByName = createSelector(
  [selectCollections, (state: RootState, name: string) => name],
  (collections, name) => collections.find(item => item.name === name)
);

export const selectSelectedCollection = createSelector(
  [selectCollections, selectSelectedCollectionId],
  (collections, selectedId) => collections.find(item => item.name === selectedId) || null
);

export const selectSelectedCollectionFields = createSelector(
  [selectSelectedCollection, selectCollectionsState],
  (selectedCollection, collectionsState) => {
    if (!selectedCollection) return [];
    return collectionsState.fields[selectedCollection.name] || [];
  }
);

export const selectCollectionsWithFields = createSelector(
  [selectCollections, selectCollectionsState],
  (collections, collectionsState) =>
    collections.map(collection => ({
      ...collection,
      fields: collectionsState.fields[collection.name] || [],
    }))
);

// Cache selectors
export const selectCollectionsCache = createSelector(
  [selectCollectionsState],
  (collectionsState) => collectionsState.cache
);

export const selectCachedCollections = createSelector(
  [selectCollectionsCache],
  (cache) => {
    if (!cache.items) return null;
    if (cache.items.expiresAt <= Date.now()) return null;
    return cache.items.data;
  }
);

export const selectCachedFields = createSelector(
  [selectCollectionsCache, (state: RootState, collection: string) => collection],
  (cache, collection) => {
    const fieldCache = cache.fields[collection];
    if (!fieldCache) return null;
    if (fieldCache.expiresAt <= Date.now()) return null;
    return fieldCache.data;
  }
);

// Advanced selectors
export const selectCollectionsForDropdown = createSelector(
  [selectCollections],
  (collections) =>
    collections.map(collection => ({
      value: collection.name,
      label: collection.name,
    }))
);

export const selectCollectionsWithFieldCount = createSelector(
  [selectCollectionsWithFields],
  (collectionsWithFields) =>
    collectionsWithFields.map(collection => ({
      ...collection,
      fieldCount: collection.fields.length,
    }))
);

export const selectCollectionNames = createSelector(
  [selectCollections],
  (collections) => collections.map(item => item.name)
);

export const selectHasCollections = createSelector(
  [selectCollections],
  (collections) => collections.length > 0
);

export const selectCollectionsNeedRefresh = createSelector(
  [selectCollectionsCache],
  (cache) => {
    if (!cache.items) return true;
    return cache.items.expiresAt <= Date.now();
  }
);

export const selectFieldsNeedRefresh = createSelector(
  [selectCollectionsCache, (state: RootState, collection: string) => collection],
  (cache, collection) => {
    const fieldCache = cache.fields[collection];
    if (!fieldCache) return true;
    return fieldCache.expiresAt <= Date.now();
  }
);

// Performance optimized selectors
export const selectCollectionFieldNames = createSelector(
  [selectCollectionFields],
  (fields) => fields.map(field => field.name)
);

export const selectCollectionFieldTypes = createSelector(
  [selectCollectionFields],
  (fields) => fields.map(field => field.type)
);

export const selectCollectionFieldByName = createSelector(
  [selectCollectionFields, (state: RootState, collectionName: string, fieldName: string) => fieldName],
  (fields, fieldName) => fields.find(field => field.name === fieldName)
);

// UI state selectors
export const selectIsCollectionSelected = createSelector(
  [selectSelectedCollectionId],
  (selectedId) => selectedId !== null
);

export const selectCanFetchFields = createSelector(
  [selectSelectedCollectionId],
  (selectedId) => selectedId !== null
);

// Error and loading state selectors
export const selectCollectionsFetchable = createSelector(
  [selectCollectionsLoading, selectCollectionsError],
  (loading, error) => !loading && !error
);

export const selectFieldsFetchable = createSelector(
  [selectCollectionsLoading, selectCollectionsError, selectSelectedCollectionId],
  (loading, error, selectedId) => !loading && !error && selectedId !== null
);