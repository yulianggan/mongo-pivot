import axios, { AxiosError } from 'axios';
import type {
  ChunkUploadConfig,
  FileChunk,
  UploadSession,
  ChunkUploadProgress,
  UploadError,
  InitializeUploadResponse,
  ChunkUploadResponse,
  FinalizeUploadResponse,
  UploadProgressInfo,
} from '@/types/upload';
import { DEFAULT_UPLOAD_CONFIG } from '@/types/upload';

export class StreamUploader {
  private config: ChunkUploadConfig;
  private uploadSessions: Map<string, UploadSession> = new Map();
  private abortControllers: Map<string, AbortController> = new Map();
  private progressCallbacks: Map<string, (progress: UploadProgressInfo) => void> = new Map();

  constructor(config?: Partial<ChunkUploadConfig>) {
    this.config = { ...DEFAULT_UPLOAD_CONFIG, ...config };
  }

  /**
   * 生成唯一上传ID
   */
  private generateUploadId(): string {
    return `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 格式化文件大小
   */
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * 格式化时间（秒到分:秒）
   */
  private formatTime(seconds: number): string {
    if (seconds === Infinity || isNaN(seconds) || seconds < 0) {
      return '--:--';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * 创建文件分块
   */
  private createChunks(file: File): FileChunk[] {
    const chunks: FileChunk[] = [];
    const totalChunks = Math.ceil(file.size / this.config.chunkSize);

    for (let i = 0; i < totalChunks; i++) {
      const start = i * this.config.chunkSize;
      const end = Math.min(start + this.config.chunkSize, file.size);
      
      chunks.push({
        index: i,
        blob: file.slice(start, end),
        size: end - start,
        start,
        end,
      });
    }

    return chunks;
  }

  /**
   * 初始化上传会话
   */
  private async initializeUpload(
    uploadId: string,
    filename: string,
    totalChunks: number,
    totalSize: number
  ): Promise<InitializeUploadResponse> {
    try {
      const response = await axios.post('/api/upload/initialize', {
        uploadId,
        filename,
        totalChunks,
        totalSize,
        chunkSize: this.config.chunkSize,
      });

      return response.data;
    } catch (error) {
      throw this.handleError(error, '初始化上传失败');
    }
  }

  /**
   * 上传单个分块
   */
  private async uploadChunk(
    chunk: FileChunk,
    uploadId: string,
    retryCount: number = 0
  ): Promise<ChunkUploadResponse> {
    const abortController = this.abortControllers.get(uploadId);
    if (abortController?.signal.aborted) {
      throw new Error('上传已取消');
    }

    try {
      const formData = new FormData();
      formData.append('chunk', chunk.blob);
      formData.append('chunkIndex', chunk.index.toString());
      formData.append('uploadId', uploadId);
      formData.append('chunkSize', chunk.size.toString());

      const response = await axios.post('/api/upload/chunk', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        signal: abortController?.signal,
        timeout: this.config.uploadTimeout,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const chunkProgress = (progressEvent.loaded / progressEvent.total) * 100;
            this.notifyChunkProgress(uploadId, chunk.index, chunkProgress);
          }
        },
      });

      return response.data;
    } catch (error) {
      if (retryCount < this.config.maxRetries) {
        // 指数退避重试
        const delayMs = 1000 * Math.pow(2, retryCount);
        await this.delay(delayMs);
        return this.uploadChunk(chunk, uploadId, retryCount + 1);
      }
      throw this.handleError(error, `分块 ${chunk.index} 上传失败`);
    }
  }

  /**
   * 并发上传分块
   */
  private async uploadChunks(
    chunks: FileChunk[],
    uploadId: string,
    session: UploadSession
  ): Promise<void> {
    const uploadQueue = [...chunks];
    const uploading = new Set<Promise<void>>();
    const completed = new Set<number>();
    const failed = new Set<number>();

    while (uploadQueue.length > 0 || uploading.size > 0) {
      // 检查是否取消
      if (session.status === 'cancelled') {
        break;
      }

      // 启动新的上传任务，直到达到并发限制
      while (uploading.size < this.config.maxConcurrency && uploadQueue.length > 0) {
        const chunk = uploadQueue.shift()!;
        
        const uploadTask = this.uploadChunk(chunk, uploadId)
          .then((response) => {
            completed.add(chunk.index);
            session.uploadedChunks.add(chunk.index);
            session.bytesUploaded += chunk.size;
            this.updateSessionProgress(session);
          })
          .catch((error) => {
            failed.add(chunk.index);
            console.error(`分块 ${chunk.index} 上传失败:`, error);
            // 将失败的分块重新加入队列
            uploadQueue.push(chunk);
          })
          .finally(() => {
            uploading.delete(uploadTask);
          });

        uploading.add(uploadTask);
      }

      // 等待至少一个上传任务完成
      if (uploading.size > 0) {
        await Promise.race(uploading);
      }
    }

    if (failed.size > 0) {
      throw new Error(`${failed.size} 个分块上传失败`);
    }
  }

  /**
   * 完成上传
   */
  private async finalizeUpload(uploadId: string): Promise<FinalizeUploadResponse> {
    try {
      const response = await axios.post('/api/upload/finalize', { uploadId });
      return response.data;
    } catch (error) {
      throw this.handleError(error, '完成上传失败');
    }
  }

  /**
   * 更新会话进度
   */
  private updateSessionProgress(session: UploadSession): void {
    const now = Date.now();
    const elapsed = (now - session.startTime) / 1000; // 秒
    const bytesUploaded = session.bytesUploaded;
    
    // 计算上传速度 (bytes/second)
    const speed = bytesUploaded / elapsed;
    
    // 计算剩余时间
    const remainingBytes = session.totalSize - bytesUploaded;
    const remainingTime = speed > 0 ? remainingBytes / speed : Infinity;

    session.speed = speed;
    session.remainingTime = remainingTime;
    session.lastProgressTime = now;

    // 通知进度回调
    this.notifyProgress(session);
  }

  /**
   * 通知进度回调
   */
  private notifyProgress(session: UploadSession): void {
    const callback = this.progressCallbacks.get(session.uploadId);
    if (callback) {
      const progressInfo: UploadProgressInfo = {
        uploadId: session.uploadId,
        filename: session.filename,
        totalSize: session.totalSize,
        uploadedSize: session.bytesUploaded,
        percentage: (session.bytesUploaded / session.totalSize) * 100,
        speed: session.speed,
        remainingTime: session.remainingTime,
        status: session.status,
        chunks: {
          total: session.totalChunks,
          completed: session.uploadedChunks.size,
          failed: 0,
          uploading: 0,
        },
      };
      callback(progressInfo);
    }
  }

  /**
   * 通知分块进度
   */
  private notifyChunkProgress(uploadId: string, chunkIndex: number, progress: number): void {
    // 这里可以实现更详细的分块进度通知
    console.log(`分块 ${chunkIndex} 上传进度: ${progress.toFixed(1)}%`);
  }

  /**
   * 错误处理
   */
  private handleError(error: any, context: string): UploadError {
    console.error(`${context}:`, error);

    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      if (axiosError.response) {
        return {
          code: 'SERVER_ERROR',
          message: `${context}: ${axiosError.response.data?.message || axiosError.response.statusText}`,
          retryable: axiosError.response.status >= 500,
        };
      } else if (axiosError.request) {
        return {
          code: 'NETWORK_ERROR',
          message: `${context}: 网络连接失败`,
          retryable: true,
        };
      }
    }

    return {
      code: 'UNKNOWN_ERROR',
      message: `${context}: ${error.message || '未知错误'}`,
      retryable: false,
    };
  }

  /**
   * 上传文件（主要接口）
   */
  async uploadFile(
    file: File,
    options: {
      sheet?: string;
      startRow?: number;
      onProgress?: (progress: UploadProgressInfo) => void;
    } = {}
  ): Promise<FinalizeUploadResponse> {
    const uploadId = this.generateUploadId();
    const chunks = this.createChunks(file);
    const totalChunks = chunks.length;

    // 创建上传会话
    const session: UploadSession = {
      uploadId,
      filename: file.name,
      totalChunks,
      totalSize: file.size,
      uploadedChunks: new Set(),
      status: 'initializing',
      startTime: Date.now(),
      lastProgressTime: Date.now(),
      bytesUploaded: 0,
      speed: 0,
      remainingTime: Infinity,
    };

    this.uploadSessions.set(uploadId, session);
    this.progressCallbacks.set(uploadId, options.onProgress || (() => {}));
    this.abortControllers.set(uploadId, new AbortController());

    try {
      // 初始化上传
      session.status = 'uploading';
      await this.initializeUpload(uploadId, file.name, totalChunks, file.size);

      // 上传分块
      await this.uploadChunks(chunks, uploadId, session);

      // 完成上传
      session.status = 'finalizing';
      this.notifyProgress(session);
      
      const result = await this.finalizeUpload(uploadId);
      
      session.status = 'completed';
      this.notifyProgress(session);

      return result;
    } catch (error) {
      session.status = 'failed';
      session.error = error instanceof Error ? error.message : '上传失败';
      this.notifyProgress(session);
      throw error;
    } finally {
      // 清理资源
      this.cleanup(uploadId);
    }
  }

  /**
   * 取消上传
   */
  cancelUpload(uploadId: string): void {
    const session = this.uploadSessions.get(uploadId);
    if (session) {
      session.status = 'cancelled';
      this.notifyProgress(session);
    }

    const abortController = this.abortControllers.get(uploadId);
    if (abortController) {
      abortController.abort();
    }

    this.cleanup(uploadId);
  }

  /**
   * 暂停上传
   */
  pauseUpload(uploadId: string): void {
    const session = this.uploadSessions.get(uploadId);
    if (session && session.status === 'uploading') {
      session.status = 'pausing';
      this.notifyProgress(session);
    }
  }

  /**
   * 恢复上传
   */
  resumeUpload(uploadId: string): void {
    const session = this.uploadSessions.get(uploadId);
    if (session && (session.status === 'paused' || session.status === 'pausing')) {
      session.status = 'uploading';
      session.startTime = Date.now() - (session.lastProgressTime - session.startTime);
      this.notifyProgress(session);
    }
  }

  /**
   * 获取上传进度
   */
  getUploadProgress(uploadId: string): UploadProgressInfo | null {
    const session = this.uploadSessions.get(uploadId);
    if (!session) return null;

    return {
      uploadId: session.uploadId,
      filename: session.filename,
      totalSize: session.totalSize,
      uploadedSize: session.bytesUploaded,
      percentage: (session.bytesUploaded / session.totalSize) * 100,
      speed: session.speed,
      remainingTime: session.remainingTime,
      status: session.status,
      chunks: {
        total: session.totalChunks,
        completed: session.uploadedChunks.size,
        failed: 0,
        uploading: 0,
      },
      error: session.error,
    };
  }

  /**
   * 清理上传会话
   */
  private cleanup(uploadId: string): void {
    this.uploadSessions.delete(uploadId);
    this.progressCallbacks.delete(uploadId);
    this.abortControllers.delete(uploadId);
  }

  /**
   * 获取所有活跃的上传会话
   */
  getActiveUploads(): string[] {
    return Array.from(this.uploadSessions.keys());
  }
}

// 单例实例
export const streamUploader = new StreamUploader();