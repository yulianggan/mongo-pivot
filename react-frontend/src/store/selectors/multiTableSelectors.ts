import { createSelector } from '@reduxjs/toolkit'
import { RootState } from '../types'
import type { 
  JoinConfig, 
  FieldMapping, 
  JoinSuggestion, 
  MultiTableQuery,
  RelationshipNode,
  RelationshipEdge,
  FieldInfo
} from '../slices/multiTableSlice'

// 基础选择器
const selectMultiTable = (state: RootState) => state.multiTable

// 实体选择器
export const selectCollections = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.ids.collections.map(id => multiTable.entities.collections[id])
)

export const selectFields = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.ids.fields.map(id => multiTable.entities.fields[id])
)

export const selectJoins = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.ids.joins.map(id => multiTable.entities.joins[id])
)

// 选中状态选择器
export const selectSelectedCollection = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.selected.collection ? 
    multiTable.entities.collections[multiTable.selected.collection] : null
)

export const selectSelectedFields = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.selected.fields
    .map(id => multiTable.entities.fields[id])
    .filter(Boolean)
)

export const selectSelectedJoin = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.selected.join ?
    multiTable.entities.joins[multiTable.selected.join] : null
)

// 派生状态选择器
export const selectActiveJoinId = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.activeJoinId
)

export const selectActiveJoin = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.activeJoinId ?
    multiTable.entities.joins[multiTable.activeJoinId] : null
)

export const selectFieldMappings = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.fieldMappings
)

export const selectSuggestions = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.suggestions
)

export const selectQuery = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.query
)

export const selectResults = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.results
)

export const selectViewMode = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.viewMode
)

export const selectExpandedPanels = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.expandedPanels
)

// UI状态选择器
export const selectIsLoading = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.loading
)

export const selectError = createSelector(
  [selectMultiTable],
  (multiTable) => multiTable.error
)

// 复杂派生选择器

/**
 * 选择可连接的集合
 * 分析集合之间的连接可能性
 */
export const selectJoinableCollections = createSelector(
  [selectCollections, selectJoins],
  (collections, joins) => {
    return collections.map(collection => {
      const collectionJoins = joins.filter(join => 
        join.leftCollection === collection.id || join.rightCollection === collection.id
      )
      
      const joinedCollectionIds = new Set<string>()
      collectionJoins.forEach(join => {
        if (join.leftCollection === collection.id) {
          joinedCollectionIds.add(join.rightCollection)
        }
        if (join.rightCollection === collection.id) {
          joinedCollectionIds.add(join.leftCollection)
        }
      })
      
      return {
        ...collection,
        joinCount: collectionJoins.length,
        joinedCollections: Array.from(joinedCollectionIds),
        isJoinable: collectionJoins.length > 0,
      }
    })
  }
)

/**
 * 选择集合的可用字段
 */
export const selectCollectionFields = createSelector(
  [selectFields, (state: RootState, collectionId: string) => collectionId],
  (fields, collectionId) => fields.filter(field => 
    field.collection === collectionId || field.path.startsWith(`${collectionId}.`)
  )
)

/**
 * 选择连接的可用字段
 */
export const selectJoinFields = createSelector(
  [selectActiveJoin, selectFields],
  (activeJoin, fields) => {
    if (!activeJoin) {
      return { leftFields: [], rightFields: [] }
    }
    
    const leftFields = fields.filter(field => 
      field.collection === activeJoin.leftCollection ||
      field.path.startsWith(`${activeJoin.leftCollection}.`)
    )
    
    const rightFields = fields.filter(field => 
      field.collection === activeJoin.rightCollection ||
      field.path.startsWith(`${activeJoin.rightCollection}.`)
    )
    
    return { leftFields, rightFields }
  }
)

/**
 * 选择连接的建议
 * 基于集合和字段匹配算法
 */
export const selectJoinSuggestions = createSelector(
  [selectSuggestions, selectCollections, selectFields],
  (suggestions, collections, fields) => {
    return suggestions.map(suggestion => {
      const leftCollection = collections.find(c => c.id === suggestion.leftCollection)
      const rightCollection = collections.find(c => c.id === suggestion.rightCollection)
      const leftField = fields.find(f => 
        f.collection === suggestion.leftCollection && f.name === suggestion.leftField
      )
      const rightField = fields.find(f => 
        f.collection === suggestion.rightCollection && f.name === suggestion.rightField
      )
      
      return {
        ...suggestion,
        leftCollectionName: leftCollection?.name || suggestion.leftCollection,
        rightCollectionName: rightCollection?.name || suggestion.rightCollection,
        leftFieldType: leftField?.type,
        rightFieldType: rightField?.type,
        isCompatible: leftField?.type === rightField?.type,
      }
    })
  }
)

