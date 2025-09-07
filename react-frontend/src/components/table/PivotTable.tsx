import React, { useState, useMemo } from 'react'
import { Table } from 'lucide-react'
import { formatValue } from '@/utils/data'
import type { PivotData, ViewMode } from '@/types'

interface PivotTableProps {
  data: PivotData | null
  loading: boolean
  error: string | null
  viewMode: ViewMode
  subtotalEnabled: boolean
}

const PivotTable: React.FC<PivotTableProps> = ({
  data,
  loading,
  error,
  viewMode,
  subtotalEnabled
}) => {
  const [freezeRows, setFreezeRows] = useState(1)
  const [freezeCols, setFreezeCols] = useState(0)
  const [isFrozen, setIsFrozen] = useState(false)

  const applyFreeze = () => {
    setIsFrozen(true)
  }

  const clearFreeze = () => {
    setFreezeRows(0)
    setFreezeCols(0)
    setIsFrozen(false)
  }

  const tableContent = useMemo(() => {
    if (!data || viewMode === 'raw') {
      return null
    }

    return (
      <table className="w-full border-collapse">
        <thead>
          {data.headers.map((headerRow, rowIndex) => (
            <tr key={rowIndex}>
              {headerRow.map((cell, cellIndex) => {
                const isCorner = rowIndex < freezeRows && cellIndex < freezeCols
                const isRowHeader = cellIndex < freezeCols
                const isColHeader = rowIndex < freezeRows

                return (
                  <th
                    key={cellIndex}
                    className={`
                      border border-gray-300 px-2 py-1 text-xs font-semibold
                      ${isCorner ? 'corner bg-blue-100' : ''}
                      ${isRowHeader ? 'row-header bg-gray-100' : ''}
                      ${isColHeader ? 'bg-gray-100' : ''}
                    `}
                    style={{
                      position: isFrozen && (isRowHeader || isCorner) ? 'sticky' : undefined,
                      left: isFrozen && (isRowHeader || isCorner) ? `${cellIndex * 80}px` : undefined,
                      top: isFrozen && (isColHeader || isCorner) ? `${rowIndex * 24}px` : undefined,
                      zIndex: isCorner ? 15 : isRowHeader ? 5 : isColHeader ? 10 : 1,
                    }}
                  >
                    {cell}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {data.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="hover:bg-gray-50">
              {row.values.map((cell, cellIndex) => {
                const isRowHeader = cellIndex < freezeCols
                const value = cell ?? ''
                const formattedValue = typeof value === 'number' 
                  ? formatValue(value, 'number')
                  : String(value)

                return (
                  <td
                    key={cellIndex}
                    className={`
                      border border-gray-300 px-2 py-1 text-xs
                      ${isRowHeader ? 'row-header bg-gray-50 font-medium' : ''}
                    `}
                    style={{
                      position: isFrozen && isRowHeader ? 'sticky' : undefined,
                      left: isFrozen && isRowHeader ? `${cellIndex * 80}px` : undefined,
                      zIndex: isRowHeader ? 5 : 1,
                    }}
                  >
                    {formattedValue}
                  </td>
                )
              })}
            </tr>
          ))}
          
          {subtotalEnabled && data.grandTotals && (
            <tr className="bg-blue-50 font-semibold">
              <td
                colSpan={data.headers[0]?.length - Object.keys(data.grandTotals).length || 1}
                className="border border-gray-300 px-2 py-1 text-xs text-right"
              >
                总计
              </td>
              {Object.entries(data.grandTotals).map(([key, value]) => (
                <td key={key} className="border border-gray-300 px-2 py-1 text-xs font-semibold">
                  {formatValue(value, 'number')}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    )
  }, [data, viewMode, freezeRows, freezeCols, isFrozen, subtotalEnabled])

  if (loading) {
    return (
      <div className="panel flex items-center justify-center">
        <div className="loading">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2">加载数据中...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="panel">
        <div className="error">
          <strong>错误:</strong> {error}
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="panel flex items-center justify-center">
        <div className="text-center text-muted">
          <Table size={48} className="mx-auto mb-4 opacity-50" />
          <p>暂无数据</p>
          <p className="text-sm">请先配置数据源并加载数据</p>
        </div>
      </div>
    )
  }

  if (viewMode === 'raw') {
    return (
      <div className="panel">
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <p className="text-sm text-blue-800">原始数据视图开发中，即将推出...</p>
        </div>
        <div className="text-muted">
          <p>切换到透视视图查看数据</p>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="table-controls">
        <div className="flex items-center gap-4">
          <h3 className="flex items-center gap-2 m-0">
            <Table size={16} />
            数据透视表
          </h3>
          <span className="text-sm text-muted">
            {data.metadata?.totalRows || 0} 行
          </span>
        </div>
        
        <div className="freeze-controls">
          <label className="flex items-center gap-1">
            冻结行数:
            <input
              type="number"
              min="0"
              max="10"
              value={freezeRows}
              onChange={(e) => setFreezeRows(parseInt(e.target.value) || 0)}
              className="w-12 text-xs"
            />
          </label>
          
          <label className="flex items-center gap-1">
            冻结列数:
            <input
              type="number"
              min="0"
              max="10"
              value={freezeCols}
              onChange={(e) => setFreezeCols(parseInt(e.target.value) || 0)}
              className="w-12 text-xs"
            />
          </label>
          
          <button
            onClick={applyFreeze}
            className="secondary text-xs"
          >
            应用冻结
          </button>
          
          <button
            onClick={clearFreeze}
            className="secondary text-xs"
          >
            取消冻结
          </button>
        </div>
      </div>

      <div className="pivot crosshair">
        {tableContent}
      </div>
    </div>
  )
}

export default PivotTable