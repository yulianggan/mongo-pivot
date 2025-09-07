import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit'
import { apiService } from '@/services/api'
import { RootState } from '../types'

// 连接类型定义
export interface JoinConfig {
  id: string;
  name: string;
  description?: string;
  type: 'inner' | 'left' | 'right' | 'full';
  leftCollection: string;
  rightCollection: string;
  leftField: string;
  rightField: string;
  leftAlias?: string;
  rightAlias?: string;
  condition?: JoinCondition;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JoinCondition {
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin';
  leftField: string;
  rightField: string;
  additionalConditions?: JoinCondition[];
}

// 字段映射定义
export interface FieldMapping {
  id: string;
  joinId: string;
  sourceField: string;
  targetField: string;
  sourceCollection: string;
  targetCollection: string;
  mappingType: 'direct' | 'transform' | 'aggregate';
  transform?: FieldTransform;
  aggregate?: FieldAggregate;
  enabled: boolean;
}

export interface FieldTransform {
  type: 'format' | 'calculate' | 'convert';
  config: Record<string, any>;
}

export interface FieldAggregate {
  type: 'sum' | 'count' | 'avg' | 'min' | 'max' | 'first' | 'last';
  groupBy?: string[];
}

// 连接建议
export interface JoinSuggestion {
  id: string;
  leftCollection: string;
  rightCollection: string;
  leftField: string;
  rightField: string;
  confidence: number;
  reason: string;
  type: 'name_match' | 'data_pattern' | 'foreign_key' | 'manual';
  sampleMatches?: JoinMatch[];
}

export interface JoinMatch {
  leftValue: any;
  rightValue: any;
  matchCount: number;
  matchPercentage: number;
}

// 多表查询
export interface MultiTableQuery {
  collections: string[];
  joins: string[];
  fields: QueryField[];
  filters?: QueryFilter[];
  aggregations?: QueryAggregation[];
  sorts?: QuerySort[];
  limit?: number;
  offset?: number;
}

export interface QueryField {
  name: string;
  collection: string;
  field: string;
  alias?: string;
  aggregate?: 'sum' | 'count' | 'avg' | 'min' | 'max';
  expression?: string;
}

export interface QueryFilter {
  field: string;
  collection: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains';
  value: any;
  logic?: 'and' | 'or';
}

export interface QueryAggregation {
  type: 'group' | 'rollup' | 'cube';
  fields: string[];
  measures: Array<{
    field: string;
    function: 'sum' | 'count' | 'avg' | 'min' | 'max';
    alias: string;
  }>;
}

export interface QuerySort {
  field: string;
  collection: string;
  direction: 'asc' | 'desc';
}

// 多表查询结果
export interface MultiTableResult {
  data: any[];
  columns: ResultColumn[];
  totalRows: number;
  executionTime: number;
  queryPlan?: QueryPlan;
  metadata?: ResultMetadata;
}

export interface ResultColumn {
  name: string;
  type: string;
  collection: string;
  field: string;
  nullable: boolean;
}

export interface QueryPlan {
  steps: QueryStep[];
  totalCost: number;
  estimatedRows: number;
}

export interface QueryStep {
  type: 'scan' | 'join' | 'filter' | 'aggregate' | 'sort';
  description: string;
  cost: number;
  estimatedRows: number;
}

export interface ResultMetadata {
  joinStats: JoinStats[];
  fieldStats: Record<string, FieldStats>;
  warnings?: string[];
}

export interface JoinStats {
  joinId: string;
  leftRows: number;
  rightRows: number;
  resultRows: number;
  matchRate: number;
}

export interface FieldStats {
  totalCount: number;
  nullCount: number;
  uniqueCount: number;
  min?: any;
  max?: any;
  avg?: number;
}

// 多表连接UI状态
export interface MultiTableUIState {
  viewMode: 'design' | 'preview' | 'results';
  expandedPanels: string[];
  selectedTab: string;
  relationshipGraph: RelationshipGraphState;
  fieldPanel: FieldPanelState;
  queryBuilder: QueryBuilderState;
}

export interface RelationshipGraphState {
  nodes: RelationshipNode[];
  edges: RelationshipEdge[];
  selectedNode: string | null;
  selectedEdge: string | null;
  layout: 'force' | 'hierarchical' | 'circular';
  zoom: number;
  center: { x: number; y: number };
  showLabels: boolean;
  showStats: boolean;
}

export interface RelationshipNode {
  id: string;
  label: string;
  type: 'collection' | 'join' | 'field';
  collection?: string;
  field?: string;
  x?: number;
  y?: number;
  expanded?: boolean;
  data?: any;
  style?: NodeStyle;
}

export interface NodeStyle {
  color?: string;
  size?: number;
  shape?: 'circle' | 'square' | 'diamond';
  icon?: string;
}

export interface RelationshipEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type: 'join' | 'mapping' | 'dependency';
  strength?: number;
  directional?: boolean;
  style?: EdgeStyle;
}

