import { useCallback, useMemo } from 'react'
import { useAppDispatch, useAppSelector } from './index'
import { pivotSelectors } from '../selectors/pivotSelectors'
import {
  setCollection,
  setFields,
  addFieldToRows,
  addFieldToCols,
  addFieldToVals,
  removeFieldFromRows,
  removeFieldFromCols,
  removeFieldFromVals,
  reorderFields,
  updateFieldAggregation,
  addFilter,
  removeFilter,
  updateFilter,
  clearFilters,
  setPivotData,
  startDrag,
  updateDragTarget,
  endDrag,
  setSelectedField,
  toggleRowExpansion,
  setViewMode,
  setUploadedMode,
  setLimit,
  setSkip,
  setSubtotal,
  setLoading,
  setError,
  resetPivot,
  loadPivotConfig,
} from '../slices/pivotSlice'
import type { FieldInfo } from '@/types'
import type { PivotFieldConfig, PivotFilterConfig } from '../types'

export function usePivotState() {
  const dispatch = useAppDispatch()

  // Selectors
  const state = useAppSelector(pivotSelectors.state)
  const config = useAppSelector(pivotSelectors.config)
  const data = useAppSelector(pivotSelectors.data)
  const fields = useAppSelector(pivotSelectors.fields)
  const availableFields = useAppSelector(pivotSelectors.availableFields)
  const dragState = useAppSelector(pivotSelectors.dragState)
  const selectedField = useAppSelector(pivotSelectors.selectedField)
  const expandedRows = useAppSelector(pivotSelectors.expandedRows)
  const loading = useAppSelector(pivotSelectors.loading)
  const error = useAppSelector(pivotSelectors.error)
  const isUploadedMode = useAppSelector(pivotSelectors.isUploadedMode)
  const viewMode = useAppSelector(pivotSelectors.viewMode)

  // Configuration selectors
  const collection = useAppSelector(pivotSelectors.collection)
  const rows = useAppSelector(pivotSelectors.rows)
  const cols = useAppSelector(pivotSelectors.cols)
  const vals = useAppSelector(pivotSelectors.vals)
  const filters = useAppSelector(pivotSelectors.filters)
  const limit = useAppSelector(pivotSelectors.limit)
  const skip = useAppSelector(pivotSelectors.skip)
  const subtotal = useAppSelector(pivotSelectors.subtotal)

  // Computed selectors
  const hasConfiguration = useAppSelector(pivotSelectors.hasConfiguration)
  const isConfigurationValid = useAppSelector(pivotSelectors.isConfigurationValid)
  const rowFieldNames = useAppSelector(pivotSelectors.rowFieldNames)
  const colFieldNames = useAppSelector(pivotSelectors.colFieldNames)
  const valFieldNames = useAppSelector(pivotSelectors.valFieldNames)
  const usedFields = useAppSelector(pivotSelectors.usedFields)
  const unusedFields = useAppSelector(pivotSelectors.unusedFields)
  const hasFilters = useAppSelector(pivotSelectors.hasFilters)
  const activeFiltersCount = useAppSelector(pivotSelectors.activeFiltersCount)
  const draggedField = useAppSelector(pivotSelectors.draggedField)
  const isDragging = useAppSelector(pivotSelectors.isDragging)
  const dragSource = useAppSelector(pivotSelectors.dragSource)
  const dragTarget = useAppSelector(pivotSelectors.dragTarget)
  const dragIndex = useAppSelector(pivotSelectors.dragIndex)
  const isRowExpanded = useAppSelector(pivotSelectors.isRowExpanded)
  const expandedRowsCount = useAppSelector(pivotSelectors.expandedRowsCount)

  // Query selectors
  const pivotQuery = useAppSelector(pivotSelectors.pivotQuery)
  const queryParams = useAppSelector(pivotSelectors.queryParams)

  // UI state selectors
  const canExecuteQuery = useAppSelector(pivotSelectors.canExecuteQuery)
  const showPivotTable = useAppSelector(pivotSelectors.showPivotTable)
  const showRawData = useAppSelector(pivotSelectors.showRawData)
  const hasData = useAppSelector(pivotSelectors.hasData)
  const dataStats = useAppSelector(pivotSelectors.dataStats)

  // Validation selectors
  const validationErrors = useAppSelector(pivotSelectors.validationErrors)
  const isValidConfiguration = useAppSelector(pivotSelectors.isValidConfiguration)

  // Action creators
  const actions = useMemo(() => ({
    setCollection: (collection: string) => dispatch(setCollection(collection)),
    setFields: (fields: FieldInfo[]) => dispatch(setFields(fields)),
    
    addFieldToRows: (field: FieldInfo, index?: number) => 
      dispatch(addFieldToRows({ field, index })),
    addFieldToCols: (field: FieldInfo, index?: number) => 
      dispatch(addFieldToCols({ field, index })),
    addFieldToVals: (field: FieldInfo, index?: number, aggregation?: 'sum' | 'count' | 'avg' | 'min' | 'max') => 
      dispatch(addFieldToVals({ field, index, aggregation })),
    
    removeFieldFromRows: (fieldName: string) => 
      dispatch(removeFieldFromRows(fieldName)),
    removeFieldFromCols: (fieldName: string) => 
      dispatch(removeFieldFromCols(fieldName)),
    removeFieldFromVals: (fieldName: string) => 
      dispatch(removeFieldFromVals(fieldName)),
    
    reorderFields: (area: 'rows' | 'cols' | 'vals', dragIndex: number, dropIndex: number) => 
      dispatch(reorderFields({ area, dragIndex, dropIndex })),
    
    updateFieldAggregation: (fieldName: string, aggregation: 'sum' | 'count' | 'avg' | 'min' | 'max') => 
      dispatch(updateFieldAggregation({ fieldName, aggregation })),
    
    addFilter: (filter: PivotFilterConfig) => dispatch(addFilter(filter)),
    removeFilter: (field: string) => dispatch(removeFilter(field)),
    updateFilter: (field: string, filter: Partial<PivotFilterConfig>) => 
      dispatch(updateFilter({ field, filter })),
    clearFilters: () => dispatch(clearFilters()),
    
    setPivotData: (data: any) => dispatch(setPivotData(data)),
    
    startDrag: (field: FieldInfo, source: 'rows' | 'cols' | 'vals' | 'fields') => 
      dispatch(startDrag({ field, source })),
    updateDragTarget: (target: 'rows' | 'cols' | 'vals' | null, index?: number) => 
      dispatch(updateDragTarget({ target, index })),
    endDrag: () => dispatch(endDrag()),
    
    setSelectedField: (field: string | null) => dispatch(setSelectedField(field)),
    toggleRowExpansion: (rowKey: string) => dispatch(toggleRowExpansion(rowKey)),
    setViewMode: (mode: 'pivot' | 'raw') => dispatch(setViewMode(mode)),
    setUploadedMode: (mode: boolean) => dispatch(setUploadedMode(mode)),
    
    setLimit: (limit: number) => dispatch(setLimit(limit)),
    setSkip: (skip: number) => dispatch(setSkip(skip)),
    setSubtotal: (subtotal: boolean) => dispatch(setSubtotal(subtotal)),
    
    setLoading: (loading: boolean) => dispatch(setLoading(loading)),
    setError: (error: string | null) => dispatch(setError(error)),
    
    resetPivot: () => dispatch(resetPivot()),
    loadPivotConfig: (config: any) => dispatch(loadPivotConfig(config)),
  }), [dispatch])

  // Utility functions
  const getFieldArea = useCallback((fieldName: string) => {
    if (rowFieldNames.includes(fieldName)) return 'rows'
    if (colFieldNames.includes(fieldName)) return 'cols'
    if (valFieldNames.includes(fieldName)) return 'vals'
    return 'available'
  }, [rowFieldNames, colFieldNames, valFieldNames])

  const getFieldIndex = useCallback((fieldName: string) => {
    const rowIndex = rows.findIndex(r => r.field.name === fieldName)
    if (rowIndex !== -1) return { area: 'rows', index: rowIndex }
    
    const colIndex = cols.findIndex(c => c.field.name === fieldName)
    if (colIndex !== -1) return { area: 'cols', index: colIndex }
    
    const valIndex = vals.findIndex(v => v.field.name === fieldName)
    if (valIndex !== -1) return { area: 'vals', index: valIndex }
    
    return { area: 'available', index: -1 }
  }, [rows, cols, vals])

  const isFieldUsed = useCallback((fieldName: string) => {
    return getFieldArea(fieldName) !== 'available'
  }, [getFieldArea])

  const getFieldAggregation = useCallback((fieldName: string) => {
    const valField = vals.find(v => v.field.name === fieldName)
    return valField?.aggregation || 'sum'
  }, [vals])

  const executeQuery = useCallback(async () => {
    if (!canExecuteQuery) {
      throw new Error('Invalid configuration')
    }

    actions.setLoading(true)
    actions.setError(null)

    try {
      // This would be integrated with your API service
      // For now, we'll just return the query configuration
      return pivotQuery
    } catch (error) {
      actions.setError(error instanceof Error ? error.message : 'Unknown error')
      throw error
    } finally {
      actions.setLoading(false)
    }
  }, [canExecuteQuery, pivotQuery, actions])

  return {
    // State
    state,
    config,
    data,
    fields,
    availableFields,
    dragState,
    selectedField,
    expandedRows,
    loading,
    error,
    isUploadedMode,
    viewMode,
    
    // Configuration
    collection,
    rows,
    cols,
    vals,
    filters,
    limit,
    skip,
    subtotal,
    
    // Computed
    hasConfiguration,
    isConfigurationValid,
    rowFieldNames,
    colFieldNames,
    valFieldNames,
    usedFields,
    unusedFields,
    hasFilters,
    activeFiltersCount,
    draggedField,
    isDragging,
    dragSource,
    dragTarget,
    dragIndex,
    isRowExpanded,
    expandedRowsCount,
    
    // Query
    pivotQuery,
    queryParams,
    
    // UI State
    canExecuteQuery,
    showPivotTable,
    showRawData,
    hasData,
    dataStats,
    
    // Validation
    validationErrors,
    isValidConfiguration,
    
    // Actions
    actions,
    
    // Utilities
    getFieldArea,
    getFieldIndex,
    isFieldUsed,
    getFieldAggregation,
    executeQuery,
  }
}

