import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { FieldFormat, ComputedField, FilterConfig } from '../../types'

export interface PreferencesState {
  // User profile
  userProfile: {
    id: string
    name: string
    email?: string
    avatar?: string
  } | null
  
  // Layout preferences
  layout: {
    sidebarWidth: number
    sidebarCollapsed: boolean
    showFieldTypes: boolean
    compactMode: boolean
    autoSave: boolean
    autoSaveInterval: number // seconds
  }
  
  // Data preferences
  data: {
    defaultLimit: number
    maxRows: number
    enablePagination: boolean
    pageSize: number
    showNulls: boolean
    nullDisplay: string
    showDataTypes: boolean
  }
  
  // Display preferences
  display: {
    theme: 'light' | 'dark' | 'auto'
    fontSize: 'small' | 'medium' | 'large'
    fontFamily: string
    showGrid: boolean
    rowHeight: number
    columnWidth: number
    headerStyle: 'simple' | 'grouped' | 'compact'
    zebraStriping: boolean
  }
  
  // Export preferences
  export: {
    defaultFormat: 'csv' | 'json' | 'xlsx'
    includeHeaders: boolean
    includeMetadata: boolean
    dateFormat: string
    numberFormat: {
      decimalSeparator: string
      thousandSeparator: string
      decimalPlaces: number
    }
  }
  
  // Field preferences
  fields: {
    formats: Record<string, FieldFormat>
    computedFields: ComputedField[]
    hiddenFields: string[]
    fieldOrder: string[]
  }
  
  // Filter preferences
  filters: {
    recentFilters: FilterConfig[]
    savedFilters: Array<{
      id: string
      name: string
      filters: FilterConfig[]
      createdAt: string
    }>
    autoApply: boolean
  }
  
  // Pivot preferences
  pivot: {
    autoExecute: boolean
    showSubtotals: boolean
    showGrandTotals: boolean
    collapseEmptyRows: boolean
    collapseEmptyCols: boolean
    valueAlignment: 'left' | 'center' | 'right'
    headerAlignment: 'left' | 'center' | 'right'
  }
  
  // Multi-table preferences
  multiTable: {
    autoSuggestJoins: boolean
    validateJoins: boolean
    showJoinPreview: boolean
    maxJoinDepth: number
    defaultJoinType: 'inner' | 'left' | 'right' | 'outer'
  }
  
  // Keyboard shortcuts
  shortcuts: {
    enabled: boolean
    bindings: Record<string, string>
  }
  
  // Recent activity
  recent: {
    collections: string[]
    queries: Array<{
      id: string
      name: string
      query: any
      timestamp: string
    }>
    maxRecentItems: number
  }
  
  // Version and migration
  version: string
  lastUpdated: string
}

