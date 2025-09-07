export interface ChunkUploadConfig {
  chunkSize: number;
  maxConcurrency: number;
  maxRetries: number;
  uploadTimeout: number;
  memoryThreshold: number;
}

export interface FileChunk {
  index: number;
  blob: Blob;
  size: number;
  start: number;
  end: number;
}

export interface UploadSession {
  uploadId: string;
  filename: string;
  totalChunks: number;
  totalSize: number;
  uploadedChunks: Set<number>;
  status: 'initializing' | 'uploading' | 'pausing' | 'paused' | 'finalizing' | 'completed' | 'failed' | 'cancelled';
  startTime: number;
  lastProgressTime: number;
  bytesUploaded: number;
  speed: number;
  remainingTime: number;
}

export interface ChunkUploadProgress {
  uploadId: string;
  chunkIndex: number;
  completed: number;
  total: number;
  speed: number;
  remainingTime: number;
  status: 'pending' | 'uploading' | 'completed' | 'failed' | 'retrying';
  error?: string;
}

export interface UploadProgressInfo {
  uploadId: string;
  filename: string;
  totalSize: number;
  uploadedSize: number;
  percentage: number;
  speed: number;
  remainingTime: number;
  status: 'initializing' | 'uploading' | 'pausing' | 'paused' | 'finalizing' | 'completed' | 'failed' | 'cancelled';
  chunks: {
    total: number;
    completed: number;
    failed: number;
    uploading: number;
  };
  error?: string;
}

export interface ChunkUploadResponse {
  success: boolean;
  chunkIndex: number;
  uploadId: string;
  received: number;
  total: number;
  complete: boolean;
  message?: string;
}

export interface InitializeUploadResponse {
  success: boolean;
  uploadId: string;
  totalChunks: number;
  chunkSize: number;
  message?: string;
}

export interface FinalizeUploadResponse {
  success: boolean;
  uploadId: string;
  filePath: string;
  message?: string;
}

export interface UploadError {
  code: 'NETWORK_ERROR' | 'SERVER_ERROR' | 'CHUNK_ERROR' | 'VALIDATION_ERROR' | 'UNKNOWN_ERROR';
  message: string;
  chunkIndex?: number;
  retryable: boolean;
}

export const DEFAULT_UPLOAD_CONFIG: ChunkUploadConfig = {
  chunkSize: 5 * 1024 * 1024, // 5MB
  maxConcurrency: 3,
  maxRetries: 3,
  uploadTimeout: 30000, // 30 seconds
  memoryThreshold: 100 * 1024 * 1024, // 100MB
};