import React, { useState } from 'react'
import { Filter } from 'lucide-react'
import type { PivotData } from '@/types'

interface FilterPanelProps {
  pivotData: PivotData | null
  onApplyFilters: (filters: Record<string, any>) => void
  onClearFilters: () => void
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  pivotData,
  onApplyFilters,
  onClearFilters
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [rowFilters, setRowFilters] = useState<Record<string, any>>({})
  const [metricFilters, setMetricFilters] = useState<Record<string, any>>({})

  if (isCollapsed) {
    return (
      <div className="filter-panel collapsed">
        <button
          className="panel-toggle"
          onClick={() => setIsCollapsed(false)}
          title="显示筛选器"
        >
          ▶
        </button>
      </div>
    )
  }

  return (
    <div className="filter-panel">
      <div className="panel-header">
        <h2 className="flex items-center gap-2">
          <Filter size={20} />
          筛选器
        </h2>
        <button
          className="panel-toggle"
          onClick={() => setIsCollapsed(true)}
          title="隐藏筛选器"
        >
          ◀
        </button>
      </div>

      <div id="filterContainer" className="filter-container">
        <div className="filter-section">
          <h3>行字段筛选</h3>
          <div className="filter-list">
            {pivotData?.metadata?.rowFields.map(field => (
              <FilterItem
                key={field}
                field={field}
                type="row"
                value={rowFilters[field] || ''}
                onChange={(value) => setRowFilters(prev => ({ ...prev, [field]: value }))}
              />
            )) || (
              <div className="text-sm text-muted p-2">请先加载数据</div>
            )}
          </div>
        </div>

        <div className="filter-section">
          <h3>指标筛选</h3>
          <div className="filter-list">
            {pivotData?.metadata?.valueFields.map(field => (
              <FilterItem
                key={field}
                field={field}
                type="metric"
                value={metricFilters[field] || ''}
                onChange={(value) => setMetricFilters(prev => ({ ...prev, [field]: value }))}
              />
            )) || (
              <div className="text-sm text-muted p-2">请先加载数据</div>
            )}
          </div>
        </div>
      </div>

      <div className="row">
        <button
          onClick={onClearFilters}
          className="secondary"
        >
          清除所有筛选
        </button>
        <button
          onClick={() => onApplyFilters({ ...rowFilters, ...metricFilters })}
          disabled={!pivotData}
        >
          应用筛选
        </button>
      </div>

      <div className="resize-handle" />
    </div>
  )
}

interface FilterItemProps {
  field: string
  type: 'row' | 'metric'
  value: any
}

const FilterItem: React.FC<FilterItemProps> = ({ field, type, value, onChange }) => {
  const [operator, setOperator] = useState('contains')
  const [filterValue, setFilterValue] = useState('')

  const operators = type === 'row' 
    ? [
        { value: 'contains', label: '包含' },
        { value: 'eq', label: '等于' },
        { value: 'ne', label: '不等于' },
        { value: 'in', label: '在列表中' },
      ]
    : [
        { value: 'eq', label: '等于' },
        { value: 'gt', label: '大于' },
        { value: 'gte', label: '大于等于' },
        { value: 'lt', label: '小于' },
        { value: 'lte', label: '小于等于' },
      ]

  const handleApply = () => {
    onChange({ operator, value: filterValue })
  }

  return (
    <div className="filter-item">
      <label>{field}</label>
      <select
        value={operator}
        onChange={(e) => setOperator(e.target.value)}
      >
        {operators.map(op => (
          <option key={op.value} value={op.value}>
            {op.label}
          </option>
        ))}
      </select>
      <input
        type={type === 'metric' ? 'number' : 'text'}
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
        placeholder={operator === 'in' ? '值1,值2,值3' : '筛选值'}
      />
      <button
        onClick={handleApply}
        className="text-xs py-1"
      >
        应用
      </button>
    </div>
  )
}

export default FilterPanel