// Convenience hooks for specific functionality
export function usePivotDragDrop() {
  const { dragState, actions } = usePivotState()
  
  return {
    isDragging: dragState.isDragging,
    draggedField: dragState.draggedField,
    dragSource: dragState.dragSource,
    dragTarget: dragState.dragTarget,
    dragIndex: dragState.dragIndex,
    startDrag: actions.startDrag,
    updateDragTarget: actions.updateDragTarget,
    endDrag: actions.endDrag,
  }
}

export function usePivotConfiguration() {
  const { config, actions } = usePivotState()
  
  return {
    collection: config.collection,
    rows: config.rows,
    cols: config.cols,
    vals: config.vals,
    filters: config.filters,
    limit: config.limit,
    skip: config.skip,
    subtotal: config.subtotal,
    actions: {
      setCollection: actions.setCollection,
      addFieldToRows: actions.addFieldToRows,
      addFieldToCols: actions.addFieldToCols,
      addFieldToVals: actions.addFieldToVals,
      removeFieldFromRows: actions.removeFieldFromRows,
      removeFieldFromCols: actions.removeFieldFromCols,
      removeFieldFromVals: actions.removeFieldFromVals,
      reorderFields: actions.reorderFields,
      updateFieldAggregation: actions.updateFieldAggregation,
      addFilter: actions.addFilter,
      removeFilter: actions.removeFilter,
      updateFilter: actions.updateFilter,
      clearFilters: actions.clearFilters,
      setLimit: actions.setLimit,
      setSkip: actions.setSkip,
      setSubtotal: actions.setSubtotal,
    }
  }
}

