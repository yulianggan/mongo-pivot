import { PivotQuery, PivotData, FieldInfo, Collection, UserProfile } from '@/types'

export interface PivotFieldConfig {
  field: FieldInfo
  index: number
  aggregation?: 'sum' | 'count' | 'avg' | 'min' | 'max'
}

export interface PivotFilterConfig {
  field: string
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains'
  value: any
}

export interface DragState {
  isDragging: boolean
  draggedField: FieldInfo | null
  dragSource: 'rows' | 'cols' | 'vals' | 'fields' | null
  dragTarget: 'rows' | 'cols' | 'vals' | null
  dragIndex: number | null
}

export interface PivotConfig {
  collection: string
  rows: PivotFieldConfig[]
  cols: PivotFieldConfig[]
  vals: PivotFieldConfig[]
  filters: PivotFilterConfig[]
  limit: number
  skip: number
  subtotal: boolean
}

export interface CollectionsState {
  // Data
  items: Collection[];
  selectedId: string | null;
  fields: Record<string, FieldInfo[]>; // collectionName -> fields
  
  // UI State
  loading: boolean;
  error: string | null;
  
  // Cache
  cache: {
    items: {
      data: Collection[];
      timestamp: number;
      expiresAt: number;
    } | null;
    fields: Record<string, {
      data: FieldInfo[];
      timestamp: number;
      expiresAt: number;
    }>;
  };
}

export interface PivotState {
  // Configuration
  config: PivotConfig
  
  // Data
  data: PivotData | null
  fields: FieldInfo[]
  availableFields: FieldInfo[]
  
  // UI State
  dragState: DragState
  selectedField: string | null
  expandedRows: string[]
  
  // Async State
  loading: boolean
  error: string | null
  
  // Mode
  isUploadedMode: boolean
  viewMode: 'pivot' | 'raw'
}

export interface MultiTableState {
  joins: Record<string, JoinConfig>;
  activeJoinId: string | null;
  fieldMappings: FieldMapping[];
  query: MultiTableQuery;
  results: MultiTableResult | null;
  loading: boolean;
  error: string | null;
  uiState: {
    viewMode: 'design' | 'preview' | 'results';
    expandedPanels: string[];
  };
}

export interface JoinConfig {
  id: string;
  name: string;
  leftCollection: string;
  rightCollection: string;
  leftField: string;
  rightField: string;
  joinType: 'inner' | 'left' | 'right' | 'full';
  enabled: boolean;
}

export interface FieldMapping {
  id: string;
  sourceCollection: string;
  sourceField: string;
  targetCollection: string;
  targetField: string;
  transformation?: string;
}

export interface MultiTableQuery {
  collections: string[];
  joins: string[];
  fields: string[];
  filters?: Record<string, any>;
  limit?: number;
}

export interface MultiTableResult {
  data: any[];
  metadata: {
    totalRows: number;
    collections: string[];
    fields: string[];
  };
}

export interface UIState {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  activeTab: 'pivot' | 'multi-table' | 'settings';
  notifications: Notification[];
  modals: {
    upload: boolean;
    export: boolean;
    settings: boolean;
  };
}

export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  timestamp: number;
}

export interface PreferencesState {
  userId: string | null;
  profiles: UserProfile[];
  activeProfileId: string | null;
  settings: {
    autoSave: boolean;
    autoRefresh: boolean;
    refreshInterval: number;
    pageSize: number;
    dateFormat: string;
    numberFormat: {
      decimals: number;
      thousandsSeparator: string;
      decimalSeparator: string;
    };
  };
}

export interface RootState {
  collections: CollectionsState;
  pivot: PivotState;
  multiTable: MultiTableState;
  ui: UIState;
  preferences: PreferencesState;
}