/**
 * 选择查询验证错误
 */
export const selectQueryValidationErrors = createSelector(
  [selectQuery, selectCollections, selectJoins],
  (query, collections, joins) => {
    const errors: Array<{ field: string; message: string; severity: 'error' | 'warning' | 'info' }> = []
    
    if (query.collections.length === 0) {
      errors.push({
        field: 'collections',
        message: '至少需要选择一个集合',
        severity: 'error',
      })
    }
    
    if (query.fields.length === 0) {
      errors.push({
        field: 'fields',
        message: '至少需要选择一个字段',
        severity: 'error',
      })
    }
    
    // 验证连接完整性
    if (query.joins.length > 0) {
      query.joins.forEach(joinId => {
        const join = joins.find(j => j.id === joinId)
        if (!join) {
          errors.push({
            field: `join.${joinId}`,
            message: '连接配置不存在',
            severity: 'error',
          })
        } else {
          // 验证连接字段是否存在
          const leftCollectionExists = collections.some(c => c.id === join.leftCollection)
          const rightCollectionExists = collections.some(c => c.id === join.rightCollection)
          
          if (!leftCollectionExists) {
            errors.push({
              field: `join.${joinId}.leftCollection`,
              message: `左集合 ${join.leftCollection} 不存在`,
              severity: 'error',
            })
          }
          
          if (!rightCollectionExists) {
            errors.push({
              field: `join.${joinId}.rightCollection`,
              message: `右集合 ${join.rightCollection} 不存在`,
              severity: 'error',
            })
          }
        }
      })
    }
    
    // 验证字段是否存在
    query.fields.forEach(field => {
      const collectionExists = collections.some(c => c.id === field.collection)
      if (!collectionExists) {
        errors.push({
          field: `field.${field.name}.collection`,
          message: `字段 ${field.name} 引用的集合 ${field.collection} 不存在`,
          severity: 'error',
        })
      }
    })
    
    return errors
  }
)

/**
 * 选择字段映射统计
 */
export const selectFieldMappingStats = createSelector(
  [selectFieldMappings, selectJoins],
  (fieldMappings, joins) => {
    const stats = {
      total: fieldMappings.length,
      enabled: fieldMappings.filter(m => m.enabled).length,
      byJoin: {} as Record<string, number>,
      byType: {} as Record<string, number>,
    }
    
    fieldMappings.forEach(mapping => {
      // 按连接统计
      if (!stats.byJoin[mapping.joinId]) {
        stats.byJoin[mapping.joinId] = 0
      }
      stats.byJoin[mapping.joinId]++
      
      // 按类型统计
      if (!stats.byType[mapping.mappingType]) {
        stats.byType[mapping.mappingType] = 0
      }
      stats.byType[mapping.mappingType]++
    })
    
    return stats
  }
)

/**
 * 选择连接统计
 */
export const selectJoinStats = createSelector(
  [selectJoins],
  (joins) => {
    const stats = {
      total: joins.length,
      enabled: joins.filter(j => j.enabled).length,
      byType: {} as Record<string, number>,
      byCollection: {} as Record<string, number>,
    }
    
    joins.forEach(join => {
      // 按类型统计
      if (!stats.byType[join.type]) {
        stats.byType[join.type] = 0
      }
      stats.byType[join.type]++
      
      // 按集合统计
      if (!stats.byCollection[join.leftCollection]) {
        stats.byCollection[join.leftCollection] = 0
      }
      if (!stats.byCollection[join.rightCollection]) {
        stats.byCollection[join.rightCollection] = 0
      }
      stats.byCollection[join.leftCollection]++
      stats.byCollection[join.rightCollection]++
    })
    
    return stats
  }
)

/**
 * 生成关系图数据
 */
export const selectRelationshipGraph = createSelector(
  [selectCollections, selectJoins, selectFields],
  (collections, joins, fields) => {
    const nodes: RelationshipNode[] = []
    const edges: RelationshipEdge[] = []
    
    // 添加集合节点
    collections.forEach((collection, index) => {
      nodes.push({
        id: collection.id,
        label: collection.name,
        type: 'collection',
        collection: collection.id,
        data: {
          rowCount: collection.count || 0,
          fieldCount: fields.filter(f => f.collection === collection.id).length,
        },
      })
    })
    
    // 添加连接边
    joins.forEach((join, index) => {
      edges.push({
        id: join.id,
        source: join.leftCollection,
        target: join.rightCollection,
        label: join.name,
        type: 'join',
        directional: true,
        data: {
          joinType: join.type,
          leftField: join.leftField,
          rightField: join.rightField,
          enabled: join.enabled,
        },
      })
    })
    
    return { nodes, edges }
  }
)

/**
 * 选择可用的连接类型建议
 */
