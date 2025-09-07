import { createSelector } from '@reduxjs/toolkit'
import type { RootState } from '../types'
import type { PivotQuery } from '@/types'

// Basic selectors
export const selectPivotState = (state: RootState) => state.pivot

export const selectPivotConfig = createSelector(
  [selectPivotState],
  (pivot) => pivot.config
)

export const selectPivotData = createSelector(
  [selectPivotState],
  (pivot) => pivot.data
)

export const selectFields = createSelector(
  [selectPivotState],
  (pivot) => pivot.fields
)

export const selectAvailableFields = createSelector(
  [selectPivotState],
  (pivot) => pivot.availableFields
)

export const selectDragState = createSelector(
  [selectPivotState],
  (pivot) => pivot.dragState
)

export const selectSelectedField = createSelector(
  [selectPivotState],
  (pivot) => pivot.selectedField
)

export const selectExpandedRows = createSelector(
  [selectPivotState],
  (pivot) => pivot.expandedRows
)

export const selectLoading = createSelector(
  [selectPivotState],
  (pivot) => pivot.loading
)

export const selectError = createSelector(
  [selectPivotState],
  (pivot) => pivot.error
)

export const selectIsUploadedMode = createSelector(
  [selectPivotState],
  (pivot) => pivot.isUploadedMode
)

export const selectViewMode = createSelector(
  [selectPivotState],
  (pivot) => pivot.viewMode
)

// Configuration selectors
export const selectCollection = createSelector(
  [selectPivotConfig],
  (config) => config.collection
)

export const selectRows = createSelector(
  [selectPivotConfig],
  (config) => config.rows
)

export const selectCols = createSelector(
  [selectPivotConfig],
  (config) => config.cols
)

export const selectVals = createSelector(
  [selectPivotConfig],
  (config) => config.vals
)

export const selectFilters = createSelector(
  [selectPivotConfig],
  (config) => config.filters
)

export const selectLimit = createSelector(
  [selectPivotConfig],
  (config) => config.limit
)

export const selectSkip = createSelector(
  [selectPivotConfig],
  (config) => config.skip
)

export const selectSubtotal = createSelector(
  [selectPivotConfig],
  (config) => config.subtotal
)

// Computed selectors
export const selectHasConfiguration = createSelector(
  [selectCollection, selectRows, selectCols, selectVals],
  (collection, rows, cols, vals) => 
    !!collection && (rows.length > 0 || cols.length > 0) && vals.length > 0
)

export const selectIsConfigurationValid = createSelector(
  [selectCollection, selectRows, selectCols, selectVals],
  (collection, rows, cols, vals) => 
    !!collection && (rows.length > 0 || cols.length > 0) && vals.length > 0
)

export const selectRowFieldNames = createSelector(
  [selectRows],
  (rows) => rows.map(row => row.field.name)
)

export const selectColFieldNames = createSelector(
  [selectCols],
  (cols) => cols.map(col => col.field.name)
)

export const selectValFieldNames = createSelector(
  [selectVals],
  (vals) => vals.map(val => val.field.name)
)

export const selectAllFieldNames = createSelector(
  [selectRowFieldNames, selectColFieldNames, selectValFieldNames],
  (rowNames, colNames, valNames) => [...rowNames, ...colNames, ...valNames]
)

export const selectUsedFields = createSelector(
  [selectRows, selectCols, selectVals],
  (rows, cols, vals) => [...rows, ...cols, ...vals]
)

export const selectUnusedFields = createSelector(
  [selectFields, selectUsedFields],
  (fields, usedFields) => {
    const usedFieldNames = new Set(usedFields.map(f => f.field.name))
    return fields.filter(field => !usedFieldNames.has(field.name))
  }
)

export const selectFieldByName = createSelector(
  [selectFields, (state: RootState, fieldName: string) => fieldName],
  (fields, fieldName) => fields.find(field => field.name === fieldName)
)

export const selectFilterByField = createSelector(
  [selectFilters, (state: RootState, fieldName: string) => fieldName],
  (filters, fieldName) => filters.find(filter => filter.field === fieldName)
)

export const selectHasFilters = createSelector(
  [selectFilters],
  (filters) => filters.length > 0
)

export const selectActiveFiltersCount = createSelector(
  [selectFilters],
  (filters) => filters.length
)

export const selectDraggedField = createSelector(
  [selectDragState],
  (dragState) => dragState.draggedField
)

export const selectIsDragging = createSelector(
  [selectDragState],
  (dragState) => dragState.isDragging
)

export const selectDragSource = createSelector(
  [selectDragState],
  (dragState) => dragState.dragSource
)

export const selectDragTarget = createSelector(
  [selectDragState],
  (dragState) => dragState.dragTarget
)

