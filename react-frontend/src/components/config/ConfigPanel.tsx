import React, { useState } from 'react'
import { Settings, Eye, Play } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { usePivotData } from '@/hooks/usePivotData'
import FieldManager from './FieldManager'
import FileUpload from './FileUpload'
import CloudProfiles from './CloudProfiles'
import { debounce } from '@/utils/data'
import type { ViewMode } from '@/types'

interface ConfigPanelProps {
  collections: string[]
  selectedCollection: string
  onCollectionChange: (collection: string) => void
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  subtotalEnabled: boolean
  onSubtotalToggle: (enabled: boolean) => void
  onExecuteQuery: (params: any) => void
  onPeekData: (params: { collection: string; limit?: number }) => void
  onExportData: (filename?: string) => void
  loading: boolean
}

interface ConfigForm {
  apiBase: string
  collection: string
  limit: number
  skip: number
  filters: string
  viewMode: ViewMode
}

const ConfigPanel: React.FC<ConfigPanelProps> = ({
  collections,
  selectedCollection,
  onCollectionChange,
  viewMode,
  onViewModeChange,
  subtotalEnabled,
  onSubtotalToggle,
  onExecuteQuery,
  onPeekData,
  onExportData,
  loading,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [healthStatus, setHealthStatus] = useState<'checking' | 'ok' | 'error'>('checking')
  const [apiBase, setApiBase] = useState('http://localhost:7002')
  
  const { register, handleSubmit, watch, formState: { errors } } = useForm<ConfigForm>({
    defaultValues: {
      apiBase: 'http://localhost:7002',
      collection: selectedCollection,
      limit: 5000,
      skip: 0,
      filters: '{}',
      viewMode: 'pivot',
    }
  })

  const { fields, layout, setLayout, uploadFile } = usePivotData()
  
  // Test API connection
  const testConnection = debounce(async (baseUrl: string) => {
    setHealthStatus('checking')
    try {
      const response = await fetch(`${baseUrl}/health`)
      const data = await response.json()
      setHealthStatus(data?.status === 'ok' ? 'ok' : 'error')
    } catch {
      setHealthStatus('error')
    }
  }, 500)

  const handlePeek = () => {
    if (selectedCollection) {
      onPeekData({ collection: selectedCollection, limit: 50 })
    }
  }

  const handleExecuteQuery = () => {
    if (!selectedCollection || layout.rows.length === 0) {
      return
    }

    const queryParams = {
      collection: selectedCollection,
      limit: watch('limit'),
      skip: watch('skip'),
      filters: JSON.parse(watch('filters') || '{}'),
      rows: layout.rows,
      cols: layout.cols,
      vals: layout.vals,
      subtotal: subtotalEnabled,
    }

    onExecuteQuery(queryParams)
  }

  const handleExport = () => {
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-')
    onExportData(`pivot-data-${timestamp}.csv`)
  }

  if (isCollapsed) {
    return (
      <div className="panel collapsed">
        <button
          className="panel-toggle"
          onClick={() => setIsCollapsed(false)}
          title="显示配置面板"
        >
          ▶
        </button>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="flex items-center gap-2">
          <Settings size={20} />
          数据源 & 透视配置
        </h2>
        <button
          className="panel-toggle"
          onClick={() => setIsCollapsed(true)}
          title="隐藏配置面板"
        >
          ◀
        </button>
      </div>

      <form onSubmit={handleSubmit(() => {})} className="space-y-4">
        {/* API Configuration */}
        <div>
          <label>后端 API 根地址</label>
          <div className="flex gap-2">
            <input
              {...register('apiBase')}
              className="flex-1"
              placeholder="http://localhost:7002"
              onChange={(e) => {
                setApiBase(e.target.value)
                testConnection(e.target.value)
              }}
            />
            <button
              type="button"
              className="secondary px-3"
              onClick={() => testConnection(apiBase)}
            >
              测试
            </button>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2 h-2 rounded-full ${
              healthStatus === 'ok' ? 'bg-green-500' :
              healthStatus === 'error' ? 'bg-red-500' :
              'bg-yellow-500'
            }`} />
            <span className="text-sm text-muted">
              {healthStatus === 'ok' ? '连接正常' :
               healthStatus === 'error' ? '连接失败' :
               '检测中...'}
            </span>
          </div>
        </div>

        {/* View Settings */}
        <div className="grid2">
          <div>
            <label>视图模式</label>
            <select
              {...register('viewMode')}
              onChange={(e) => onViewModeChange(e.target.value as ViewMode)}
            >
              <option value="pivot">透视</option>
              <option value="raw">原表</option>
            </select>
          </div>
          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={subtotalEnabled}
                onChange={(e) => onSubtotalToggle(e.target.checked)}
              />
              行小计
            </label>
          </div>
        </div>

        {/* Collection Selection */}<div>
          <label>选择集合</label>
          <select
            {...register('collection')}
            value={selectedCollection}
            onChange={(e) => onCollectionChange(e.target.value)}
            disabled={collections.length === 0}
          >
            <option value="">-- 请选择集合 --</option>
            {collections.map(collection => (
              <option key={collection} value={collection}>
                {collection}
              </option>
            ))}
          </select>
        </div>

        {/* Query Parameters */}
        <div className="grid2">
          <div>
            <label>Limit</label>
            <input
              {...register('limit', { valueAsNumber: true })}
              type="number"
              min="1"
              max="100000"
            />
          </div>
          <div>
            <label>Skip</label>
            <input
              {...register('skip', { valueAsNumber: true })}
              type="number"
              min="0"
            />
          </div>
        </div>

        <div>
          <label>Filters (JSON)</label>
          <textarea
            {...register('filters')}
            rows={3}
            className="font-mono text-xs"
            placeholder='{"status": "active", "amount": {"$gte": 100}}'
          />
          {errors.filters && (
            <span className="text-red-500 text-xs">JSON格式错误</span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handlePeek}
              disabled={!selectedCollection || loading}
              className="secondary flex items-center gap-1"
            >
              <Eye size={16} />
              查看前50条
            </button>
            
            <button
              type="button"
              onClick={handleExecuteQuery}
              disabled={!selectedCollection || fields.length === 0 || loading}
              className="flex items-center gap-1"
            >
              <Play size={16} />
              加载数据 → 透视表
            </button>
          </div>
          
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={!pivotData || loading}
              className="secondary flex items-center gap-1"
            >
              <Download size={16} />
              导出 CSV
            </button>
          </div>
        </div>
      </form>

      <hr className="my-4" />

      {/* File Upload */}
      <FileUpload onUpload={(file, options) => uploadFile({ file, options })} />

      <hr className="my-4" />

      {/* Field Management */}
      {fields.length > 0 && (
        <FieldManager
          fields={fields}
          layout={layout}
          onLayoutChange={setLayout}
        />
      )}

      <hr className="my-4" />

      {/* Cloud Profiles */}
      <CloudProfiles />
    </div>
  )
}

export default ConfigPanel