export interface EdgeStyle {
  color?: string;
  width?: number;
  dash?: boolean;
  arrow?: boolean;
}

export interface FieldPanelState {
  selectedCollection: string | null;
  expandedCollections: string[];
  searchTerm: string;
  filterTypes: string[];
  showStats: boolean;
  sortBy: 'name' | 'type' | 'usage';
}

export interface QueryBuilderState {
  activeSection: 'select' | 'join' | 'filter' | 'aggregate' | 'sort';
  showRawSQL: boolean;
  autoPreview: boolean;
  validationErrors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

// 初始状态
const initialState: MultiTableState = {
  entities: {
    collections: {},
    fields: {},
    joins: {},
  },
  ids: {
    collections: [],
    fields: [],
    joins: [],
  },
  selected: {
    collection: null,
    join: null,
    fields: [],
  },
  activeJoinId: null,
  fieldMappings: [],
  suggestions: [],
  query: {
    collections: [],
    joins: [],
    fields: [],
  },
  results: null,
  viewMode: 'design',
  expandedPanels: [],
  loading: false,
  error: null,
};

// 异步操作
export const fetchJoinSuggestions = createAsyncThunk(
  'multiTable/fetchJoinSuggestions',
  async ({ collections }: { collections: string[] }) => {
    const response = await apiService.getJoinSuggestions(collections);
    return response.suggestions;
  }
);

export const executeMultiTableQuery = createAsyncThunk(
  'multiTable/executeQuery',
  async (query: MultiTableQuery) => {
    const response = await apiService.executeMultiTableQuery(query);
    return response;
  }
);

export const validateJoinConfig = createAsyncThunk(
  'multiTable/validateJoin',
  async (joinConfig: JoinConfig) => {
    const response = await apiService.validateJoin(joinConfig);
    return response;
  }
);

export const fetchJoinStats = createAsyncThunk(
  'multiTable/fetchJoinStats',
  async (joinId: string) => {
    const response = await apiService.getJoinStats(joinId);
    return response;
  }
);

const multiTableSlice = createSlice({
  name: 'multiTable',
  initialState,
  reducers: {
    // 集合管理
    addCollection: (state, action: PayloadAction<Collection>) => {
      const collection = action.payload;
      state.entities.collections[collection.id] = collection;
      if (!state.ids.collections.includes(collection.id)) {
        state.ids.collections.push(collection.id);
      }
    },
    
    removeCollection: (state, action: PayloadAction<string>) => {
      const collectionId = action.payload;
      delete state.entities.collections[collectionId];
      state.ids.collections = state.ids.collections.filter(id => id !== collectionId);
      
      // 清理相关的连接和字段映射
      state.fieldMappings = state.fieldMappings.filter(
        mapping => mapping.sourceCollection !== collectionId && mapping.targetCollection !== collectionId
      );
      
      Object.keys(state.entities.joins).forEach(joinId => {
        const join = state.entities.joins[joinId];
        if (join.leftCollection === collectionId || join.rightCollection === collectionId) {
          delete state.entities.joins[joinId];
        }
      });
      
      state.ids.joins = state.ids.joins.filter(joinId => state.entities.joins[joinId]);
    },
    
    selectCollection: (state, action: PayloadAction<string | null>) => {
      state.selected.collection = action.payload;
    },
    
    // 字段管理
    addField: (state, action: PayloadAction<FieldInfo>) => {
      const field = action.payload;
      state.entities.fields[field.id] = field;
      if (!state.ids.fields.includes(field.id)) {
        state.ids.fields.push(field.id);
      }
    },
    
    removeField: (state, action: PayloadAction<string>) => {
      const fieldId = action.payload;
      delete state.entities.fields[fieldId];
      state.ids.fields = state.ids.fields.filter(id => id !== fieldId);
      state.selected.fields = state.selected.fields.filter(id => id !== fieldId);
    },
    
    selectField: (state, action: PayloadAction<string>) => {
      const fieldId = action.payload;
      if (!state.selected.fields.includes(fieldId)) {
        state.selected.fields.push(fieldId);
      }
    },
    
    deselectField: (state, action: PayloadAction<string>) => {
      const fieldId = action.payload;
      state.selected.fields = state.selected.fields.filter(id => id !== fieldId);
    },
    
    clearFieldSelection: (state) => {
      state.selected.fields = [];
    },
    
    // 连接管理
    addJoin: (state, action: PayloadAction<JoinConfig>) => {
      const join = action.payload;
      state.entities.joins[join.id] = join;
      if (!state.ids.joins.includes(join.id)) {
        state.ids.joins.push(join.id);
      }
      state.query.joins.push(join.id);
    },
    
    updateJoin: (state, action: PayloadAction<Partial<JoinConfig> & { id: string }>) => {
      const { id, ...updates } = action.payload;
      const join = state.entities.joins[id];
      if (join) {
        state.entities.joins[id] = { ...join, ...updates, updatedAt: new Date().toISOString() };
      }
    },
    
    removeJoin: (state, action: PayloadAction<string>) => {
      const joinId = action.payload;
      delete state.entities.joins[joinId];
      state.ids.joins = state.ids.joins.filter(id => id !== joinId);
      state.query.joins = state.query.joins.filter(id => id !== joinId);
      
      if (state.activeJoinId === joinId) {
        state.activeJoinId = null;
      }
      
      // 清理相关的字段映射
      state.fieldMappings = state.fieldMappings.filter(mapping => mapping.joinId !== joinId);
    },
    
    selectJoin: (state, action: PayloadAction<string | null>) => {
      state.selected.join = action.payload;
      state.activeJoinId = action.payload;
    },
    
    toggleJoinEnabled: (state, action: PayloadAction<string>) => {
      const joinId = action.payload;
      const join = state.entities.joins[joinId];
      if (join) {
        join.enabled = !join.enabled;
        join.updatedAt = new Date().toISOString();
      }
    },
    
    // 字段映射管理
    addFieldMapping: (state, action: PayloadAction<FieldMapping>) => {
      const mapping = action.payload;
      state.fieldMappings.push(mapping);
    },
    
    updateFieldMapping: (state, action: PayloadAction<Partial<FieldMapping> & { id: string }>) => {
      const { id, ...updates } = action.payload;
      const index = state.fieldMappings.findIndex(mapping => mapping.id === id);
      if (index !== -1) {
        state.fieldMappings[index] = { ...state.fieldMappings[index], ...updates };
      }
    },
    
    removeFieldMapping: (state, action: PayloadAction<string>) => {
      const mappingId = action.payload;
      state.fieldMappings = state.fieldMappings.filter(mapping => mapping.id !== mappingId);
    },
    
    toggleFieldMappingEnabled: (state, action: PayloadAction<string>) => {
      const mappingId = action.payload;
      const mapping = state.fieldMappings.find(m => m.id === mappingId);
      if (mapping) {
        mapping.enabled = !mapping.enabled;
      }
    },
    
    // 查询管理
    updateQuery: (state, action: PayloadAction<Partial<MultiTableQuery>>) => {
      state.query = { ...state.query, ...action.payload };
    },
    
    addQueryField: (state, action: PayloadAction<QueryField>) => {
      state.query.fields.push(action.payload);
    },
    
    removeQueryField: (state, action: PayloadAction<string>) => {
      const fieldName = action.payload;
      state.query.fields = state.query.fields.filter(field => field.name !== fieldName);
    },
    
    updateQueryField: (state, action: PayloadAction<Partial<QueryField> & { name: string }>) => {
      const { name, ...updates } = action.payload;
      const fieldIndex = state.query.fields.findIndex(field => field.name === name);
      if (fieldIndex !== -1) {
        state.query.fields[fieldIndex] = { ...state.query.fields[fieldIndex], ...updates };
      }
    },
    
    addQueryFilter: (state, action: PayloadAction<QueryFilter>) => {
      if (!state.query.filters) {
        state.query.filters = [];
      }
      state.query.filters.push(action.payload);
    },
    
    removeQueryFilter: (state, action: PayloadAction<number>) => {
      const index = action.payload;
      if (state.query.filters) {
        state.query.filters.splice(index, 1);
      }
    },
    
    clearQuery: (state) => {
      state.query = {
        collections: [],
        joins: [],
        fields: [],
      };
    },
    
    // UI状态管理
    setViewMode: (state, action: PayloadAction<'design' | 'preview' | 'results'>) => {
      state.viewMode = action.payload;
    },
    
    togglePanel: (state, action: PayloadAction<string>) => {
      const panelId = action.payload;
      const index = state.expandedPanels.indexOf(panelId);
      if (index === -1) {
        state.expandedPanels.push(panelId);
      } else {
        state.expandedPanels.splice(index, 1);
      }
    },
    
    expandPanel: (state, action: PayloadAction<string>) => {
      const panelId = action.payload;
      if (!state.expandedPanels.includes(panelId)) {
        state.expandedPanels.push(panelId);
      }
    },
    
    collapsePanel: (state, action: PayloadAction<string>) => {
      const panelId = action.payload;
      state.expandedPanels = state.expandedPanels.filter(id => id !== panelId);
    },
    
    // 建议管理
    setSuggestions: (state, action: PayloadAction<JoinSuggestion[]>) => {
      state.suggestions = action.payload;
    },
    
    addSuggestion: (state, action: PayloadAction<JoinSuggestion>) => {
      const suggestion = action.payload;
      const existingIndex = state.suggestions.findIndex(
        s => s.leftCollection === suggestion.leftCollection && 
             s.rightCollection === suggestion.rightCollection &&
             s.leftField === suggestion.leftField &&
             s.rightField === suggestion.rightField
      );
      
      if (existingIndex === -1) {
        state.suggestions.push(suggestion);
      } else {
        state.suggestions[existingIndex] = suggestion;
      }
    },
    
    removeSuggestion: (state, action: PayloadAction<string>) => {
      const suggestionId = action.payload;
      state.suggestions = state.suggestions.filter(s => s.id !== suggestionId);
    },
    
    // 结果管理
    setResults: (state, action: PayloadAction<MultiTableResult | null>) => {
      state.results = action.payload;
    },
    
    clearResults: (state) => {
      state.results = null;
    },
    
    // 错误处理
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    
    clearError: (state) => {
      state.error = null;
    },
    
    // 重置状态
    resetState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // 获取连接建议
      .addCase(fetchJoinSuggestions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchJoinSuggestions.fulfilled, (state, action) => {
        state.loading = false;
        state.suggestions = action.payload;
      })
      .addCase(fetchJoinSuggestions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '获取连接建议失败';
      })
      
      // 执行多表查询
      .addCase(executeMultiTableQuery.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(executeMultiTableQuery.fulfilled, (state, action) => {
        state.loading = false;
        state.results = action.payload;
        state.viewMode = 'results';
      })
      .addCase(executeMultiTableQuery.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '执行查询失败';
      })
      
      // 验证连接配置
      .addCase(validateJoinConfig.pending, (state) => {
        state.loading = true;
      })
      .addCase(validateJoinConfig.fulfilled, (state, action) => {
        state.loading = false;
        // 可以更新连接状态或显示验证结果
      })
      .addCase(validateJoinConfig.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '连接验证失败';
      })
      
      // 获取连接统计
      .addCase(fetchJoinStats.fulfilled, (state, action) => {
        const { joinId, stats } = action.payload;
        const join = state.entities.joins[joinId];
        if (join) {
          // 可以更新连接的统计信息
          join.data = { ...join.data, stats };
        }
      });
  },
});

