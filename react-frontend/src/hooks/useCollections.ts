import { useQuery } from 'react-query'
import { apiService } from '@/services/api'
import type { CollectionsResponse } from '@/types'

export function useCollections() {
  const { data, error, isLoading } = useQuery<CollectionsResponse, Error>(
    'collections',
    () => apiService.getCollections(),
    {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
    }
  )

  return {
    collections: data?.collections || [],
    loading: isLoading,
    error: error?.message || null,
  }
}