export function usePivotData() {
  const { data, fields, loading, error, actions } = usePivotState()
  
  return {
    data,
    fields,
    loading,
    error,
    setPivotData: actions.setPivotData,
    setFields: actions.setFields,
    setLoading: actions.setLoading,
    setError: actions.setError,
  }
}

export function usePivotUI() {
  const { 
    selectedField, 
    expandedRows, 
    viewMode, 
    isUploadedMode,
    actions 
  } = usePivotState()
  
  return {
    selectedField,
    expandedRows,
    viewMode,
    isUploadedMode,
    actions: {
      setSelectedField: actions.setSelectedField,
      toggleRowExpansion: actions.toggleRowExpansion,
      setViewMode: actions.setViewMode,
      setUploadedMode: actions.setUploadedMode,
    }
  }
}

export function usePivotValidation() {
  const { validationErrors, isValidConfiguration, isConfigurationValid } = usePivotState()
  
  return {
    validationErrors,
    isValidConfiguration,
    isConfigurationValid,
  }
}

export function usePivotQuery() {
  const { pivotQuery, queryParams, canExecuteQuery, executeQuery } = usePivotState()
  
  return {
    pivotQuery,
    queryParams,
    canExecuteQuery,
    executeQuery,
  }
}

export function usePivotDragState() {
  const { dragState, draggedField, isDragging, dragSource, dragTarget, dragIndex, actions } = usePivotState()
  
  return {
    dragState,
    draggedField,
    isDragging,
    dragSource,
    dragTarget,
    dragIndex,
    startDrag: actions.startDrag,
    updateDragTarget: actions.updateDragTarget,
    endDrag: actions.endDrag,
  }
}

