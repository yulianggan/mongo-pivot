import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { 
  JoinConfig, 
  JoinSuggestion, 
  MultiTableQuery, 
  MultiTableResult,
  FieldMapping,
  JoinStats,
  ValidationResult 
} from '../slices/multiTableSlice'
import type { RootState } from '../types'

// API响应类型
interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

interface JoinValidationRequest {
  joinConfig: JoinConfig;
  sampleSize?: number;
}

interface JoinValidationResponse {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  estimatedMatchRate: number;
  sampleMatches: JoinMatch[];
}

interface ValidationError {
  field: string;
  message: string;
  code: string;
}

interface ValidationWarning {
  field: string;
  message: string;
  code: string;
}

interface JoinMatch {
  leftValue: any;
  rightValue: any;
  matchCount: number;
  matchPercentage: number;
}

interface JoinStatsRequest {
  joinId: string;
  forceRefresh?: boolean;
}

interface JoinStatsResponse {
  joinId: string;
  stats: JoinStats;
  lastUpdated: string;
}

interface AutoJoinRequest {
  collections: string[];
  fieldMatchingThreshold?: number;
  nameMatchingThreshold?: number;
  maxSuggestions?: number;
}

interface AutoJoinResponse {
  suggestions: JoinSuggestion[];
  matchedFields: MatchedField[];
  confidence: number;
}

interface MatchedField {
  leftCollection: string;
  rightCollection: string;
  leftField: string;
  rightField: string;
  matchType: 'exact' | 'similar' | 'pattern';
  confidence: number;
}

interface QueryPreviewRequest {
  query: MultiTableQuery;
  limit?: number;
}

interface QueryPreviewResponse {
  data: any[];
  columns: ResultColumn[];
  totalRows: number;
  executionTime: number;
  sql: string;
}

interface ResultColumn {
  name: string;
  type: string;
  collection: string;
  field: string;
  nullable: boolean;
}

interface FieldAnalysisRequest {
  collections: string[];
  fields?: string[];
  includeStats?: boolean;
  includePatterns?: boolean;
}

interface FieldAnalysisResponse {
  fields: FieldAnalysis[];
  relationships: FieldRelationship[];
}

interface FieldAnalysis {
  collection: string;
  field: string;
  type: string;
  stats: FieldStats;
  patterns?: FieldPattern[];
}

interface FieldStats {
  totalCount: number;
  nullCount: number;
  uniqueCount: number;
  min?: any;
  max?: any;
  avg?: number;
  median?: number;
  mode?: any;
}

interface FieldPattern {
  pattern: string;
  frequency: number;
  examples: any[];
}

interface FieldRelationship {
  leftCollection: string;
  rightCollection: string;
  leftField: string;
  rightField: string;
  relationshipType: 'one_to_one' | 'one_to_many' | 'many_to_one' | 'many_to_many';
  confidence: number;
}

interface RelationshipGraphRequest {
  collections: string[];
  joins: string[];
  includeFields?: boolean;
  includeStats?: boolean;
}

interface RelationshipGraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: GraphMetadata;
}

interface GraphNode {
  id: string;
  label: string;
  type: 'collection' | 'field' | 'join';
  collection?: string;
  field?: string;
  joinId?: string;
  data?: any;
  stats?: NodeStats;
}

interface NodeStats {
  rowCount: number;
  fieldCount: number;
  joinCount: number;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'contains' | 'joins' | 'references';
  label?: string;
  weight?: number;
  directional?: boolean;
}

interface GraphMetadata {
  totalNodes: number;
  totalEdges: number;
  collections: number;
  fields: number;
  joins: number;
}

interface SaveJoinConfigRequest {
  joinConfig: JoinConfig;
  saveAsTemplate?: boolean;
  templateName?: string;
}

interface LoadJoinConfigResponse {
  joinConfigs: JoinConfig[];
  templates: JoinTemplate[];
}

interface JoinTemplate {
  id: string;
  name: string;
  description?: string;
  config: JoinConfig;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  usageCount: number;
}