export const selectDragIndex = createSelector(
  [selectDragState],
  (dragState) => dragState.dragIndex
)

export const selectIsRowExpanded = createSelector(
  [selectExpandedRows, (state: RootState, rowKey: string) => rowKey],
  (expandedRows, rowKey) => expandedRows.includes(rowKey)
)

export const selectExpandedRowsCount = createSelector(
  [selectExpandedRows],
  (expandedRows) => expandedRows.length
)

// Query building selectors
export const selectPivotQuery = createSelector(
  [selectCollection, selectRowFieldNames, selectColFieldNames, selectVals, selectFilters, selectLimit, selectSkip, selectSubtotal],
  (collection, rows, cols, vals, filters, limit, skip, subtotal): PivotQuery => ({
    collection,
    rows,
    cols,
    vals: vals.map(val => ({
      field: val.field.name,
      agg: val.aggregation || 'sum'
    })),
    filters: filters.reduce((acc, filter) => {
      acc[filter.field] = filter.value
      return acc
    }, {} as Record<string, any>),
    limit,
    skip,
    subtotal
  })
)

export const selectQueryParams = createSelector(
  [selectPivotQuery],
  (query) => ({
    collection: query.collection,
    rows: query.rows,
    cols: query.cols,
    vals: query.vals,
    hasFilters: Object.keys(query.filters || {}).length > 0,
    limit: query.limit,
    skip: query.skip,
    subtotal: query.subtotal
  })
)

// UI state selectors
export const selectCanExecuteQuery = createSelector(
  [selectIsConfigurationValid, selectLoading],
  (isValid, loading) => isValid && !loading
)

export const selectShowPivotTable = createSelector(
  [selectPivotData, selectViewMode, selectLoading],
  (data, viewMode, loading) => !!data && viewMode === 'pivot' && !loading
)

export const selectShowRawData = createSelector(
  [selectViewMode, selectLoading],
  (viewMode, loading) => viewMode === 'raw' && !loading
)

export const selectHasData = createSelector(
  [selectPivotData],
  (data) => data !== null && data.rows.length > 0
)

export const selectDataStats = createSelector(
  [selectPivotData],
  (data) => {
    if (!data) {
      return {
        totalRows: 0,
        totalCols: 0,
        hasSubtotals: false,
        hasGrandTotals: false
      }
    }

    return {
      totalRows: data.rows.length,
      totalCols: data.headers.length,
      hasSubtotals: data.rows.some(row => row.subtotals && Object.keys(row.subtotals).length > 0),
      hasGrandTotals: !!data.grandTotals && Object.keys(data.grandTotals).length > 0
    }
  }
)

// Performance optimization selectors
export const selectFieldMap = createSelector(
  [selectFields],
  (fields) => {
    const map = new Map<string, typeof fields[0]>()
    fields.forEach(field => {
      map.set(field.name, field)
    })
    return map
  }
)

export const selectUsedFieldMap = createSelector(
  [selectUsedFields],
  (usedFields) => {
    const map = new Map<string, typeof usedFields[0]>()
    usedFields.forEach(fieldConfig => {
      map.set(fieldConfig.field.name, fieldConfig)
    })
    return map
  }
)

// Memoized field lookups
export const selectFieldType = createSelector(
  [selectFieldMap, (state: RootState, fieldName: string) => fieldName],
  (fieldMap, fieldName) => fieldMap.get(fieldName)?.type || 'string'
)

export const selectFieldSample = createSelector(
  [selectFieldMap, (state: RootState, fieldName: string) => fieldName],
  (fieldMap, fieldName) => fieldMap.get(fieldName)?.sample
)

export const selectFieldAggregation = createSelector(
  [selectUsedFieldMap, (state: RootState, fieldName: string) => fieldName],
  (usedFieldMap, fieldName) => usedFieldMap.get(fieldName)?.aggregation
)

// Error and loading state selectors
export const selectHasError = createSelector(
  [selectError],
  (error) => error !== null
)

export const selectIsLoading = createSelector(
  [selectLoading],
  (loading) => loading
)

export const selectIsReady = createSelector(
  [selectLoading, selectError],
  (loading, error) => !loading && error === null
)

// Configuration validation selectors
export const selectMissingRequiredFields = createSelector(
  [selectCollection, selectRows, selectCols, selectVals],
  (collection, rows, cols, vals) => {
    const missing: string[] = []
    if (!collection) missing.push('collection')
    if (rows.length === 0 && cols.length === 0) missing.push('row or column fields')
    if (vals.length === 0) missing.push('value fields')
    return missing
  }
)