const initialState: PreferencesState = {
  userProfile: null,
  
  layout: {
    sidebarWidth: 320,
    sidebarCollapsed: false,
    showFieldTypes: true,
    compactMode: false,
    autoSave: true,
    autoSaveInterval: 30,
  },
  
  data: {
    defaultLimit: 1000,
    maxRows: 10000,
    enablePagination: true,
    pageSize: 100,
    showNulls: true,
    nullDisplay: 'NULL',
    showDataTypes: false,
  },
  
  display: {
    theme: 'auto',
    fontSize: 'medium',
    fontFamily: 'Inter, system-ui, sans-serif',
    showGrid: true,
    rowHeight: 32,
    columnWidth: 120,
    headerStyle: 'simple',
    zebraStriping: true,
  },
  
  export: {
    defaultFormat: 'csv',
    includeHeaders: true,
    includeMetadata: false,
    dateFormat: 'YYYY-MM-DD',
    numberFormat: {
      decimalSeparator: '.',
      thousandSeparator: ',',
      decimalPlaces: 2,
    },
  },
  
  fields: {
    formats: {},
    computedFields: [],
    hiddenFields: [],
    fieldOrder: [],
  },
  
  filters: {
    recentFilters: [],
    savedFilters: [],
    autoApply: false,
  },
  
  pivot: {
    autoExecute: false,
    showSubtotals: true,
    showGrandTotals: true,
    collapseEmptyRows: false,
    collapseEmptyCols: false,
    valueAlignment: 'right',
    headerAlignment: 'left',
  },
  
  multiTable: {
    autoSuggestJoins: true,
    validateJoins: true,
    showJoinPreview: true,
    maxJoinDepth: 3,
    defaultJoinType: 'left',
  },
  
  shortcuts: {
    enabled: true,
    bindings: {
      'executeQuery': 'ctrl+enter',
      'exportData': 'ctrl+e',
      'toggleFilter': 'ctrl+f',
      'resetView': 'ctrl+r',
      'toggleTheme': 'ctrl+t',
    },
  },
  
  recent: {
    collections: [],
    queries: [],
    maxRecentItems: 10,
  },
  
  version: '1.0.0',
  lastUpdated: new Date().toISOString(),
}

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    // User profile
    setUserProfile: (state, action: PayloadAction<PreferencesState['userProfile']>) => {
      state.userProfile = action.payload
    },
    
    // Layout preferences
    setLayoutPreference: (state, action: PayloadAction<Partial<PreferencesState['layout']>>) => {
      state.layout = { ...state.layout, ...action.payload }
    },
    
    setSidebarWidth: (state, action: PayloadAction<number>) => {
      state.layout.sidebarWidth = action.payload
    },
    
    toggleSidebarCollapsed: (state) => {
      state.layout.sidebarCollapsed = !state.layout.sidebarCollapsed
    },
    
    // Data preferences
    setDataPreference: (state, action: PayloadAction<Partial<PreferencesState['data']>>) => {
      state.data = { ...state.data, ...action.payload }
    },
    
    // Display preferences
    setDisplayPreference: (state, action: PayloadAction<Partial<PreferencesState['display']>>) => {
      state.display = { ...state.display, ...action.payload }
    },
    
    setTheme: (state, action: PayloadAction<PreferencesState['display']['theme']>) => {
      state.display.theme = action.payload
    },
    
    setFontSize: (state, action: PayloadAction<PreferencesState['display']['fontSize']>) => {
      state.display.fontSize = action.payload
    },
    
    // Export preferences
    setExportPreference: (state, action: PayloadAction<Partial<PreferencesState['export']>>) => {
      state.export = { ...state.export, ...action.payload }
    },
    
    // Field preferences
    setFieldFormat: (state, action: PayloadAction<{ field: string; format: FieldFormat }>) => {
      const { field, format } = action.payload
      state.fields.formats[field] = format
    },
    
    removeFieldFormat: (state, action: PayloadAction<string>) => {
      delete state.fields.formats[action.payload]
    },
    
    addComputedField: (state, action: PayloadAction<ComputedField>) => {
      state.fields.computedFields.push(action.payload)
    },
    
    updateComputedField: (state, action: PayloadAction<{ index: number; field: ComputedField }>) => {
      const { index, field } = action.payload
      if (index >= 0 && index < state.fields.computedFields.length) {
        state.fields.computedFields[index] = field
      }
    },
    
    removeComputedField: (state, action: PayloadAction<number>) => {
      state.fields.computedFields.splice(action.payload, 1)
    },
    
    toggleFieldVisibility: (state, action: PayloadAction<string>) => {
      const field = action.payload
      const index = state.fields.hiddenFields.indexOf(field)
      if (index > -1) {
        state.fields.hiddenFields.splice(index, 1)
      } else {
        state.fields.hiddenFields.push(field)
      }
    },
    
    setFieldOrder: (state, action: PayloadAction<string[]>) => {
      state.fields.fieldOrder = action.payload
    },
    
    // Filter preferences
    addRecentFilter: (state, action: PayloadAction<FilterConfig>) => {
      const filter = action.payload
      const exists = state.filters.recentFilters.some(f => 
        f.field === filter.field && f.operator === filter.operator && f.value === filter.value
      )
      if (!exists) {
        state.filters.recentFilters.unshift(filter)
        if (state.filters.recentFilters.length > 10) {
          state.filters.recentFilters = state.filters.recentFilters.slice(0, 10)
        }
      }
    },
    
    saveFilterSet: (state, action: PayloadAction<{ name: string; filters: FilterConfig[] }>) => {
      const { name, filters } = action.payload
      const filterSet = {
        id: Date.now().toString(),
        name,
        filters,
        createdAt: new Date().toISOString(),
      }
      state.filters.savedFilters.push(filterSet)
    },
    
    removeSavedFilter: (state, action: PayloadAction<string>) => {
      state.filters.savedFilters = state.filters.savedFilters.filter(f => f.id !== action.payload)
    },
    
    setAutoApplyFilters: (state, action: PayloadAction<boolean>) => {
      state.filters.autoApply = action.payload
    },
    
    // Pivot preferences
    setPivotPreference: (state, action: PayloadAction<Partial<PreferencesState['pivot']>>) => {
      state.pivot = { ...state.pivot, ...action.payload }
    },
    
    // Multi-table preferences
    setMultiTablePreference: (state, action: PayloadAction<Partial<PreferencesState['multiTable']>>) => {
      state.multiTable = { ...state.multiTable, ...action.payload }
    },
    
    // Shortcuts
    setShortcutsEnabled: (state, action: PayloadAction<boolean>) => {
      state.shortcuts.enabled = action.payload
    },
    
    setShortcutBinding: (state, action: PayloadAction<{ action: string; binding: string }>) => {
      const { action: actionName, binding } = action.payload
      state.shortcuts.bindings[actionName] = binding
    },
    
    // Recent activity
    addRecentCollection: (state, action: PayloadAction<string>) => {
      const collection = action.payload
      const index = state.recent.collections.indexOf(collection)
      if (index > -1) {
        state.recent.collections.splice(index, 1)
      }
      state.recent.collections.unshift(collection)
      if (state.recent.collections.length > state.recent.maxRecentItems) {
        state.recent.collections = state.recent.collections.slice(0, state.recent.maxRecentItems)
      }
    },
    
    addRecentQuery: (state, action: PayloadAction<{ name: string; query: any }>) => {
      const { name, query } = action.payload
      const queryItem = {
        id: Date.now().toString(),
        name,
        query,
        timestamp: new Date().toISOString(),
      }
      state.recent.queries.unshift(queryItem)
      if (state.recent.queries.length > state.recent.maxRecentItems) {
        state.recent.queries = state.recent.queries.slice(0, state.recent.maxRecentItems)
      }
    },
    
    clearRecentActivity: (state) => {
      state.recent.collections = []
      state.recent.queries = []
    },
    
    // Import/Export
    importPreferences: (state, action: PayloadAction<Partial<PreferencesState>>) => {
      return { ...state, ...action.payload, lastUpdated: new Date().toISOString() }
    },
    
    // Reset
    resetPreferences: () => ({
      ...initialState,
      lastUpdated: new Date().toISOString(),
    }),
    
    // Update timestamp
    updateTimestamp: (state) => {
      state.lastUpdated = new Date().toISOString()
    },
  },
})

