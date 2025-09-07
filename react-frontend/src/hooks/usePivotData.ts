import { useState } from 'react'
import { useMutation } from 'react-query'
import { apiService } from '@/services/api'
import { discoverFields } from '@/utils/data'
import { streamUploader } from '@/utils/chunkUpload'
import type { PivotQuery, PivotData, FieldInfo } from '@/types'
import toast from 'react-hot-toast'

export function usePivotData() {
  const [pivotData, setPivotData] = useState<PivotData | null>(null)
  const [rawData, setRawData] = useState<any[]>([])
  const [fields, setFields] = useState<FieldInfo[]>([])
  const [isUploadedMode, setIsUploadedMode] = useState(false)

  const { mutate: executeQuery, isLoading: queryLoading } = useMutation(
    (query: PivotQuery) => apiService.queryPivot(query),
    {
      onSuccess: (data) => {
        setPivotData(data)
        toast.success('数据透视查询成功')
      },
      onError: (error: Error) => {
        toast.error(`查询失败: ${error.message}`)
      },
    }
  )

  const { mutate: peekData, isLoading: peekLoading } = useMutation(
    ({ collection, limit = 50 }: { collection: string; limit?: number }) => 
      apiService.peekData(collection, limit),
    {
      onSuccess: (data) => {
        setRawData(data)
        const discoveredFields = discoverFields(data)
        setFields(discoveredFields)
        setIsUploadedMode(false)
        toast.success(`成功获取前 ${data.length} 条数据`)
      },
      onError: (error: Error) => {
        toast.error(`数据预览失败: ${error.message}`)
      },
    }
  )

  // 分块上传文件（新的实现）
  const { mutate: uploadFileChunked, isLoading: uploadChunkedLoading } = useMutation(
    ({ file, options }: { file: File; options?: { sheet?: string; startRow?: number } }) =>
      streamUploader.uploadFile(file, {
        ...options,
        onProgress: (progress) => {
          // 这里可以处理进度更新，如果需要的话
          console.log('Upload progress:', progress.percentage.toFixed(1) + '%');
        }
      }),
    {
      onSuccess: (response) => {
        // 假设后端返回的数据格式与之前相同
        if (response.success) {
          // 这里需要后端API返回实际的数据
          // 暂时使用模拟数据，实际应该从response中获取
          toast.success('文件上传成功，正在处理数据...')
          // 这里应该调用后端API获取处理后的数据
          // 临时方案：使用现有的uploadFile作为fallback来获取数据
          return; // 等待后端实现
        }
      },
      onError: (error: Error) => {
        toast.error(`文件上传失败: ${error.message}`)
      },
    }
  )

  // 保持向后兼容的传统上传方法
  const { mutate: uploadFile, isLoading: uploadLegacyLoading } = useMutation(
    ({ file, options }: { file: File; options?: { sheet?: string; startRow?: number } }) => 
      apiService.uploadFile(file, options),
    {
      onSuccess: (response) => {
        if (response.success && response.data) {
          setRawData(response.data)
          const discoveredFields = discoverFields(response.data)
          setFields(discoveredFields)
          setIsUploadedMode(true)
          toast.success(`文件上传成功，共 ${response.rows} 行数据`)
        } else {
          toast.error(response.message || '文件上传失败')
        }
      },
      onError: (error: Error) => {
        toast.error(`文件上传失败: ${error.message}`)
      },
    }
  )

  const { mutate: exportData } = useMutation(
    (_filename?: string) => {
      if (!pivotData || !rawData.length) {
        throw new Error('没有可导出的数据')
      }
      return apiService.exportToCSV(rawData)
    },
    {
      onSuccess: (blob, filename) => {
        const exportFilename = filename || 'pivot-data.csv'
        apiService.downloadFile(blob, exportFilename)
        toast.success('数据导出成功')
      },
      onError: (error: Error) => {
        toast.error(`导出失败: ${error.message}`)
      },
    }
  )

  return {
    pivotData,
    rawData,
    fields,
    isUploadedMode,
    loading: queryLoading || peekLoading || uploadLegacyLoading || uploadChunkedLoading,
    error: null,
    executeQuery,
    peekData,
    uploadFile,
    uploadFileChunked,
    exportData,
  }
}