// 创建多表连接API服务
export const multiTableAPI = createApi({
  reducerPath: 'multiTableAPI',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1',
    prepareHeaders: (headers, { getState }) => {
      const state = getState() as RootState
      const token = state.preferences?.authToken || localStorage.getItem('authToken')
      if (token) {
        headers.set('authorization', `Bearer ${token}`)
      }
      headers.set('Content-Type', 'application/json')
      return headers
    },
  }),
  tagTypes: ['JoinConfig', 'JoinSuggestion', 'MultiTableQuery', 'FieldMapping', 'JoinStats'],
  endpoints: (builder) => ({
    // 获取连接建议
    getJoinSuggestions: builder.query<JoinSuggestion[], string[]>({
      query: (collections) => ({
        url: '/multi-table/suggestions',
        method: 'POST',
        body: { collections },
      }),
      providesTags: ['JoinSuggestion'],
    }),

    // 自动发现连接
    discoverJoins: builder.mutation<AutoJoinResponse, AutoJoinRequest>({
      query: (request) => ({
        url: '/multi-table/discover-joins',
        method: 'POST',
        body: request,
      }),
      invalidatesTags: ['JoinSuggestion'],
    }),

    // 验证连接配置
    validateJoin: builder.mutation<JoinValidationResponse, JoinValidationRequest>({
      query: (request) => ({
        url: '/multi-table/validate-join',
        method: 'POST',
        body: request,
      }),
    }),

    // 获取连接统计信息
    getJoinStats: builder.query<JoinStatsResponse, JoinStatsRequest>({
      query: ({ joinId, forceRefresh }) => ({
        url: `/multi-table/joins/${joinId}/stats`,
        params: { forceRefresh },
      }),
      providesTags: (result, error, { joinId }) => [
        { type: 'JoinStats', id: joinId },
      ],
    }),

    // 执行多表查询
    executeMultiTableQuery: builder.mutation<MultiTableResult, MultiTableQuery>({
      query: (query) => ({
        url: '/multi-table/query',
        method: 'POST',
        body: query,
      }),
      invalidatesTags: ['MultiTableQuery'],
    }),

    // 预览查询结果
    previewQuery: builder.mutation<QueryPreviewResponse, QueryPreviewRequest>({
      query: (request) => ({
        url: '/multi-table/preview',
        method: 'POST',
        body: request,
      }),
    }),

    // 获取查询执行计划
    getQueryPlan: builder.query<QueryPlan, MultiTableQuery>({
      query: (query) => ({
        url: '/multi-table/query-plan',
        method: 'POST',
        body: query,
      }),
    }),

    // 字段分析
    analyzeFields: builder.mutation<FieldAnalysisResponse, FieldAnalysisRequest>({
      query: (request) => ({
        url: '/multi-table/analyze-fields',
        method: 'POST',
        body: request,
      }),
    }),

    // 获取关系图数据
    getRelationshipGraph: builder.query<RelationshipGraphResponse, RelationshipGraphRequest>({
      query: (request) => ({
        url: '/multi-table/relationship-graph',
        method: 'POST',
        body: request,
      }),
    }),

    // 保存连接配置
    saveJoinConfig: builder.mutation<ApiResponse, SaveJoinConfigRequest>({
      query: (request) => ({
        url: '/multi-table/joins',
        method: 'POST',
        body: request,
      }),
      invalidatesTags: ['JoinConfig'],
    }),

    // 更新连接配置
    updateJoinConfig: builder.mutation<ApiResponse, { id: string; config: JoinConfig }>({
      query: ({ id, config }) => ({
        url: `/multi-table/joins/${id}`,
        method: 'PUT',
        body: config,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'JoinConfig', id },
        { type: 'JoinStats', id },
      ],
    }),

    // 删除连接配置
    deleteJoinConfig: builder.mutation<ApiResponse, string>({
      query: (id) => ({
        url: `/multi-table/joins/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['JoinConfig'],
    }),

    // 获取保存的连接配置
    getSavedJoinConfigs: builder.query<LoadJoinConfigResponse, void>({
      query: () => '/multi-table/joins',
      providesTags: ['JoinConfig'],
    }),

    // 获取连接模板
    getJoinTemplates: builder.query<JoinTemplate[], void>({
      query: () => '/multi-table/join-templates',
    }),

    // 保存字段映射
    saveFieldMappings: builder.mutation<ApiResponse, FieldMapping[]>({
      query: (mappings) => ({
        url: '/multi-table/field-mappings',
        method: 'POST',
        body: { mappings },
      }),
      invalidatesTags: ['FieldMapping'],
    }),

    // 获取保存的字段映射
    getFieldMappings: builder.query<FieldMapping[], { joinId?: string }>({
      query: (params) => ({
        url: '/multi-table/field-mappings',
        params,
      }),
      providesTags: ['FieldMapping'],
    }),

    // 测试连接性能
    testJoinPerformance: builder.mutation<PerformanceResult, { joinId: string; sampleSize?: number }>({
      query: ({ joinId, sampleSize }) => ({
        url: `/multi-table/joins/${joinId}/performance-test`,
        method: 'POST',
        body: { sampleSize },
      }),
    }),

    // 获取连接历史记录
    getJoinHistory: builder.query<JoinHistory[], { limit?: number; offset?: number }>({
      query: (params) => ({
        url: '/multi-table/join-history',
        params,
      }),
    }),

    // 导出连接配置
    exportJoinConfig: builder.mutation<Blob, { joinIds: string[]; format: 'json' | 'xml' | 'csv' }>({
      query: ({ joinIds, format }) => ({
        url: '/multi-table/export',
        method: 'POST',
        body: { joinIds, format },
        responseHandler: (response) => response.blob(),
      }),
    }),

    // 导入连接配置
    importJoinConfig: builder.mutation<ApiResponse, { file: File; overwrite?: boolean }>({
      query: ({ file, overwrite }) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('overwrite', overwrite?.toString() || 'false');
        
        return {
          url: '/multi-table/import',
          method: 'POST',
          body: formData,
          formData: true,
        };
      },
      invalidatesTags: ['JoinConfig'],
    }),
  }),
});

interface PerformanceResult {
  joinId: string;
  executionTime: number;
  memoryUsage: number;
  rowCount: number;
  matchRate: number;
  recommendations: string[];
}

interface JoinHistory {
  id: string;
  joinId: string;
  joinName: string;
  executedAt: string;
  executionTime: number;
  rowCount: number;
  success: boolean;
  error?: string;
}

interface QueryPlan {
  steps: QueryStep[];
  totalCost: number;
  estimatedRows: number;
}

interface QueryStep {
  type: 'scan' | 'join' | 'filter' | 'aggregate' | 'sort';
  description: string;
  cost: number;
  estimatedRows: number;
}

// 导出hooks
export const {
  // 查询hooks
  useGetJoinSuggestionsQuery,
  useDiscoverJoinsMutation,
  useValidateJoinMutation,
  useGetJoinStatsQuery,
  useExecuteMultiTableQueryMutation,
  usePreviewQueryMutation,
  useGetQueryPlanQuery,
  useAnalyzeFieldsMutation,
  useGetRelationshipGraphQuery,
  
  // 配置管理hooks
  useSaveJoinConfigMutation,
  useUpdateJoinConfigMutation,
  useDeleteJoinConfigMutation,
  useGetSavedJoinConfigsQuery,
  useGetJoinTemplatesQuery,
  
  // 字段映射hooks
  useSaveFieldMappingsMutation,
  useGetFieldMappingsQuery,
  
  // 工具hooks
  useTestJoinPerformanceMutation,
  useGetJoinHistoryQuery,
  useExportJoinConfigMutation,
  useImportJoinConfigMutation,
} = multiTableAPI;

// 重新导出API slice以供store使用
export default multiTableAPI;