export const selectValidationErrors = createSelector(
  [selectMissingRequiredFields, selectFields, selectUsedFields],
  (missingFields, fields, usedFields) => {
    const errors: string[] = []
    
    if (missingFields.length > 0) {
      errors.push(`Missing required: ${missingFields.join(', ')}`)
    }
    
    // Validate field types for aggregation
    usedFields.forEach(fieldConfig => {
      const field = fields.find(f => f.name === fieldConfig.field.name)
      if (field && fieldConfig.aggregation && field.type === 'string') {
        if (['sum', 'avg', 'min', 'max'].includes(fieldConfig.aggregation)) {
          errors.push(`Field '${field.name}' of type 'string' cannot use ${fieldConfig.aggregation} aggregation`)
        }
      }
    })
    
    return errors
  }
)

export const selectIsValidConfiguration = createSelector(
  [selectValidationErrors],
  (errors) => errors.length === 0
)

// Utility selectors for component optimization
export const selectFieldArea = createSelector(
  [selectRows, selectCols, selectVals, (state: RootState, fieldName: string) => fieldName],
  (rows, cols, vals, fieldName) => {
    if (rows.some(r => r.field.name === fieldName)) return 'rows'
    if (cols.some(c => c.field.name === fieldName)) return 'cols'
    if (vals.some(v => v.field.name === fieldName)) return 'vals'
    return 'available'
  }
)

export const selectFieldIndex = createSelector(
  [selectRows, selectCols, selectVals, (state: RootState, fieldName: string) => fieldName],
  (rows, cols, vals, fieldName) => {
    const rowIndex = rows.findIndex(r => r.field.name === fieldName)
    if (rowIndex !== -1) return { area: 'rows', index: rowIndex }
    
    const colIndex = cols.findIndex(c => c.field.name === fieldName)
    if (colIndex !== -1) return { area: 'cols', index: colIndex }
    
    const valIndex = vals.findIndex(v => v.field.name === fieldName)
    if (valIndex !== -1) return { area: 'vals', index: valIndex }
    
    return { area: 'available', index: -1 }
  }
)

// Export all selectors as a namespace for convenience
export const pivotSelectors = {
  // Basic selectors
  state: selectPivotState,
  config: selectPivotConfig,
  data: selectPivotData,
  fields: selectFields,
  availableFields: selectAvailableFields,
  dragState: selectDragState,
  selectedField: selectSelectedField,
  expandedRows: selectExpandedRows,
  loading: selectLoading,
  error: selectError,
  isUploadedMode: selectIsUploadedMode,
  viewMode: selectViewMode,
  
  // Configuration selectors
  collection: selectCollection,
  rows: selectRows,
  cols: selectCols,
  vals: selectVals,
  filters: selectFilters,
  limit: selectLimit,
  skip: selectSkip,
  subtotal: selectSubtotal,
  
  // Computed selectors
  hasConfiguration: selectHasConfiguration,
  isConfigurationValid: selectIsConfigurationValid,
  rowFieldNames: selectRowFieldNames,
  colFieldNames: selectColFieldNames,
  valFieldNames: selectValFieldNames,
  allFieldNames: selectAllFieldNames,
  usedFields: selectUsedFields,
  unusedFields: selectUnusedFields,
  fieldByName: selectFieldByName,
  filterByField: selectFilterByField,
  hasFilters: selectHasFilters,
  activeFiltersCount: selectActiveFiltersCount,
  draggedField: selectDraggedField,
  isDragging: selectIsDragging,
  dragSource: selectDragSource,
  dragTarget: selectDragTarget,
  dragIndex: selectDragIndex,
  isRowExpanded: selectIsRowExpanded,
  expandedRowsCount: selectExpandedRowsCount,
  
  // Query selectors
  pivotQuery: selectPivotQuery,
  queryParams: selectQueryParams,
  
  // UI state selectors
  canExecuteQuery: selectCanExecuteQuery,
  showPivotTable: selectShowPivotTable,
  showRawData: selectShowRawData,
  hasData: selectHasData,
  dataStats: selectDataStats,
  
  // Performance selectors
  fieldMap: selectFieldMap,
  usedFieldMap: selectUsedFieldMap,
  fieldType: selectFieldType,
  fieldSample: selectFieldSample,
  fieldAggregation: selectFieldAggregation,
  
  // Error and loading selectors
  hasError: selectHasError,
  isLoading: selectIsLoading,
  isReady: selectIsReady,
  
  // Validation selectors
  missingRequiredFields: selectMissingRequiredFields,
  validationErrors: selectValidationErrors,
  isValidConfiguration: selectIsValidConfiguration,
  
  // Utility selectors
  fieldArea: selectFieldArea,
  fieldIndex: selectFieldIndex,
}