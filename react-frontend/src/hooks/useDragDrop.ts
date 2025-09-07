import { useDrag, useDrop } from 'react-dnd'
import type { FieldInfo, DragItem } from '@/types'

interface DragDropOptions {
  field: FieldInfo
  index?: number
  onDrop: (item: DragItem, dropZone: string) => void
  dropZone: string
}

export function useDragDrop({ field, index, onDrop, dropZone }: DragDropOptions) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'field',
    item: { type: 'field', field, index },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }))

  const [{ isOver, canDrop }, drop] = useDrop(() => ({
    accept: 'field',
    drop: (item: DragItem) => onDrop(item, dropZone),
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  }))

  return {
    drag,
    drop,
    isDragging,
    isOver,
    canDrop,
  }
}

interface UseFieldDropZoneOptions {
  onDrop: (item: DragItem, dropZone: string) => void
  dropZone: string
  accept?: string[]
}

export function useFieldDropZone({ onDrop, dropZone, accept = ['field'] }: UseFieldDropZoneOptions) {
  const [{ isOver, canDrop }, drop] = useDrop(() => ({
    accept,
    drop: (item: DragItem) => onDrop(item, dropZone),
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  }))

  return {
    drop,
    isOver,
    canDrop,
  }
}