export const {
  setUserProfile,
  setLayoutPreference,
  setSidebarWidth,
  toggleSidebarCollapsed,
  setDataPreference,
  setDisplayPreference,
  setTheme,
  setFontSize,
  setExportPreference,
  setFieldFormat,
  removeFieldFormat,
  addComputedField,
  updateComputedField,
  removeComputedField,
  toggleFieldVisibility,
  setFieldOrder,
  addRecentFilter,
  saveFilterSet,
  removeSavedFilter,
  setAutoApplyFilters,
  setPivotPreference,
  setMultiTablePreference,
  setShortcutsEnabled,
  setShortcutBinding,
  addRecentCollection,
  addRecentQuery,
  clearRecentActivity,
  importPreferences,
  resetPreferences,
  updateTimestamp,
} = preferencesSlice.actions

export default preferencesSlice.reducer

// Selectors
export const selectPreferences = (state: { preferences: PreferencesState }) => state.preferences
export const selectUserProfile = (state: { preferences: PreferencesState }) => state.preferences.userProfile
export const selectLayoutPreferences = (state: { preferences: PreferencesState }) => state.preferences.layout
export const selectDataPreferences = (state: { preferences: PreferencesState }) => state.preferences.data
export const selectDisplayPreferences = (state: { preferences: PreferencesState }) => state.preferences.display
export const selectExportPreferences = (state: { preferences: PreferencesState }) => state.preferences.export
export const selectFieldPreferences = (state: { preferences: PreferencesState }) => state.preferences.fields
export const selectFilterPreferences = (state: { preferences: PreferencesState }) => state.preferences.filters
export const selectPivotPreferences = (state: { preferences: PreferencesState }) => state.preferences.pivot
export const selectMultiTablePreferences = (state: { preferences: PreferencesState }) => state.preferences.multiTable
export const selectShortcuts = (state: { preferences: PreferencesState }) => state.preferences.shortcuts
export const selectRecentActivity = (state: { preferences: PreferencesState }) => state.preferences.recent