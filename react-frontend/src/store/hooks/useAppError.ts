/**
 * 应用错误状态管理Hook
 * 管理全局和操作级别的错误状态
 */

import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '../index'

export const useAppError = () => {
  const dispatch = useAppDispatch()
  
  // 选择器
  const globalError = useAppSelector((state) => state.error.global)
  const operations = useAppSelector((state) => state.error.operations)

  // Action creators
  const setGlobalError = useCallback((error: string | null) => {
    // TODO: 实现设置全局错误的action
    console.log('Setting global error:', error)
  }, [dispatch])

  const setOperationError = useCallback((operationId: string, error: string | null) => {
    // TODO: 实现设置操作错误的action
    console.log('Setting operation error:', operationId, error)
  }, [dispatch])

  const clearGlobalError = useCallback(() => {
    // TODO: 实现清除全局错误的action
    console.log('Clearing global error')
  }, [dispatch])

  const clearOperationError = useCallback((operationId: string) => {
    // TODO: 实现清除操作错误的action
    console.log('Clearing operation error:', operationId)
  }, [dispatch])

  const clearAllErrors = useCallback(() => {
    // TODO: 实现清除所有错误的action
    console.log('Clearing all errors')
  }, [dispatch])

  const hasOperationError = useCallback((operationId: string): boolean => {
    return !!operations[operationId]
  }, [operations])

  const getOperationError = useCallback((operationId: string): string | null => {
    return operations[operationId] || null
  }, [operations])

  const getAllErrors = useCallback((): Record<string, string> => {
    const allErrors: Record<string, string> = {}
    
    if (globalError) {
      allErrors['global'] = globalError
    }
    
    Object.entries(operations).forEach(([operationId, error]) => {
      if (error) {
        allErrors[operationId] = error
      }
    })
    
    return allErrors
  }, [globalError, operations])

  return {
    // 状态
    globalError,
    operations,
    
    // 计算属性
    hasError: globalError !== null || Object.values(operations).some(error => error !== null),
    errorCount: Object.values(operations).filter(error => error !== null).length + (globalError ? 1 : 0),
    allErrors: getAllErrors(),
    
    // 方法
    setGlobalError,
    setOperationError,
    clearGlobalError,
    clearOperationError,
    clearAllErrors,
    hasOperationError,
    getOperationError,
  }
}