// 导出actions
export const {
  addCollection,
  removeCollection,
  selectCollection,
  addField,
  removeField,
  selectField,
  deselectField,
  clearFieldSelection,
  addJoin,
  updateJoin,
  removeJoin,
  selectJoin,
  toggleJoinEnabled,
  addFieldMapping,
  updateFieldMapping,
  removeFieldMapping,
  toggleFieldMappingEnabled,
  updateQuery,
  addQueryField,
  removeQueryField,
  updateQueryField,
  addQueryFilter,
  removeQueryFilter,
  clearQuery,
  setViewMode,
  togglePanel,
  expandPanel,
  collapsePanel,
  setSuggestions,
  addSuggestion,
  removeSuggestion,
  setResults,
  clearResults,
  setError,
  clearError,
  resetState,
} = multiTableSlice.actions;

// 基础选择器
export const selectMultiTableState = (state: RootState) => state.multiTable;

export const selectCollections = (state: RootState) => 
  state.multiTable.ids.collections.map(id => state.multiTable.entities.collections[id]);

export const selectFields = (state: RootState) =>
  state.multiTable.ids.fields.map(id => state.multiTable.entities.fields[id]);

export const selectJoins = (state: RootState) =>
  state.multiTable.ids.joins.map(id => state.multiTable.entities.joins[id]);

