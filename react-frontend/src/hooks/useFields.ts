import { useState, useEffect } from 'react'
import type { FieldInfo } from '@/types'

interface FieldLayout {
  rows: string[]
  cols: string[]
  vals: Array<{ field: string; agg: 'sum' | 'count' | 'avg' | 'min' | 'max' }>
}

export function useFields(collection: string) {
  const [fields, setFields] = useState<FieldInfo[]>([])
  const [layout, setLayout] = useState<FieldLayout>({
    rows: [],
    cols: [],
    vals: [],
  })
  const [computedFields, setComputedFields] = useState<Array<{ name: string; expression: string }>>([])

  // Load fields when collection changes
  useEffect(() => {
    if (collection) {
      // This would typically fetch fields from API
      // For now, we'll use mock data
      setFields([
        { name: 'name', type: 'string', path: 'name' },
        { name: 'age', type: 'number', path: 'age' },
        { name: 'city', type: 'string', path: 'city' },
        { name: 'salary', type: 'number', path: 'salary' },
      ])
    } else {
      setFields([])
      setLayout({ rows: [], cols: [], vals: [] })
    }
  }, [collection])

  const addFieldToLayout = (field: string, zone: 'rows' | 'cols' | 'vals', agg?: 'sum' | 'count' | 'avg' | 'min' | 'max') => {
    setLayout(prev => {
      const newLayout = { ...prev }
      
      if (zone === 'vals') {
        if (!newLayout.vals.find(v => v.field === field)) {
          newLayout.vals.push({ field, agg: agg || 'sum' })
        }
      } else {
        if (!newLayout[zone].includes(field)) {
          newLayout[zone].push(field)
        }
      }
      
      return newLayout
    })
  }

  const removeFieldFromLayout = (field: string, zone: 'rows' | 'cols' | 'vals') => {
    setLayout(prev => {
      const newLayout = { ...prev }
      
      if (zone === 'vals') {
        newLayout.vals = newLayout.vals.filter(v => v.field !== field)
      } else {
        newLayout[zone] = newLayout[zone].filter(f => f !== field)
      }
      
      return newLayout
    })
  }

  const moveFieldInLayout = (field: string, fromZone: 'rows' | 'cols' | 'vals', toZone: 'rows' | 'cols' | 'vals') => {
    setLayout(prev => {
      const newLayout = { ...prev }
      
      // Remove from source zone
      if (fromZone === 'vals') {
        newLayout.vals = newLayout.vals.filter(v => v.field !== field)
      } else {
        newLayout[fromZone] = newLayout[fromZone].filter(f => f !== field)
      }
      
      // Add to target zone
      if (toZone === 'vals') {
        if (!newLayout.vals.find(v => v.field === field)) {
          newLayout.vals.push({ field, agg: 'sum' })
        }
      } else {
        if (!newLayout[toZone].includes(field)) {
          newLayout[toZone].push(field)
        }
      }
      
      return newLayout
    })
  }

  const updateAggFunction = (field: string, agg: 'sum' | 'count' | 'avg' | 'min' | 'max') => {
    setLayout(prev => ({
      ...prev,
      vals: prev.vals.map(v => 
        v.field === field ? { ...v, agg } : v
      )
    }))
  }

  return {
    fields,
    layout,
    computedFields,
    setLayout,
    setFields,
    setComputedFields,
    addFieldToLayout,
    removeFieldFromLayout,
    moveFieldInLayout,
    updateAggFunction,
  }
}