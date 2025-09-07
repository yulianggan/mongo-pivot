export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  message?: string;
}

export interface HealthResponse {
  status: 'ok' | 'error';
  timestamp: string;
  version?: string;
}

export interface Collection {
  name: string;
  count?: number;
}

export interface CollectionsResponse {
  collections: string[];
}

export interface PivotQuery {
  collection: string;
  limit?: number;
  skip?: number;
  filters?: Record<string, any>;
  rows: string[];
  cols: string[];
  vals: Array<{
    field: string;
    agg: 'sum' | 'count' | 'avg' | 'min' | 'max';
  }>;
  subtotal?: boolean;
}

export interface PivotData {
  headers: string[][];
  rows: Array<{
    values: (string | number | null)[];
    subtotals?: Record<string, number>;
  }>;
  grandTotals?: Record<string, number>;
  metadata?: {
    totalRows: number;
    rowFields: string[];
    colFields: string[];
    valueFields: string[];
  };
}

export interface FieldInfo {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'object';
  path: string;
  sample?: any;
}

export interface ComputedField {
  name: string;
  expression: string;
  enabled: boolean;
}

export interface FieldFormat {
  field: string;
  type: 'number' | 'currency' | 'percentage' | 'date';
  decimals?: number;
  prefix?: string;
  suffix?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  config: {
    layout: {
      rows: string[];
      cols: string[];
      vals: Array<{
        field: string;
        agg: 'sum' | 'count' | 'avg' | 'min' | 'max';
      }>;
    };
    formats?: Record<string, FieldFormat>;
    computedFields?: ComputedField[];
    filters?: Record<string, any>;
    viewMode?: 'pivot' | 'raw';
    subtotalEnabled?: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface FileUploadResponse {
  success: boolean;
  data?: any[];
  fields?: FieldInfo[];
  message?: string;
  rows?: number;
}

export interface FilterConfig {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains';
  value: any;
}

export interface AppConfig {
  apiBase: string;
  maxUploadSize: number;
  allowedFileTypes: string[];
  defaultLimit: number;
  maxLimit: number;
}

export interface DragItem {
  type: string;
  field: FieldInfo;
  index?: number;
}

export type ViewMode = 'pivot' | 'raw';

// Export upload types
export * from './upload';