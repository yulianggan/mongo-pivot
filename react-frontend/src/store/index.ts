/**
 * Redux store configuration
 * Redux Toolkit store配置和中间件设置
 */

import { configureStore } from '@reduxjs/toolkit'
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux'
import { setupListeners } from '@reduxjs/toolkit/query'
import { persistStore, persistReducer, FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER } from 'redux-persist'
import storage from 'redux-persist/lib/storage'
import { RootState } from './types'
import collectionsReducer from './slices/collectionsSlice'
import pivotReducer from './slices/pivotSlice'
import multiTableReducer from './slices/multiTableSlice'
import uiReducer from './slices/uiSlice'
import preferencesReducer from './slices/preferencesSlice'
import multiTableAPI from './services/multiTableAPI'

// 临时占位reducers，后续会被实际的slice reducers替换
const placeholderReducer = (state = {}, _action: any) => state

// Redux Persist配置
const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['preferences'], // 只持久化用户偏好设置
}

// 持久化的reducers
const persistedReducer = persistReducer(persistConfig, preferencesReducer)

export const store = configureStore({
  reducer: {
    // 客户端状态
    ui: uiReducer,
    preferences: persistedReducer, // 使用持久化的reducer
    
    // 数据状态
    collections: collectionsReducer,
    pivot: pivotReducer,
    multiTable: multiTableReducer,
    
    // 异步状态
    loading: placeholderReducer,
    error: placeholderReducer,
  },
  
  // 中间件配置
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        ignoredPaths: ['payload.timestamp'],
      },
      immutableCheck: {
        ignoredPaths: ['payload'],
      },
    }).concat(multiTableAPI.middleware),
  
  // Redux DevTools配置
  devTools: process.env.NODE_ENV !== 'production',
  
  // 预加载状态（可以从localStorage恢复）
  preloadedState: loadState(),
})

/**
 * 从localStorage加载持久化状态
 */
function loadState(): Partial<RootState> | undefined {
  try {
    const serializedState = localStorage.getItem('mongo-pivot-state')
    if (serializedState === null) {
      return undefined
    }
    
    const loadedState = JSON.parse(serializedState)
    
    // 验证加载的状态结构
    if (loadedState.preferences) {
      return {
        preferences: loadedState.preferences,
      }
    }
    
    return undefined
  } catch (err) {
    console.error('Error loading state from localStorage:', err)
    return undefined
  }
}

/**
 * 保存状态到localStorage
 */
export function saveState(state: RootState): void {
  try {
    // 只保存用户偏好设置，避免保存大量数据
    const stateToSave = {
      preferences: state.preferences,
    }
    const serializedState = JSON.stringify(stateToSave)
    localStorage.setItem('mongo-pivot-state', serializedState)
  } catch (err) {
    console.error('Error saving state to localStorage:', err)
  }
}

// 监听store变化，自动保存到localStorage
let saveTimeout: NodeJS.Timeout
store.subscribe(() => {
  // 防抖保存，避免频繁写入
  clearTimeout(saveTimeout)
  saveTimeout = setTimeout(() => {
    saveState(store.getState())
  }, 1000)
})

// 设置RTK Query监听器（如果使用RTK Query）
setupListeners(store.dispatch)

// 创建persistor
export const persistor = persistStore(store)

// RootState和AppDispatch类型
export type { RootState } from './types'
export type AppDispatch = typeof store.dispatch

// 在整个应用程序中使用，而不是简单的`useDispatch`和`useSelector`
export const useAppDispatch = () => useDispatch<AppDispatch>()
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector

/**
 * 自定义hooks，用于简化状态管理
 * 注意：这些hooks将在slice实现后从hooks目录导出
 */
// export { useCollections } from './hooks/useCollections'
// export { usePivot } from './hooks/usePivot'
// export { useMultiTable } from './hooks/useMultiTable'
// export { useUI } from './hooks/useUI'
// export { usePreferences } from './hooks/usePreferences'
// export { useAppLoading } from './hooks/useAppLoading'
// export { useAppError } from './hooks/useAppError'