export const selectActiveJoin = (state: RootState) =>
  state.multiTable.activeJoinId ? state.multiTable.entities.joins[state.multiTable.activeJoinId] : null;

export const selectSelectedCollection = (state: RootState) =>
  state.multiTable.selected.collection ? 
    state.multiTable.entities.collections[state.multiTable.selected.collection] : null;

export const selectSelectedFields = (state: RootState) =>
  state.multiTable.selected.fields.map(id => state.multiTable.entities.fields[id]).filter(Boolean);

export const selectFieldMappings = (state: RootState) => state.multiTable.fieldMappings;

export const selectSuggestions = (state: RootState) => state.multiTable.suggestions;

export const selectQuery = (state: RootState) => state.multiTable.query;

export const selectResults = (state: RootState) => state.multiTable.results;

export const selectViewMode = (state: RootState) => state.multiTable.viewMode;

export const selectLoading = (state: RootState) => state.multiTable.loading;

export const selectError = (state: RootState) => state.multiTable.error;

// 复杂选择器
export const selectJoinableCollections = (state: RootState) => {
  const collections = selectCollections(state);
  const joins = selectJoins(state);
  
  return collections.map(collection => ({
    ...collection,
    joinableFields: getJoinableFields(collection, joins, state),
    joinedCollections: getJoinedCollections(collection.id, joins),
  }));
};

