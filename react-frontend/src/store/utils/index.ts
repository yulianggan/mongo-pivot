import { useEffect } from 'react'
import { useAppDispatch } from '../hooks'
import { useResponsive, useThemeDetector } from './responsive'
import { initializeTheme } from './theme'

// Initialize app state
export const initializeAppState = () => {
  // Initialize theme
  initializeTheme()
  
  // Other initialization logic can go here
  console.log('App state initialized')
}

// Hook to initialize all app utilities
export const useAppInitializer = () => {
  const dispatch = useAppDispatch()
  
  useEffect(() => {
    initializeAppState()
  }, [])
  
  // Set up responsive handling
  useResponsive()
  
  // Set up theme detection
  useThemeDetector()
}

// Utility to clear all persisted state
export const clearPersistedState = () => {
  localStorage.removeItem('persist:root')
  localStorage.removeItem('theme')
  sessionStorage.clear()
  
  // Reload page to apply changes
  window.location.reload()
}

// Utility to export/import preferences
export const exportPreferences = () => {
  const state = localStorage.getItem('persist:root')
  if (state) {
    const parsed = JSON.parse(state)
    return parsed.preferences ? JSON.parse(parsed.preferences) : null
  }
  return null
}

export const importPreferences = (preferences: any) => {
  const currentState = localStorage.getItem('persist:root')
  if (currentState) {
    const parsed = JSON.parse(currentState)
    parsed.preferences = JSON.stringify(preferences)
    localStorage.setItem('persist:root', JSON.stringify(parsed))
    
    // Reload page to apply changes
    window.location.reload()
  }
}

// Utility to validate store state
export const validateStoreState = (state: any): boolean => {
  try {
    // Basic validation - check if required properties exist
    if (!state.ui || !state.preferences) {
      return false
    }
    
    // Add more validation logic as needed
    return true
  } catch (error) {
    console.error('Store state validation failed:', error)
    return false
  }
}

export * from './responsive'
export * from './theme'