export function usePivotFilters() {
  const { filters, hasFilters, activeFiltersCount, actions } = usePivotState()
  
  return {
    filters,
    hasFilters,
    activeFiltersCount,
    addFilter: actions.addFilter,
    removeFilter: actions.removeFilter,
    updateFilter: actions.updateFilter,
    clearFilters: actions.clearFilters,
  }
}

export function usePivotFields() {
  const { 
    fields, 
    availableFields, 
    usedFields, 
    unusedFields,
    getFieldArea,
    getFieldIndex,
    isFieldUsed,
    getFieldAggregation,
    actions 
  } = usePivotState()
  
  return {
    fields,
    availableFields,
    usedFields,
    unusedFields,
    getFieldArea,
    getFieldIndex,
    isFieldUsed,
    getFieldAggregation,
    setFields: actions.setFields,
  }
}

export function usePivotTable() {
  const { 
    data, 
    rows, 
    cols, 
    vals,
    expandedRows,
    isRowExpanded,
    expandedRowsCount,
    showPivotTable,
    hasData,
    dataStats,
    actions 
  } = usePivotState()
  
  return {
    data,
    rows,
    cols,
    vals,
    expandedRows,
    isRowExpanded,
    expandedRowsCount,
    showPivotTable,
    hasData,
    dataStats,
    toggleRowExpansion: actions.toggleRowExpansion,
  }
}

export function usePivotExport() {
  const { data, config, actions } = usePivotState()
  
  const exportToCSV = useCallback(() => {
    // Implementation for CSV export
    console.log('Exporting to CSV:', { data, config })
  }, [data, config])
  
  const exportToJSON = useCallback(() => {
    // Implementation for JSON export
    console.log('Exporting to JSON:', { data, config })
  }, [data, config])
  
  const exportToExcel = useCallback(() => {
    // Implementation for Excel export
    console.log('Exporting to Excel:', { data, config })
  }, [data, config])
  
  return {
    exportToCSV,
    exportToJSON,
    exportToExcel,
  }
}

export default usePivotState;