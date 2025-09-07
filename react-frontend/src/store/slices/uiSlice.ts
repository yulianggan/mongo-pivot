import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { ViewMode } from '../../types'

export type ThemeMode = 'light' | 'dark' | 'auto'
export type PanelId = 'config' | 'filter' | 'table' | 'preview'
export type SidebarPosition = 'left' | 'right' | 'bottom'

export interface UIState {
  // Theme and appearance
  theme: ThemeMode
  sidebarPosition: SidebarPosition
  
  // Panel states
  panels: {
    config: {
      expanded: boolean
      width: number
      collapsedWidth: number
    }
    filter: {
      expanded: boolean
      height: number
      collapsedHeight: number
    }
    table: {
      expanded: boolean
      fullScreen: boolean
    }
    preview: {
      expanded: boolean
      position: 'bottom' | 'right'
      size: number
    }
  }
  
  // View modes
  viewMode: ViewMode
  subtotalEnabled: boolean
  
  // UI states
  loading: {
    collections: boolean
    pivot: boolean
    export: boolean
  }
  
  // Notifications and modals
  notifications: Array<{
    id: string
    type: 'success' | 'error' | 'warning' | 'info'
    message: string
    timestamp: number
  }>
  
  // Drag and drop
  dragDrop: {
    isDragging: boolean
    dragItem: any | null
    dropZone: string | null
  }
  
  // Responsive breakpoints
  responsive: {
    isMobile: boolean
    isTablet: boolean
    isDesktop: boolean
    breakpoint: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  }
}

const initialState: UIState = {
  theme: 'auto',
  sidebarPosition: 'left',
  
  panels: {
    config: {
      expanded: true,
      width: 320,
      collapsedWidth: 48,
    },
    filter: {
      expanded: false,
      height: 200,
      collapsedHeight: 48,
    },
    table: {
      expanded: true,
      fullScreen: false,
    },
    preview: {
      expanded: false,
      position: 'bottom',
      size: 300,
    },
  },
  
  viewMode: 'pivot',
  subtotalEnabled: false,
  
  loading: {
    collections: false,
    pivot: false,
    export: false,
  },
  
  notifications: [],
  
  dragDrop: {
    isDragging: false,
    dragItem: null,
    dropZone: null,
  },
  
  responsive: {
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    breakpoint: 'lg',
  },
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    // Theme actions
    setTheme: (state, action: PayloadAction<ThemeMode>) => {
      state.theme = action.payload
    },
    
    setSidebarPosition: (state, action: PayloadAction<SidebarPosition>) => {
      state.sidebarPosition = action.payload
    },
    
    // Panel actions
    togglePanel: (state, action: PayloadAction<PanelId>) => {
      const panelId = action.payload
      if (panelId in state.panels) {
        ;(state.panels as any)[panelId].expanded = !(state.panels as any)[panelId].expanded
      }
    },
    
    setPanelExpanded: (state, action: PayloadAction<{ panelId: PanelId; expanded: boolean }>) => {
      const { panelId, expanded } = action.payload
      if (panelId in state.panels) {
        ;(state.panels as any)[panelId].expanded = expanded
      }
    },
    
    setPanelSize: (state, action: PayloadAction<{ panelId: PanelId; size: number }>) => {
      const { panelId, size } = action.payload
      if (panelId === 'config') {
        state.panels.config.width = size
      } else if (panelId === 'filter') {
        state.panels.filter.height = size
      } else if (panelId === 'preview') {
        state.panels.preview.size = size
      }
    },
    
    setTableFullScreen: (state, action: PayloadAction<boolean>) => {
      state.panels.table.fullScreen = action.payload
    },
    
    setPreviewPosition: (state, action: PayloadAction<'bottom' | 'right'>) => {
      state.panels.preview.position = action.payload
    },
    
    // View mode actions
    setViewMode: (state, action: PayloadAction<ViewMode>) => {
      state.viewMode = action.payload
    },
    
    setSubtotalEnabled: (state, action: PayloadAction<boolean>) => {
      state.subtotalEnabled = action.payload
    },
    
    // Loading actions
    setLoading: (state, action: PayloadAction<{ key: keyof UIState['loading']; value: boolean }>) => {
      const { key, value } = action.payload
      state.loading[key] = value
    },
    
    // Notification actions
    addNotification: (state, action: PayloadAction<Omit<UIState['notifications'][0], 'id' | 'timestamp'>>) => {
      const notification = {
        ...action.payload,
        id: Date.now().toString(),
        timestamp: Date.now(),
      }
      state.notifications.push(notification)
    },
    
    removeNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter(n => n.id !== action.payload)
    },
    
    clearNotifications: (state) => {
      state.notifications = []
    },
    
    // Drag and drop actions
    setDragState: (state, action: PayloadAction<{ isDragging: boolean; dragItem?: any; dropZone?: string | null }>) => {
      state.dragDrop = {
        ...state.dragDrop,
        ...action.payload,
      }
    },
    
    // Responsive actions
    setResponsiveState: (state, action: PayloadAction<UIState['responsive']>) => {
      state.responsive = action.payload
    },
    
    // Reset actions
    resetUI: () => initialState,
    
    resetPanelStates: (state) => {
      state.panels = initialState.panels
    },
  },
})

export const {
  setTheme,
  setSidebarPosition,
  togglePanel,
  setPanelExpanded,
  setPanelSize,
  setTableFullScreen,
  setPreviewPosition,
  setViewMode,
  setSubtotalEnabled,
  setLoading,
  addNotification,
  removeNotification,
  clearNotifications,
  setDragState,
  setResponsiveState,
  resetUI,
  resetPanelStates,
} = uiSlice.actions

export default uiSlice.reducer

// Selectors
export const selectUI = (state: { ui: UIState }) => state.ui
export const selectTheme = (state: { ui: UIState }) => state.ui.theme
export const selectSidebarPosition = (state: { ui: UIState }) => state.ui.sidebarPosition
export const selectPanels = (state: { ui: UIState }) => state.ui.panels
export const selectPanel = (panelId: PanelId) => (state: { ui: UIState }) => state.ui.panels[panelId]
export const selectViewMode = (state: { ui: UIState }) => state.ui.viewMode
export const selectSubtotalEnabled = (state: { ui: UIState }) => state.ui.subtotalEnabled
export const selectLoading = (state: { ui: UIState }) => state.ui.loading
export const selectNotifications = (state: { ui: UIState }) => state.ui.notifications
export const selectDragDrop = (state: { ui: UIState }) => state.ui.dragDrop
export const selectResponsive = (state: { ui: UIState }) => state.ui.responsive