export const selectJoinSuggestionsForCollections = (state: RootState, collectionIds: string[]) => {
  return state.multiTable.suggestions.filter(suggestion => 
    collectionIds.includes(suggestion.leftCollection) || 
    collectionIds.includes(suggestion.rightCollection)
  );
};

export const selectAvailableFieldsForJoin = (state: RootState, joinId: string) => {
  const join = state.multiTable.entities.joins[joinId];
  if (!join) return { leftFields: [], rightFields: [] };
  
  const leftCollection = state.multiTable.entities.collections[join.leftCollection];
  const rightCollection = state.multiTable.entities.collections[join.rightCollection];
  
  return {
    leftFields: leftCollection?.fields || [],
    rightFields: rightCollection?.fields || [],
  };
};

export const selectQueryValidationErrors = (state: RootState) => {
  const errors: ValidationError[] = [];
  const query = state.multiTable.query;
  
  if (query.collections.length === 0) {
    errors.push({
      field: 'collections',
      message: '至少需要选择一个集合',
      severity: 'error',
    });
  }
  
  if (query.fields.length === 0) {
    errors.push({
      field: 'fields',
      message: '至少需要选择一个字段',
      severity: 'error',
    });
  }
  
  // 检查连接完整性
  if (query.joins.length > 0) {
    query.joins.forEach(joinId => {
      const join = state.multiTable.entities.joins[joinId];
      if (!join) {
        errors.push({
          field: `join.${joinId}`,
          message: '连接配置不存在',
          severity: 'error',
        });
      }
    });
  }
  
  return errors;
};

// 辅助函数
function getJoinableFields(collection: Collection, joins: JoinConfig[], state: RootState): FieldInfo[] {
  const collectionFields = collection.fields || [];
  const usedFields = new Set<string>();
  
  joins.forEach(join => {
    if (join.leftCollection === collection.name) {
      usedFields.add(join.leftField);
    }
    if (join.rightCollection === collection.name) {
      usedFields.add(join.rightField);
    }
  });
  
  return collectionFields.filter(field => !usedFields.has(field.name));
}

function getJoinedCollections(collectionId: string, joins: JoinConfig[]): string[] {
  const joined = new Set<string>();
  
  joins.forEach(join => {
    if (join.leftCollection === collectionId) {
      joined.add(join.rightCollection);
    }
    if (join.rightCollection === collectionId) {
      joined.add(join.leftCollection);
    }
  });
  
  return Array.from(joined);
}

export default multiTableSlice.reducer;