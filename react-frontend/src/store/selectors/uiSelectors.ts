import { createSelector } from '@reselect/Reselect'
import { RootState } from '../index'

// Base selectors
const selectUIState = (state: RootState) => state.ui
const selectPreferencesState = (state: RootState) => state.preferences

// UI Selectors
export const selectTheme = createSelector(
  [selectUIState],
  (ui) => ui.theme
)

export const selectEffectiveTheme = createSelector(
  [selectUIState, selectPreferencesState],
  (ui, preferences) => {
    const uiTheme = ui.theme
    const prefTheme = preferences.display.theme
    
    // Priority: UI state > Preferences > Auto detection
    if (uiTheme !== 'auto') return uiTheme
    if (prefTheme !== 'auto') return prefTheme
    
    // Auto-detect based on system preference
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    
    return 'light'
  }
)

export const selectPanelState = (panelId: string) => createSelector(
  [selectUIState],
  (ui) => ui.panels[panelId as keyof typeof ui.panels]
)

export const selectIsPanelExpanded = (panelId: string) => createSelector(
  [selectPanelState(panelId)],
  (panel) => panel?.expanded ?? false
)

export const selectViewMode = createSelector(
  [selectUIState],
  (ui) => ui.viewMode
)

export const selectSubtotalEnabled = createSelector(
  [selectUIState],
  (ui) => ui.subtotalEnabled
)

export const selectLoadingState = createSelector(
  [selectUIState],
  (ui) => ui.loading
)

export const selectIsLoading = (key: string) => createSelector(
  [selectLoadingState],
  (loading) => loading[key as keyof typeof loading] ?? false
)

export const selectNotifications = createSelector(
  [selectUIState],
  (ui) => ui.notifications
)

export const selectUnreadNotifications = createSelector(
  [selectNotifications],
  (notifications) => notifications.filter(n => Date.now() - n.timestamp < 5000) // Last 5 seconds
)

export const selectDragDropState = createSelector(
  [selectUIState],
  (ui) => ui.dragDrop
)

export const selectIsDragging = createSelector(
  [selectDragDropState],
  (dragDrop) => dragDrop.isDragging
)

export const selectResponsiveState = createSelector(
  [selectUIState],
  (ui) => ui.responsive
)

export const selectIsMobile = createSelector(
  [selectResponsiveState],
  (responsive) => responsive.isMobile
)

export const selectIsTablet = createSelector(
  [selectResponsiveState],
  (responsive) => responsive.isTablet
)

export const selectIsDesktop = createSelector(
  [selectResponsiveState],
  (responsive) => responsive.isDesktop
)

export const selectBreakpoint = createSelector(
  [selectResponsiveState],
  (responsive) => responsive.breakpoint
)

// Layout selectors
export const selectSidebarPosition = createSelector(
  [selectUIState],
  (ui) => ui.sidebarPosition
)

export const selectConfigPanel = createSelector(
  [selectUIState],
  (ui) => ui.panels.config
)

export const selectFilterPanel = createSelector(
  [selectUIState],
  (ui) => ui.panels.filter
)

export const selectTablePanel = createSelector(
  [selectUIState],
  (ui) => ui.panels.table
)

export const selectPreviewPanel = createSelector(
  [selectUIState],
  (ui) => ui.panels.preview
)

export const selectTableFullScreen = createSelector(
  [selectTablePanel],
  (table) => table.fullScreen
)

export const selectPreviewPosition = createSelector(
  [selectPreviewPanel],
  (preview) => preview.position
)

// Combined selectors
export const selectLayoutConfig = createSelector(
  [
    selectSidebarPosition,
    selectConfigPanel,
    selectFilterPanel,
    selectTablePanel,
    selectPreviewPanel,
    selectResponsiveState,
  ],
  (sidebarPosition, config, filter, table, preview, responsive) => ({
    sidebarPosition,
    panels: { config, filter, table, preview },
    responsive,
  })
)

export const selectUIConfig = createSelector(
  [
    selectEffectiveTheme,
    selectViewMode,
    selectSubtotalEnabled,
    selectLayoutConfig,
  ],
  (theme, viewMode, subtotalEnabled, layoutConfig) => ({
    theme,
    viewMode,
    subtotalEnabled,
    ...layoutConfig,
  })
)

// Memoized selectors for performance
export const selectPanelSizes = createSelector(
  [selectConfigPanel, selectFilterPanel, selectPreviewPanel],
  (config, filter, preview) => ({
    configWidth: config.expanded ? config.width : config.collapsedWidth,
    filterHeight: filter.expanded ? filter.height : filter.collapsedHeight,
    previewSize: preview.expanded ? preview.size : 0,
  })
)

export const selectAvailableSpace = createSelector(
  [selectPanelSizes, selectTableFullScreen],
  (sizes, fullScreen) => {
    if (fullScreen) {
      return {
        width: '100%',
        height: '100%',
        margin: 0,
      }
    }
    
    return {
      width: `calc(100% - ${sizes.configWidth}px)`,
      height: `calc(100% - ${sizes.filterHeight}px)`,
      margin: 0,
    }
  }
)