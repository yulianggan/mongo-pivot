import polars as pl
import asyncio
import aiofiles
from pathlib import Path
from typing import AsyncIterator, Dict, Any, Optional, Union, List
import chardet
import tempfile
import logging
from datetime import datetime
import json

logger = logging.getLogger(__name__)


class ProcessingError(Exception):
    """处理错误异常类"""
    pass


class InsertionError(Exception):
    """插入错误异常类"""
    pass


class EncodingDetectionError(Exception):
    """编码检测错误异常类"""
    pass


class StreamDataProcessor:
    """流式数据处理器 - 支持大文件的流式读取和处理"""
    
    def __init__(self, chunk_size: int = 10000, max_memory_mb: int = 500):
        """
        初始化流式数据处理器
        
        Args:
            chunk_size: 每个数据块的大小（行数）
            max_memory_mb: 最大内存使用限制（MB）
        """
        self.chunk_size = chunk_size
        self.max_memory_bytes = max_memory_mb * 1024 * 1024
        self.temp_dir = Path(tempfile.gettempdir()) / "stream_processor"
        self.temp_dir.mkdir(exist_ok=True)
        
        # 统计信息
        self.stats = {
            "total_rows_processed": 0,
            "total_chunks": 0,
            "processing_start_time": None,
            "processing_end_time": None,
            "memory_peak_mb": 0
        }
        
        logger.info(f"StreamDataProcessor initialized with chunk_size={chunk_size}, max_memory={max_memory_mb}MB")
    
    async def detect_file_encoding(self, file_path: Path, sample_size: int = 10000) -> str:
        """
        检测文件编码
        
        Args:
            file_path: 文件路径
            sample_size: 采样字节数
            
        Returns:
            检测到的编码
            
        Raises:
            EncodingDetectionError: 编码检测失败
        """
        try:
            # 读取文件头部进行编码检测
            async with aiofiles.open(file_path, 'rb') as f:
                sample = await f.read(sample_size)
            
            if not sample:
                return 'utf-8'
            
            # 使用chardet检测编码
            detected = chardet.detect(sample)
            
            if detected and detected.get('confidence', 0) > 0.7:
                encoding = detected.get('encoding', 'utf-8')
                logger.info(f"Detected encoding for {file_path}: {encoding} (confidence: {detected.get('confidence')})")
                return encoding
            
            # 如果置信度低，尝试常见编码
            for encoding in ['utf-8', 'gbk', 'gb2312', 'latin-1', 'cp1252']:
                try:
                    sample.decode(encoding)
                    logger.info(f"Using encoding for {file_path}: {encoding}")
                    return encoding
                except UnicodeDecodeError:
                    continue
            
            # 默认使用utf-8
            logger.warning(f"Could not detect encoding for {file_path}, defaulting to utf-8")
            return 'utf-8'
            
        except Exception as e:
            logger.error(f"Encoding detection failed for {file_path}: {str(e)}")
            raise EncodingDetectionError(f"编码检测失败: {str(e)}")
    
    async def process_csv_stream(self, 
                                file_path: Path, 
                                encoding: Optional[str] = None,
                                separator: Optional[str] = None,
                                has_header: bool = True,
                                skip_rows: int = 0,
                                infer_schema_length: int = 1000) -> AsyncIterator[pl.DataFrame]:
        """
        流式处理CSV文件
        
        Args:
            file_path: CSV文件路径
            encoding: 文件编码（如果为None则自动检测）
            separator: 分隔符（如果为None则自动检测）
            has_header: 是否有标题行
            skip_rows: 跳过的行数
            infer_schema_length: 模式推断采样行数
            
        Yields:
            pl.DataFrame: 数据块
            
        Raises:
            ProcessingError: CSV处理失败
        """
        try:
            self.stats["processing_start_time"] = datetime.now()
            
            # 自动检测编码
            if encoding is None:
                encoding = await self.detect_file_encoding(file_path)
            
            logger.info(f"Processing CSV file: {file_path} with encoding: {encoding}")
            
            # 使用Polars的lazy scan进行流式读取
            lazy_df = pl.scan_csv(
                str(file_path),
                encoding=encoding,
                separator=separator,
                has_header=has_header,
                skip_rows=skip_rows,
                infer_schema_length=infer_schema_length,
                try_parse_dates=True,
                ignore_errors=True,  # 忽略错误行，继续处理
                truncate_ragged_lines=True  # 截断不规则行
            )
            
            # 获取总行数
            total_rows = lazy_df.select(pl.count()).collect().item()
            logger.info(f"CSV file has {total_rows} total rows")
            
            # 分批次处理
            for offset in range(0, total_rows, self.chunk_size):
                chunk_df = lazy_df.slice(offset, self.chunk_size).collect()
                
                if chunk_df.is_empty():
                    break
                
                # 更新统计信息
                self.stats["total_rows_processed"] += len(chunk_df)
                self.stats["total_chunks"] += 1
                
                # 内存使用监控
                current_memory = self._get_current_memory_usage()
                self.stats["memory_peak_mb"] = max(self.stats["memory_peak_mb"], current_memory)
                
                logger.debug(f"Processing chunk {self.stats['total_chunks']}: {len(chunk_df)} rows, memory: {current_memory:.1f}MB")
                
                yield chunk_df
                
                # 检查内存使用
                if current_memory > self.max_memory_bytes / (1024 * 1024):
                    logger.warning(f"Memory usage high: {current_memory:.1f}MB, consider reducing chunk_size")
            
            self.stats["processing_end_time"] = datetime.now()
            logger.info(f"CSV processing completed: {self.stats['total_rows_processed']} rows in {self.stats['total_chunks']} chunks")
            
        except Exception as e:
            logger.error(f"CSV streaming processing failed: {str(e)}")
            raise ProcessingError(f"CSV流式处理失败: {str(e)}")
    
    async def process_excel_stream(self, 
                                  file_path: Path,
                                  sheet_name: Optional[Union[str, int]] = None,
                                  has_header: bool = True,
                                  skip_rows: int = 0) -> AsyncIterator[pl.DataFrame]:
        """
        流式处理Excel文件
        
        Args:
            file_path: Excel文件路径
            sheet_name: 工作表名称或索引（None表示第一个工作表）
            has_header: 是否有标题行
            skip_rows: 跳过的行数
            
        Yields:
            pl.DataFrame: 数据块
            
        Raises:
            ProcessingError: Excel处理失败
        """
        try:
            self.stats["processing_start_time"] = datetime.now()
            
            logger.info(f"Processing Excel file: {file_path}, sheet: {sheet_name}")
            
            # 对于Excel文件，由于Polars的流式支持有限，我们先读取整个文件
            # 然后进行内存中的分块处理
            df = pl.read_excel(
                str(file_path),
                sheet_name=sheet_name,
                has_header=has_header,
                skip_rows=skip_rows,
                try_parse_dates=True
            )
            
            total_rows = len(df)
            logger.info(f"Excel file has {total_rows} total rows")
            
            # 分批次处理
            for offset in range(0, total_rows, self.chunk_size):
                chunk_df = df.slice(offset, self.chunk_size)
                
                if chunk_df.is_empty():
                    break
                
                # 更新统计信息
                self.stats["total_rows_processed"] += len(chunk_df)
                self.stats["total_chunks"] += 1
                
                # 内存使用监控
                current_memory = self._get_current_memory_usage()
                self.stats["memory_peak_mb"] = max(self.stats["memory_peak_mb"], current_memory)
                
                logger.debug(f"Processing chunk {self.stats['total_chunks']}: {len(chunk_df)} rows, memory: {current_memory:.1f}MB")
                
                yield chunk_df
                
                # 检查内存使用
                if current_memory > self.max_memory_bytes / (1024 * 1024):
                    logger.warning(f"Memory usage high: {current_memory:.1f}MB, consider reducing chunk_size")
            
            self.stats["processing_end_time"] = datetime.now()
            logger.info(f"Excel processing completed: {self.stats['total_rows_processed']} rows in {self.stats['total_chunks']} chunks")
            
        except Exception as e:
            logger.error(f"Excel streaming processing failed: {str(e)}")
            raise ProcessingError(f"Excel流式处理失败: {str(e)}")
    
    async def insert_to_mongodb_batch(self, 
                                    df_chunk: pl.DataFrame, 
                                    collection_name: str,
                                    database_name: Optional[str] = None,
                                    batch_size: int = 1000,
                                    ordered: bool = False,
                                    batch_callback: Optional[callable] = None) -> Dict[str, Any]:
        """
        批量插入数据到MongoDB
        
        Args:
            df_chunk: 数据块
            collection_name: 集合名称
            database_name: 数据库名称（可选）
            batch_size: 批处理大小
            ordered: 是否按顺序插入
            batch_callback: 批次回调函数
            
        Returns:
            插入统计信息
            
        Raises:
            InsertionError: 插入失败
        """
        try:
            # 延迟导入避免循环依赖
            from db import get_collection
            
            collection = get_collection(collection_name, database_name)
            
            # 转换为字典列表
            records = df_chunk.to_dicts()
            
            if not records:
                return {
                    "inserted_count": 0,
                    "batch_size": 0,
                    "memory_usage_mb": 0,
                    "errors": []
                }
            
            total_inserted = 0
            errors = []
            
            # 分批插入
            for i in range(0, len(records), batch_size):
                batch = records[i:i + batch_size]
                
                try:
                    # 批量插入
                    result = collection.insert_many(batch, ordered=ordered)
                    total_inserted += len(result.inserted_ids)
                    
                    # 批次回调
                    if batch_callback:
                        batch_stats = {
                            "batch_index": i // batch_size,
                            "batch_size": len(batch),
                            "inserted_count": len(result.inserted_ids),
                            "memory_usage_mb": df_chunk.estimated_size("mb") * len(batch) / len(records)
                        }
                        if asyncio.iscoroutinefunction(batch_callback):
                            await batch_callback(batch_stats)
                        else:
                            batch_callback(batch_stats)
                    
                    logger.debug(f"Batch {i // batch_size}: inserted {len(result.inserted_ids)} records")
                    
                except Exception as batch_error:
                    error_msg = f"Batch {i // batch_size} failed: {str(batch_error)}"
                    errors.append(error_msg)
                    logger.error(error_msg)
                    
                    # 如果是顺序插入，停止后续批次
                    if ordered:
                        break
            
            stats = {
                "inserted_count": total_inserted,
                "batch_size": batch_size,
                "total_records": len(records),
                "memory_usage_mb": df_chunk.estimated_size("mb"),
                "errors": errors,
                "success_rate": total_inserted / len(records) if records else 0
            }
            
            logger.info(f"MongoDB batch insertion completed: {total_inserted}/{len(records)} records inserted")
            return stats
            
        except Exception as e:
            logger.error(f"MongoDB batch insertion failed: {str(e)}")
            raise InsertionError(f"MongoDB批量插入失败: {str(e)}")
    
    def get_stats(self) -> Dict[str, Any]:
        """获取处理统计信息"""
        stats = self.stats.copy()
        
        # 计算处理时间
        if stats["processing_start_time"] and stats["processing_end_time"]:
            duration = stats["processing_end_time"] - stats["processing_start_time"]
            stats["processing_duration_seconds"] = duration.total_seconds()
        
        # 添加内存使用信息
        stats["current_memory_usage_mb"] = self._get_current_memory_usage()
        
        return stats
    
    def reset_stats(self):
        """重置统计信息"""
        self.stats = {
            "total_rows_processed": 0,
            "total_chunks": 0,
            "processing_start_time": None,
            "processing_end_time": None,
            "memory_peak_mb": 0
        }
    
    def _get_current_memory_usage(self) -> float:
        """获取当前内存使用量（MB）"""
        try:
            import psutil
            import os
            process = psutil.Process(os.getpid())
            return process.memory_info().rss / (1024 * 1024)
        except ImportError:
            # 如果没有psutil，返回0
            return 0.0
    
    async def cleanup_temp_files(self):
        """清理临时文件"""
        try:
            import shutil
            if self.temp_dir.exists():
                shutil.rmtree(self.temp_dir)
                self.temp_dir.mkdir(exist_ok=True)
                logger.info("Cleaned up temporary files")
        except Exception as e:
            logger.error(f"Failed to cleanup temp files: {str(e)}")
    
    def __del__(self):
        """析构函数 - 确保清理资源"""
        try:
            # 异步清理需要在事件循环中执行
            if hasattr(asyncio, 'get_event_loop'):
                loop = asyncio.get_event_loop()
                if loop.is_running():
                    loop.create_task(self.cleanup_temp_files())
        except Exception:
            # 忽略清理过程中的错误
            pass