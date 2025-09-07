/**
 * 多表连接类型定义
 * Multi-table join type definitions
 */

// 表连接类型
export type JoinType = 'INNER' | 'LEFT' | 'RIGHT' | 'FULL';

// 字段数据类型
export type FieldType = 'string' | 'number' | 'date' | 'boolean' | 'object' | 'array';

// 表信息接口
export interface TableInfo {
  id: string;
  name: string;
  collection: string;
  fields: FieldInfo[];
  rowCount?: number;
  sampleData?: Record<string, any>;
}

// 字段信息接口
export interface FieldInfo {
  name: string;
  type: FieldType;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  nullable?: boolean;
  sampleValues?: any[];
}

// 连接条件接口
export interface JoinCondition {
  id: string;
  leftTable: string;
  leftField: string;
  rightTable: string;
  rightField: string;
  operator: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'LIKE';
}

// 表连接配置接口
export interface TableJoin {
  id: string;
  leftTable: string;
  rightTable: string;
  joinType: JoinType;
  conditions: JoinCondition[];
  alias?: string;
}

// 多表连接配置接口
export interface MultiTableConfig {
  tables: TableInfo[];
  joins: TableJoin[];
  selectedFields: SelectedField[];
  filters?: FilterCondition[];
  orderBy?: OrderByCondition[];
  limit?: number;
}

// 选中字段接口
export interface SelectedField {
  tableId: string;
  fieldName: string;
  alias?: string;
  aggregateFunction?: AggregateFunction;
}

// 聚合函数类型
export type AggregateFunction = 'COUNT' | 'SUM' | 'AVG' | 'MAX' | 'MIN' | 'FIRST' | 'LAST';

// 过滤条件接口
export interface FilterCondition {
  id: string;
  tableId: string;
  fieldName: string;
  operator: FilterOperator;
  value: any;
  logicalOperator?: 'AND' | 'OR';
}

// 过滤操作符
export type FilterOperator = '=' | '!=' | '>' | '<' | '>=' | '<=' | 'LIKE' | 'IN' | 'NOT_IN' | 'IS_NULL' | 'IS_NOT_NULL';

// 排序条件接口
export interface OrderByCondition {
  tableId: string;
  fieldName: string;
  direction: 'ASC' | 'DESC';
}

// 拖拽项目类型
export interface DragItem {
  type: 'table' | 'field' | 'join';
  id: string;
  data: any;
}

// 连接验证结果接口
export interface JoinValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  suggestions: string[];
}

// 验证错误接口
export interface ValidationError {
  type: 'MISSING_TABLE' | 'MISSING_FIELD' | 'TYPE_MISMATCH' | 'CIRCULAR_REFERENCE' | 'DUPLICATE_JOIN';
  message: string;
  tableId?: string;
  fieldName?: string;
  joinId?: string;
}

// 验证警告接口
export interface ValidationWarning {
  type: 'PERFORMANCE' | 'DATA_QUALITY' | 'MISSING_INDEX';
  message: string;
  severity: 'low' | 'medium' | 'high';
  suggestion?: string;
}

// 连接预览结果接口
export interface JoinPreviewResult {
  columns: PreviewColumn[];
  rows: any[][];
  rowCount: number;
  sampleSize: number;
  executionTime: number;
  errors?: string[];
}

// 预览列信息接口
export interface PreviewColumn {
  name: string;
  type: FieldType;
  tableId: string;
  fieldName: string;
  nullable: boolean;
}

// 组件状态接口
export interface MultiTableUIState {
  tables: TableInfo[];
  joins: TableJoin[];
  selectedTables: string[];
  draggedItem: DragItem | null;
  isDragging: boolean;
  validationResult: JoinValidationResult | null;
  previewResult: JoinPreviewResult | null;
  isLoading: boolean;
  error: string | null;
}

// 连接模板接口
export interface JoinTemplate {
  id: string;
  name: string;
  description: string;
  joins: Partial<TableJoin>[];
  recommendedFields: string[];
}

// 表关系图谱节点接口
export interface TableNode {
  id: string;
  table: TableInfo;
  position: { x: number; y: number };
  isSelected: boolean;
  isHighlighted: boolean;
}

// 表关系图谱连接边接口
export interface TableEdge {
  id: string;
  source: string;
  target: string;
  join: TableJoin;
  path: { x: number; y: number }[];
  isSelected: boolean;
  isHighlighted: boolean;
}

// 图谱布局配置接口
export interface GraphLayout {
  nodes: TableNode[];
  edges: TableEdge[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
}