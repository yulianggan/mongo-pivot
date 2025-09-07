import { useEffect } from 'react'
import { useAppDispatch } from '../hooks'
import { setResponsiveState } from '../slices/uiSlice'

// Breakpoint definitions
const BREAKPOINTS = {
  xs: 0,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
}

const getBreakpoint = (width: number): 'xs' | 'sm' | 'md' | 'lg' | 'xl' => {
  if (width >= BREAKPOINTS.xl) return 'xl'
  if (width >= BREAKPOINTS.lg) return 'lg'
  if (width >= BREAKPOINTS.md) return 'md'
  if (width >= BREAKPOINTS.sm) return 'sm'
  return 'xs'
}

const getDeviceType = (width: number, height?: number) => {
  const isMobile = width < BREAKPOINTS.sm
  const isTablet = width >= BREAKPOINTS.sm && width < BREAKPOINTS.lg
  const isDesktop = width >= BREAKPOINTS.lg
  
  return { isMobile, isTablet, isDesktop }
}

export const useResponsive = () => {
  const dispatch = useAppDispatch()
  
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      const breakpoint = getBreakpoint(width)
      const deviceType = getDeviceType(width, height)
      
      dispatch(setResponsiveState({
        ...deviceType,
        breakpoint,
      }))
    }
    
    // Initial setup
    handleResize()
    
    // Event listener
    window.addEventListener('resize', handleResize)
    
    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [dispatch])
}

export const useThemeDetector = () => {
  const dispatch = useAppDispatch()
  
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    
    const handleChange = (e: MediaQueryListEvent) => {
      // Theme will be automatically detected by effectiveTheme selector
      // This hook can be extended to handle theme changes if needed
      console.log('Theme preference changed:', e.matches ? 'dark' : 'light')
    }
    
    mediaQuery.addEventListener('change', handleChange)
    
    return () => {
      mediaQuery.removeEventListener('change', handleChange)
    }
  }, [dispatch])
}

// Utility functions
export const isMobile = () => window.innerWidth < BREAKPOINTS.sm
export const isTablet = () => window.innerWidth >= BREAKPOINTS.sm && window.innerWidth < BREAKPOINTS.lg
export const isDesktop = () => window.innerWidth >= BREAKPOINTS.lg
export const getCurrentBreakpoint = () => getBreakpoint(window.innerWidth)