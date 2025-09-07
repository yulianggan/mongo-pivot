import React, { useState } from 'react'
import { Search, Plus, X, Calculator } from 'lucide-react'
import { useDragDrop, useFieldDropZone } from '@/hooks/useDragDrop'
import { DragItem, FieldInfo } from '@/types'
import { useFields } from '@/hooks/useFields'

interface FieldManagerProps {
  fields: FieldInfo[]
  layout: {
    rows: string[]
    cols: string[]
    vals: Array<{ field: string; agg: 'sum' | 'count' | 'avg' | 'min' | 'max' }>
  }
  onLayoutChange: (layout: any) => void
}

const FieldManager: React.FC<FieldManagerProps> = ({ fields, layout, onLayoutChange }) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [showComputed, setShowComputed] = useState(false)
  const [newComputedField, setNewComputedField] = useState({ name: '', expression: '' })

  const fieldManager = useFields('')
  fieldManager.fields = fields
  fieldManager.layout = layout
  fieldManager.setLayout = onLayoutChange

  const filteredFields = fields.filter(field =>
    field.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    field.path.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleDrop = (item: DragItem, dropZone: string) => {
    const { field } = item
    if (dropZone === 'rows') {
      fieldManager.addFieldToLayout(field.path, 'rows')
    } else if (dropZone === 'cols') {
      fieldManager.addFieldToLayout(field.path, 'cols')
    } else if (dropZone === 'vals') {
      fieldManager.addFieldToLayout(field.path, 'vals', 'sum')
    }
  }

  const DraggableField: React.FC<{ field: FieldInfo }> = ({ field }) => {
    const { drag, isDragging } = useDragDrop({ field, onDrop: handleDrop, dropZone: '' })
    
    return (
      <div
        ref={drag}
        className={`field ${isDragging ? 'dragging' : ''}`}
        style={{ opacity: isDragging ? 0.5 : 1 }}
      >
        {field.name}
      </div>
    )
  }

  const DropZone: React.FC<{ 
    title: string
    zone: 'rows' | 'cols' | 'vals'
    fields: string[] | Array<{ field: string; agg: string }>
  }> = ({ title, zone, fields }) => {
    const { drop, isOver, canDrop } = useFieldDropZone({ onDrop: handleDrop, dropZone: zone })
    
    return (
      <div>
        <h3>{title}</h3>
        <div
          ref={drop}
          className={`dropzone ${isOver ? 'bg-blue-100' : ''} ${canDrop ? 'border-blue-400' : ''}`}
          style={{ 
            minHeight: '60px',
            backgroundColor: isOver ? '#dbeafe' : undefined,
            borderColor: canDrop ? '#3b82f6' : undefined,
          }}
        >
          {zone === 'vals' 
            ? (fields as Array<{ field: string; agg: string }>).map(({ field, agg }) => (
                <div key={field} className="field flex items-center justify-between">
                  <span>{field} ({agg})</span>
                  <div className="flex gap-1">
                    <select
                      value={agg}
                      onChange={(e) => fieldManager.updateAggFunction(field, e.target.value as any)}
                      className="text-xs py-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <option value="sum">求和</option>
                      <option value="count">计数</option>
                      <option value="avg">平均</option>
                      <option value="min">最小</option>
                      <option value="max">最大</option>
                    </select>
                    <button
                      onClick={() => fieldManager.removeFieldFromLayout(field, 'vals')}
                      className="p-1 hover:bg-red-100 rounded"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
              ))
            : (fields as string[]).map(field => (
                <div key={field} className="field flex items-center justify-between">
                  <span>{field}</span>
                  <button
                    onClick={() => fieldManager.removeFieldFromLayout(field, zone as any)}
                    className="p-1 hover:bg-red-100 rounded"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))
          }
        </div>
      </div>
    )
  }

  const addComputedField = () => {
    if (newComputedField.name && newComputedField.expression) {
      // Add computed field logic here
      setNewComputedField({ name: '', expression: '' })
      setShowComputed(false)
    }
  }

  return (
    <div className="space-y-4">
      <h2>字段管理</h2>
      
      <div className="fields-box-new">
        <div className="fields-available">
          <h3>可用字段</h3>
          <div className="relative">
            <Search className="absolute left-2 top-2 w-4 h-4 text-muted" />
            <input
              type="text"
              placeholder="筛选字段..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="list">
            {filteredFields.map(field => (
              <DraggableField key={field.path} field={field} />
            ))}
          </div>
        </div>
        
        <div className="fields-zones">
          <DropZone title="行字段" zone="rows" fields={layout.rows} />
          <DropZone title="列字段" zone="cols" fields={layout.cols} />
          <DropZone title="指标（聚合）" zone="vals" fields={layout.vals} />
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="flex items-center gap-2">
          <Calculator size={16} />
          自定义字段
        </h3>
        
        {showComputed ? (
          <div className="space-y-2">
            <div className="grid2">
              <input
                placeholder="字段名称"
                value={newComputedField.name}
                onChange={(e) => setNewComputedField(prev => ({ ...prev, name: e.target.value }))}
              />
              <input
                placeholder="计算公式"
                value={newComputedField.expression}
                onChange={(e) => setNewComputedField(prev => ({ ...prev, expression: e.target.value }))}
              />
            </div>
            <div className="flex gap-2">
              <button onClick={addComputedField} className="flex items-center gap-1">
                <Plus size={14} />
                添加
              </button>
              <button 
                onClick={() => setShowComputed(false)} 
                className="secondary"
              >
                取消
              </button>
            </div>
          </div>
        ) : (
          <button 
            onClick={() => setShowComputed(true)} 
            className="secondary flex items-center gap-1"
          >
            <Plus size={14} />
            添加自定义字段
          </button>
        )}
      </div>
    </div>
  )
}

export default FieldManager