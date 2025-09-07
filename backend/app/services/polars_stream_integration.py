import polars as pl
from typing import AsyncIterator, Dict, Any, Optional, List, Union
from pathlib import Path
import asyncio
import logging
from datetime import datetime

from .stream_data_processor import StreamDataProcessor, ProcessingError
from polars_engine import PolarsDataEngine, MemoryManager, PerformanceMonitor

logger = logging.getLogger(__name__)


class PolarsStreamDataProcessor:
    """Polars流式数据处理器 - 集成StreamDataProcessor与PolarsDataEngine"""
    
    def __init__(self, 
                 stream_processor: Optional[StreamDataProcessor] = None,
                 polars_engine: Optional[PolarsDataEngine] = None,
                 max_memory_gb: float = 2.0):
        """
        初始化Polars流式数据处理器
        
        Args:
            stream_processor: 流式处理器实例
            polars_engine: Polars引擎实例
            max_memory_gb: 最大内存使用限制（GB）
        """
        self.stream_processor = stream_processor or StreamDataProcessor(
            chunk_size=10000,
            max_memory_mb=int(max_memory_gb * 1000)
        )
        self.polars_engine = polars_engine or PolarsDataEngine(max_memory_gb=max_memory_gb)
        self.memory_manager = MemoryManager(max_memory_gb=max_memory_gb)
        self.performance_monitor = PerformanceMonitor()
        
        # 处理配置
        self.config = {
            "max_memory_gb": max_memory_gb,
            "default_chunk_size": 10000,
            "encoding_detection_sample_size": 10000,
            "max_concurrent_chunks": 3,
            "mongodb_batch_size": 1000
        }
        
        logger.info(f"PolarsStreamDataProcessor initialized with max_memory={max_memory_gb}GB")
    
    async def process_file_streaming(self,
                                   file_path: Union[str, Path],
                                   file_type: str = "auto",
                                   encoding: Optional[str] = None,
                                   separator: Optional[str] = None,
                                   sheet_name: Optional[Union[str, int]] = None,
                                   has_header: bool = True,
                                   skip_rows: int = 0) -> AsyncIterator[pl.DataFrame]:
        """
        流式处理文件 - 统一接口
        
        Args:
            file_path: 文件路径
            file_type: 文件类型 ("csv", "excel", "auto")
            encoding: 文件编码
            separator: 分隔符（CSV）
            sheet_name: 工作表名称（Excel）
            has_header: 是否有标题行
            skip_rows: 跳过的行数
            
        Yields:
            pl.DataFrame: 数据块
            
        Raises:
            ProcessingError: 处理失败
        """
        try:
            file_path = Path(file_path)
            
            if not file_path.exists():
                raise ProcessingError(f"文件不存在: {file_path}")
            
            # 自动检测文件类型
            if file_type == "auto":
                file_type = self._detect_file_type(file_path)
            
            logger.info(f"Starting streaming processing of {file_path} (type: {file_type})")
            self.performance_monitor.start_monitoring()
            
            # 根据文件类型选择处理方式
            if file_type == "csv":
                async for chunk in self.stream_processor.process_csv_stream(
                    file_path=file_path,
                    encoding=encoding,
                    separator=separator,
                    has_header=has_header,
                    skip_rows=skip_rows
                ):
                    yield chunk
                    
            elif file_type == "excel":
                async for chunk in self.stream_processor.process_excel_stream(
                    file_path=file_path,
                    sheet_name=sheet_name,
                    has_header=has_header,
                    skip_rows=skip_rows
                ):
                    yield chunk
                    
            else:
                raise ProcessingError(f"不支持的文件类型: {file_type}")
            
            # 记录性能统计
            stats = self.performance_monitor.end_monitoring("file_streaming_process")
            stream_stats = self.stream_processor.get_stats()
            
            logger.info(f"File streaming completed - Performance: {stats}, Stream stats: {stream_stats}")
            
        except Exception as e:
            logger.error(f"File streaming processing failed: {str(e)}")
            raise ProcessingError(f"文件流式处理失败: {str(e)}")
    
    async def process_file_to_mongodb(self,
                                    file_path: Union[str, Path],
                                    collection_name: str,
                                    database_name: Optional[str] = None,
                                    file_type: str = "auto",
                                    encoding: Optional[str] = None,
                                    separator: Optional[str] = None,
                                    sheet_name: Optional[Union[str, int]] = None,
                                    batch_size: int = 1000,
                                    progress_callback: Optional[callable] = None) -> Dict[str, Any]:
        """
        流式处理文件并插入到MongoDB
        
        Args:
            file_path: 文件路径
            collection_name: MongoDB集合名称
            database_name: MongoDB数据库名称
            file_type: 文件类型
            encoding: 文件编码
            separator: 分隔符
            sheet_name: 工作表名称
            batch_size: 批处理大小
            progress_callback: 进度回调函数
            
        Returns:
            处理统计信息
            
        Raises:
            ProcessingError: 处理失败
        """
        try:
            file_path = Path(file_path)
            total_inserted = 0
            total_chunks = 0
            processing_errors = []
            
            logger.info(f"Starting file-to-MongoDB streaming: {file_path} -> {collection_name}")
            self.performance_monitor.start_monitoring()
            
            # 流式处理文件
            async for chunk_df in self.process_file_streaming(
                file_path=file_path,
                file_type=file_type,
                encoding=encoding,
                separator=separator,
                sheet_name=sheet_name
            ):
                total_chunks += 1
                
                try:
                    # 批量插入到MongoDB
                    insert_stats = await self.stream_processor.insert_to_mongodb_batch(
                        df_chunk=chunk_df,
                        collection_name=collection_name,
                        database_name=database_name,
                        batch_size=batch_size,
                        ordered=False
                    )
                    
                    total_inserted += insert_stats["inserted_count"]
                    
                    # 处理错误
                    if insert_stats.get("errors"):
                        processing_errors.extend(insert_stats["errors"])
                    
                    # 进度回调
                    if progress_callback:
                        progress_info = {
                            "chunks_processed": total_chunks,
                            "rows_inserted": total_inserted,
                            "current_chunk_size": len(chunk_df),
                            "memory_usage_mb": insert_stats.get("memory_usage_mb", 0)
                        }
                        
                        if asyncio.iscoroutinefunction(progress_callback):
                            await progress_callback(progress_info)
                        else:
                            progress_callback(progress_info)
                    
                    logger.info(f"Chunk {total_chunks}: inserted {insert_stats['inserted_count']}/{len(chunk_df)} records")
                    
                except Exception as chunk_error:
                    error_msg = f"Chunk {total_chunks} processing failed: {str(chunk_error)}"
                    processing_errors.append(error_msg)
                    logger.error(error_msg)
                    
                    # 继续处理下一个chunk，不中断整个流程
                    continue
            
            # 记录性能统计
            stats = self.performance_monitor.end_monitoring("file_to_mongodb_process")
            stream_stats = self.stream_processor.get_stats()
            
            result = {
                "total_inserted": total_inserted,
                "total_chunks": total_chunks,
                "processing_stats": stats,
                "stream_stats": stream_stats,
                "errors": processing_errors,
                "success_rate": total_inserted / stream_stats["total_rows_processed"] if stream_stats["total_rows_processed"] > 0 else 0
            }
            
            logger.info(f"File-to-MongoDB streaming completed: {total_inserted} records inserted from {total_chunks} chunks")
            
            return result
            
        except Exception as e:
            logger.error(f"File-to-MongoDB streaming failed: {str(e)}")
            raise ProcessingError(f"文件到MongoDB流式处理失败: {str(e)}")
    
    async def create_streaming_pivot(self,
                                   file_path: Union[str, Path],
                                   pivot_config: Dict[str, Any],
                                   file_type: str = "auto",
                                   encoding: Optional[str] = None) -> AsyncIterator[pl.DataFrame]:
        """
        流式创建数据透视表
        
        Args:
            file_path: 文件路径
            pivot_config: 透视表配置
            file_type: 文件类型
            encoding: 文件编码
            
        Yields:
            pl.DataFrame: 透视表数据块
            
        Raises:
            ProcessingError: 处理失败
        """
        try:
            logger.info(f"Creating streaming pivot for {file_path}")
            self.performance_monitor.start_monitoring()
            
            # 累积数据用于透视表计算
            accumulated_data = []
            total_accumulated_rows = 0
            
            # 流式读取数据
            async for chunk_df in self.process_file_streaming(
                file_path=file_path,
                file_type=file_type,
                encoding=encoding
            ):
                accumulated_data.append(chunk_df)
                total_accumulated_rows += len(chunk_df)
                
                # 当累积的数据达到处理阈值时进行处理
                if total_accumulated_rows >= self.config["default_chunk_size"] * 5:
                    # 合并累积的数据
                    combined_df = pl.concat(accumulated_data)
                    
                    # 创建透视表
                    pivot_result = self._create_chunk_pivot(combined_df, pivot_config)
                    
                    # 清空累积数据
                    accumulated_data = []
                    total_accumulated_rows = 0
                    
                    # 如果透视表结果不为空，则yield
                    if not pivot_result.is_empty():
                        yield pivot_result
            
            # 处理剩余的数据
            if accumulated_data:
                combined_df = pl.concat(accumulated_data)
                pivot_result = self._create_chunk_pivot(combined_df, pivot_config)
                
                if not pivot_result.is_empty():
                    yield pivot_result
            
            # 记录性能统计
            stats = self.performance_monitor.end_monitoring("streaming_pivot_creation")
            logger.info(f"Streaming pivot creation completed - Performance: {stats}")
            
        except Exception as e:
            logger.error(f"Streaming pivot creation failed: {str(e)}")
            raise ProcessingError(f"流式透视表创建失败: {str(e)}")
    
    def _create_chunk_pivot(self, df: pl.DataFrame, pivot_config: Dict[str, Any]) -> pl.DataFrame:
        """
        为数据块创建透视表
        
        Args:
            df: 数据块
            pivot_config: 透视表配置
            
        Returns:
            pl.DataFrame: 透视表结果
        """
        try:
            rows = pivot_config.get("rows", [])
            columns = pivot_config.get("columns", [])
            values = pivot_config.get("values", [])
            aggregation = pivot_config.get("aggregation", "count")
            
            # 如果没有指定行、列或值字段，返回基础统计
            if not rows and not columns:
                # 基础统计
                if values:
                    agg_expr = []
                    for value_col in values:
                        if value_col in df.columns:
                            agg_func = self._get_aggregation_function(aggregation)
                            agg_expr.append(agg_func(value_col).alias(f"{value_col}_{aggregation}"))
                    
                    if agg_expr:
                        return df.select(agg_expr)
                
                # 简单的行数统计
                return df.select(pl.count().alias("count"))
            
            # 构建聚合表达式
            agg_expr = []
            if values:
                for value_col in values:
                    if value_col in df.columns:
                        agg_func = self._get_aggregation_function(aggregation)
                        agg_expr.append(agg_func(value_col).alias(f"{value_col}_{aggregation}"))
            else:
                agg_expr.append(pl.count().alias("count"))
            
            # 执行分组和聚合
            group_cols = rows + columns
            group_cols = [col for col in group_cols if col in df.columns]
            
            if group_cols:
                return df.group_by(group_cols).agg(agg_expr)
            else:
                # 如果没有有效的分组列，返回基础聚合
                return df.select(agg_expr)
                
        except Exception as e:
            logger.error(f"Chunk pivot creation failed: {str(e)}")
            # 返回空的DataFrame而不是抛出异常，以保持流式处理的连续性
            return pl.DataFrame()
    
    def _get_aggregation_function(self, aggregation: str):
        """获取聚合函数"""
        agg_map = {
            "count": pl.count,
            "sum": pl.sum,
            "mean": pl.mean,
            "avg": pl.mean,
            "min": pl.min,
            "max": pl.max,
            "std": pl.std,
            "var": pl.var
        }
        return agg_map.get(aggregation, pl.count)
    
    def _detect_file_type(self, file_path: Path) -> str:
        """
        检测文件类型
        
        Args:
            file_path: 文件路径
            
        Returns:
            文件类型字符串
        """
        ext = file_path.suffix.lower()
        
        if ext in ['.csv', '.tsv', '.txt']:
            return "csv"
        elif ext in ['.xlsx', '.xls']:
            return "excel"
        else:
            # 尝试根据文件内容检测
            try:
                with open(file_path, 'rb') as f:
                    header = f.read(8)
                
                # Excel文件魔数
                if header.startswith(b'\xd0\xcf\x11\xe0') or header.startswith(b'PK\x03\x04'):
                    return "excel"
                
                # 默认返回CSV
                return "csv"
                
            except Exception:
                return "csv"
    
    def get_performance_stats(self) -> Dict[str, Any]:
        """获取性能统计信息"""
        polars_stats = self.polars_engine.get_performance_stats()
        stream_stats = self.stream_processor.get_stats()
        
        return {
            "polars_engine": polars_stats,
            "stream_processor": stream_stats,
            "config": self.config
        }
    
    async def cleanup(self):
        """清理资源"""
        try:
            await self.stream_processor.cleanup_temp_files()
            self.polars_engine.clear_cache()
            logger.info("PolarsStreamDataProcessor cleanup completed")
        except Exception as e:
            logger.error(f"Cleanup failed: {str(e)}")