export const selectJoinTypeSuggestions = createSelector(
  [selectSelectedCollection, selectCollections],
  (selectedCollection, collections) => {
    if (!selectedCollection) return []
    
    return [
      {
        type: 'inner',
        description: '内连接 - 只返回匹配的记录',
        useCase: '当需要两个表都有匹配数据时',
        recommended: true,
      },
      {
        type: 'left',
        description: '左连接 - 返回左表所有记录',
        useCase: '当需要保留左表所有记录时',
        recommended: false,
      },
      {
        type: 'right',
        description: '右连接 - 返回右表所有记录',
        useCase: '当需要保留右表所有记录时',
        recommended: false,
      },
      {
        type: 'full',
        description: '全连接 - 返回两个表的所有记录',
        useCase: '当需要保留两个表的所有记录时',
        recommended: false,
      },
    ]
  }
)

/**
 * 选择查询构建器状态
 */
export const selectQueryBuilderState = createSelector(
  [selectQuery, selectCollections, selectJoins, selectFields, selectQueryValidationErrors],
  (query, collections, joins, fields, validationErrors) => {
    const availableCollections = collections.filter(c => 
      query.collections.includes(c.id)
    )
    
    const availableFields = fields.filter(f => 
      query.collections.includes(f.collection)
    )
    
    const availableJoins = joins.filter(j => 
      query.joins.includes(j.id)
    )
    
    return {
      query,
      availableCollections,
      availableFields,
      availableJoins,
      validationErrors,
      isValid: validationErrors.length === 0,
      canExecute: query.collections.length > 0 && query.fields.length > 0,
    }
  }
)

/**
 * 选择字段分析数据
 */
export const selectFieldAnalysis = createSelector(
  [selectFields, selectCollections],
  (fields, collections) => {
    const analysis = {
      totalFields: fields.length,
      byType: {} as Record<string, number>,
      byCollection: {} as Record<string, number>,
      nullableFields: 0,
      uniqueFields: 0,
    }
    
    fields.forEach(field => {
      // 按类型统计
      if (!analysis.byType[field.type]) {
        analysis.byType[field.type] = 0
      }
      analysis.byType[field.type]++
      
      // 按集合统计
      if (!analysis.byCollection[field.collection]) {
        analysis.byCollection[field.collection] = 0
      }
      analysis.byCollection[field.collection]++
      
      // 统计可空字段
      if (field.stats?.nullCount > 0) {
        analysis.nullableFields++
      }
      
      // 统计唯一字段
      if (field.stats?.uniqueCount === field.stats?.totalCount) {
        analysis.uniqueFields++
      }
    })
    
    return analysis
  }
)

/**
 * 选择性能优化建议
 */
export const selectPerformanceSuggestions = createSelector(
  [selectQuery, selectJoins, selectFields],
  (query, joins, fields) => {
    const suggestions: Array<{
      type: 'warning' | 'info' | 'success'
      message: string
      recommendation: string
      priority: 'high' | 'medium' | 'low'
    }> = []
    
    // 检查连接数量
    if (query.joins.length > 5) {
      suggestions.push({
        type: 'warning',
        message: '查询包含过多连接（>5个）',
        recommendation: '考虑简化查询或分批处理',
        priority: 'high',
      })
    }
    
    // 检查字段数量
    if (query.fields.length > 50) {
      suggestions.push({
        type: 'warning',
        message: '查询选择的字段过多（>50个）',
        recommendation: '只选择必要的字段以提高性能',
        priority: 'medium',
      })
    }
    
    // 检查缺少索引的字段
    query.fields.forEach(field => {
      const fieldInfo = fields.find(f => 
        f.collection === field.collection && f.name === field.field
      )
      if (fieldInfo && !fieldInfo.stats) {
        suggestions.push({
          type: 'info',
          message: `字段 ${field.field} 缺少统计信息`,
          recommendation: '建议分析字段以优化查询',
          priority: 'low',
        })
      }
    })
    
    return suggestions
  }
)

/**
 * 导出所有选择器
 */
export default {
  selectMultiTable,
  selectCollections,
  selectFields,
  selectJoins,
  selectSelectedCollection,
  selectSelectedFields,
  selectSelectedJoin,
  selectActiveJoin,
  selectFieldMappings,
  selectSuggestions,
  selectQuery,
  selectResults,
  selectViewMode,
  selectIsLoading,
  selectError,
  selectJoinableCollections,
  selectCollectionFields,
  selectJoinFields,
  selectJoinSuggestions,
  selectQueryValidationErrors,
  selectFieldMappingStats,
  selectJoinStats,
  selectRelationshipGraph,
  selectJoinTypeSuggestions,
  selectQueryBuilderState,
  selectFieldAnalysis,
  selectPerformanceSuggestions,
} as const;