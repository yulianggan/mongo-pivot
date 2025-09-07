import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux'
import type { RootState, AppDispatch } from '../index'
import {
  selectTheme,
  selectEffectiveTheme,
  selectPanelState,
  selectIsPanelExpanded,
  selectViewMode,
  selectSubtotalEnabled,
  selectLoadingState,
  selectIsLoading,
  selectNotifications,
  selectDragDropState,
  selectResponsiveState,
  selectIsMobile,
  selectIsTablet,
  selectIsDesktop,
  selectBreakpoint,
  selectSidebarPosition,
  selectConfigPanel,
  selectFilterPanel,
  selectTablePanel,
  selectPreviewPanel,
  selectTableFullScreen,
  selectPreviewPosition,
  selectLayoutConfig,
  selectUIConfig,
  selectPanelSizes,
  selectAvailableSpace,
} from '../selectors/uiSelectors'

// Use throughout your app instead of plain `useDispatch` and `useSelector`
export const useAppDispatch = () => useDispatch<AppDispatch>()
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector

// UI State Hooks
export const useTheme = () => useAppSelector(selectTheme)
export const useEffectiveTheme = () => useAppSelector(selectEffectiveTheme)
export const usePanelState = (panelId: string) => useAppSelector(selectPanelState(panelId))
export const useIsPanelExpanded = (panelId: string) => useAppSelector(selectIsPanelExpanded(panelId))
export const useViewMode = () => useAppSelector(selectViewMode)
export const useSubtotalEnabled = () => useAppSelector(selectSubtotalEnabled)
export const useLoadingState = () => useAppSelector(selectLoadingState)
export const useIsLoading = (key: string) => useAppSelector(selectIsLoading(key))
export const useNotifications = () => useAppSelector(selectNotifications)
export const useDragDropState = () => useAppSelector(selectDragDropState)
export const useIsDragging = () => useAppSelector(selectIsDragging)
export const useResponsiveState = () => useAppSelector(selectResponsiveState)
export const useIsMobile = () => useAppSelector(selectIsMobile)
export const useIsTablet = () => useAppSelector(selectIsTablet)
export const useIsDesktop = () => useAppSelector(selectIsDesktop)
export const useBreakpoint = () => useAppSelector(selectBreakpoint)
export const useSidebarPosition = () => useAppSelector(selectSidebarPosition)
export const useConfigPanel = () => useAppSelector(selectConfigPanel)
export const useFilterPanel = () => useAppSelector(selectFilterPanel)
export const useTablePanel = () => useAppSelector(selectTablePanel)
export const usePreviewPanel = () => useAppSelector(selectPreviewPanel)
export const useTableFullScreen = () => useAppSelector(selectTableFullScreen)
export const usePreviewPosition = () => useAppSelector(selectPreviewPosition)
export const useLayoutConfig = () => useAppSelector(selectLayoutConfig)
export const useUIConfig = () => useAppSelector(selectUIConfig)
export const usePanelSizes = () => useAppSelector(selectPanelSizes)
export const useAvailableSpace = () => useAppSelector(selectAvailableSpace)

// Preference Hooks
export const usePreferences = () => useAppSelector(state => state.preferences)
export const useUserProfile = () => useAppSelector(state => state.preferences.userProfile)
export const useLayoutPreferences = () => useAppSelector(state => state.preferences.layout)
export const useDataPreferences = () => useAppSelector(state => state.preferences.data)
export const useDisplayPreferences = () => useAppSelector(state => state.preferences.display)
export const useExportPreferences = () => useAppSelector(state => state.preferences.export)
export const useFieldPreferences = () => useAppSelector(state => state.preferences.fields)
export const useFilterPreferences = () => useAppSelector(state => state.preferences.filters)
export const usePivotPreferences = () => useAppSelector(state => state.preferences.pivot)
export const useMultiTablePreferences = () => useAppSelector(state => state.preferences.multiTable)
export const useShortcuts = () => useAppSelector(state => state.preferences.shortcuts)
export const useRecentActivity = () => useAppSelector(state => state.preferences.recent)

// Combined Hooks
export const useAppState = () => {
  const dispatch = useAppDispatch()
  const ui = useUIConfig()
  const preferences = usePreferences()
  const loading = useLoadingState()
  const notifications = useNotifications()
  
  return {
    dispatch,
    ui,
    preferences,
    loading,
    notifications,
  }
}