import { useEffect } from 'react'
import { useAppDispatch, useDisplayPreferences } from '../hooks'
import { setTheme as setUITheme } from '../slices/uiSlice'

export type Theme = 'light' | 'dark' | 'auto'

export const useThemeManager = () => {
  const dispatch = useAppDispatch()
  const { theme: preferenceTheme } = useDisplayPreferences()
  
  useEffect(() => {
    // Sync UI theme with preferences
    dispatch(setUITheme(preferenceTheme))
  }, [dispatch, preferenceTheme])
  
  const getEffectiveTheme = (): Theme => {
    if (preferenceTheme === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    return preferenceTheme
  }
  
  const applyTheme = (theme: Theme) => {
    const effectiveTheme = theme === 'auto' 
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : theme
    
    // Apply theme to document
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark')
    document.documentElement.setAttribute('data-theme', effectiveTheme)
    
    // Store in localStorage for persistence
    localStorage.setItem('theme', theme)
  }
  
  const toggleTheme = () => {
    const themes: Theme[] = ['light', 'dark', 'auto']
    const currentIndex = themes.indexOf(preferenceTheme)
    const nextTheme = themes[(currentIndex + 1) % themes.length]
    
    // Update preferences (this will trigger the effect above)
    // This would be handled by a preference update action
    console.log('Toggling theme to:', nextTheme)
  }
  
  return {
    currentTheme: preferenceTheme,
    effectiveTheme: getEffectiveTheme(),
    applyTheme,
    toggleTheme,
  }
}

export const initializeTheme = () => {
  const savedTheme = localStorage.getItem('theme') as Theme | null
  
  if (savedTheme) {
    const effectiveTheme = savedTheme === 'auto' 
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : savedTheme
    
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark')
    document.documentElement.setAttribute('data-theme', effectiveTheme)
  }
}

export const getThemeClasses = (theme: Theme) => {
  const effectiveTheme = theme === 'auto' 
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme
  
  return {
    'theme-light': effectiveTheme === 'light',
    'theme-dark': effectiveTheme === 'dark',
    'dark': effectiveTheme === 'dark',
  }
}