class StreamingFileManager:
    """流式文件管理器 - 管理大文件的上传和处理"""
    
    def __init__(self, temp_dir: Optional[str] = None, max_file_size_gb: float = 5.0):
        """
        初始化流式文件管理器
        
        Args:
            temp_dir: 临时目录路径
            max_file_size_gb: 最大文件大小限制（GB）
        """
        self.temp_dir = Path(temp_dir or tempfile.gettempdir()) / "streaming_files"
        self.temp_dir.mkdir(exist_ok=True)
        self.max_file_size_bytes = max_file_size_gb * 1024 * 1024 * 1024
        
        # 活动文件处理会话
        self.active_sessions: Dict[str, Dict[str, Any]] = {}
        
        logger.info(f"StreamingFileManager initialized with temp_dir={self.temp_dir}, max_size={max_file_size_gb}GB")
    
    def create_upload_session(self, session_id: str, filename: str, total_size: int) -> Dict[str, Any]:
        """
        创建文件上传会话
        
        Args:
            session_id: 会话ID
            filename: 文件名
            total_size: 文件总大小
            
        Returns:
            会话信息
        """
        if total_size > self.max_file_size_bytes:
            raise ValueError(f"文件大小超过限制: {total_size} > {self.max_file_size_bytes}")
        
        session_dir = self.temp_dir / session_id
        session_dir.mkdir(exist_ok=True)
        
        session_info = {
            "session_id": session_id,
            "filename": filename,
            "total_size": total_size,
            "session_dir": session_dir,
            "uploaded_chunks": set(),
            "created_at": datetime.now(),
            "status": "uploading"
        }
        
        self.active_sessions[session_id] = session_info
        logger.info(f"Created upload session: {session_id} for {filename}")
        
        return session_info
    
    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        """获取上传会话信息"""
        return self.active_sessions.get(session_id)
    
    def update_session_status(self, session_id: str, status: str):
        """更新会话状态"""
        if session_id in self.active_sessions:
            self.active_sessions[session_id]["status"] = status
            logger.info(f"Updated session {session_id} status to: {status}")
    
    def cleanup_session(self, session_id: str):
        """清理上传会话"""
        try:
            if session_id in self.active_sessions:
                session_info = self.active_sessions[session_id]
                session_dir = session_info["session_dir"]
                
                # 删除会话目录
                import shutil
                if session_dir.exists():
                    shutil.rmtree(session_dir)
                
                # 移除会话记录
                del self.active_sessions[session_id]
                
                logger.info(f"Cleaned up session: {session_id}")
                
        except Exception as e:
            logger.error(f"Failed to cleanup session {session_id}: {str(e)}")
    
    async def cleanup_all_sessions(self):
        """清理所有会话"""
        try:
            session_ids = list(self.active_sessions.keys())
            for session_id in session_ids:
                self.cleanup_session(session_id)
            
            logger.info(f"Cleaned up all sessions: {len(session_ids)}")
            
        except Exception as e:
            logger.error(f"Failed to cleanup all sessions: {str(e)}")


# 全局实例
polars_stream_processor = PolarsStreamDataProcessor()
streaming_file_manager = StreamingFileManager()