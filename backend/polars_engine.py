import polars as pl
from typing import List, Dict, Any, Optional, Iterator, Union
from models import PivotRequest, JoinConfig, JoinType, JoinStrategy
from db import get_collection
import time
import psutil
import os


class MemoryManager:
    """内存管理器，用于处理大数据集的分块处理"""
    
    def __init__(self, max_memory_gb: float = 4.0):
        self.max_memory = max_memory_gb * 1024 * 1024 * 1024
        self.chunk_size = 10000
        
    def get_memory_usage(self) -> float:
        """获取当前内存使用量（字节）"""
        process = psutil.Process(os.getpid())
        return process.memory_info().rss
    
    def calculate_chunk_size(self, estimated_row_size: int = 1000) -> int:
        """根据可用内存计算合适的块大小"""
        available_memory = self.max_memory - self.get_memory_usage()
        if available_memory < 0:
            return self.chunk_size
        
        # 预留20%的安全边际
        safe_memory = available_memory * 0.8
        calculated_chunk_size = int(safe_memory / estimated_row_size)
        
        # 限制在合理范围内
        return max(1000, min(calculated_chunk_size, 100000))
    
    def chunk_processing(self, 
                        df: pl.LazyFrame, 
                        chunk_size: Optional[int] = None) -> Iterator[pl.DataFrame]:
        """分块处理大数据集"""
        if chunk_size is None:
            chunk_size = self.calculate_chunk_size()
        
        # 收集数据（注意：对于非常大的数据集，可能需要流式处理）
        # 这里使用LazyFrame的流式执行
        for chunk in df.collect(streaming=True).iter_chunks(chunk_size):
            yield chunk


class PerformanceMonitor:
    """性能监控器，用于跟踪处理时间和内存使用"""
    
    def __init__(self):
        self.start_time = None
        self.start_memory = None
        self.stats = {}
    
    def start_monitoring(self):
        """开始性能监控"""
        self.start_time = time.time()
        self.start_memory = psutil.Process(os.getpid()).memory_info().rss
    
    def end_monitoring(self, operation: str) -> Dict[str, Any]:
        """结束性能监控并返回统计信息"""
        if self.start_time is None:
            return {}
        
        end_time = time.time()
        end_memory = psutil.Process(os.getpid()).memory_info().rss
        
        self.stats[operation] = {
            "duration_seconds": end_time - self.start_time,
            "memory_peak_mb": (end_memory - self.start_memory) / (1024 * 1024),
            "memory_start_mb": self.start_memory / (1024 * 1024),
            "memory_end_mb": end_memory / (1024 * 1024)
        }
        
        return self.stats[operation]


class PolarsDataEngine:
    """Polars数据处理引擎"""
    
    def __init__(self, max_memory_gb: float = 4.0):
        self.lazy_frames: Dict[str, pl.LazyFrame] = {}
        self.memory_manager = MemoryManager(max_memory_gb)
        self.performance_monitor = PerformanceMonitor()
    
    def load_from_mongodb(self, collection: str, query: Dict, 
                         projection: Optional[Dict] = None,
                         limit: Optional[int] = None) -> pl.LazyFrame:
        """从MongoDB加载数据到Polars LazyFrame"""
        self.performance_monitor.start_monitoring()
        
        try:
            coll = get_collection(collection)
            
            # 构建查询
            cursor = coll.find(query, projection)
            if limit:
                cursor = cursor.limit(limit)
            
            # 获取数据文档
            docs = list(cursor)
            
            if not docs:
                # 返回空的LazyFrame
                return pl.LazyFrame()
            
            # 展平文档结构
            flattened_docs = []
            for doc in docs:
                flattened_doc = self._flatten_mongo_doc(doc)
                flattened_docs.append(flattened_doc)
            
            # 转换为Polars DataFrame，然后转换为LazyFrame
            df = pl.DataFrame(flattened_docs)
            lazy_frame = df.lazy()
            
            # 存储引用
            self.lazy_frames[collection] = lazy_frame
            
            # 记录性能统计
            stats = self.performance_monitor.end_monitoring("mongodb_load")
            
            return lazy_frame
            
        except Exception as e:
            raise Exception(f"从MongoDB加载数据失败: {str(e)}")
    
    def _flatten_mongo_doc(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        """展平MongoDB文档，处理嵌套结构"""
        flattened = {}
        
        def _flatten_recursive(obj: Any, prefix: str = ""):
            if isinstance(obj, dict):
                for key, value in obj.items():
                    new_key = f"{prefix}{key}" if not prefix else f"{prefix}.{key}"
                    if key == "_id":
                        flattened[new_key] = str(value) if value is not None else None
                    else:
                        _flatten_recursive(value, new_key)
            elif isinstance(obj, (list, tuple)):
                # 对于列表，转换为字符串表示
                if obj:
                    flattened[prefix] = ", ".join(map(str, obj))
                else:
                    flattened[prefix] = None
            else:
                # 基本类型直接存储
                flattened[prefix] = obj
        
        _flatten_recursive(doc)
        return flattened
    
    def perform_join(self, 
                    left_df: pl.LazyFrame,
                    right_df: pl.LazyFrame,
                    join_config: JoinConfig) -> pl.LazyFrame:
        """执行高性能表连接操作"""
        self.performance_monitor.start_monitoring()
        
        try:
            # 根据配置选择JOIN策略
            if join_config.strategy == JoinStrategy.AUTO:
                strategy = self._select_optimal_join_strategy(left_df, right_df)
            else:
                strategy = join_config.strategy
            
            # 执行JOIN操作
            if strategy == JoinStrategy.HASH:
                result = self._hash_join(left_df, right_df, join_config)
            elif strategy == JoinStrategy.SORT_MERGE:
                result = self._sort_merge_join(left_df, right_df, join_config)
            elif strategy == JoinStrategy.NESTED_LOOP:
                result = self._nested_loop_join(left_df, right_df, join_config)
            else:
                # 默认使用hash join
                result = self._hash_join(left_df, right_df, join_config)
            
            # 记录性能统计
            stats = self.performance_monitor.end_monitoring("join_operation")
            
            return result
            
        except Exception as e:
            raise Exception(f"JOIN操作失败: {str(e)}")
    
    def _select_optimal_join_strategy(self, left_df: pl.LazyFrame, 
                                     right_df: pl.LazyFrame) -> JoinStrategy:
        """根据数据特征选择最优的JOIN策略"""
        # 获取数据规模信息
        left_count = left_df.select(pl.count()).collect().item()
        right_count = right_df.select(pl.count()).collect().item()
        
        # 简单启发式规则
        if left_count < 1000 or right_count < 1000:
            # 小数据集使用嵌套循环
            return JoinStrategy.NESTED_LOOP
        elif left_count > 100000 or right_count > 100000:
            # 大数据集使用哈希连接
            return JoinStrategy.HASH
        else:
            # 中等数据集使用排序合并
            return JoinStrategy.SORT_MERGE
    
    def _hash_join(self, left_df: pl.LazyFrame, right_df: pl.LazyFrame, 
                   join_config: JoinConfig) -> pl.LazyFrame:
        """哈希连接实现"""
        return left_df.join(
            right_df,
            left_on=join_config.left_key,
            right_on=join_config.right_key,
            how=join_config.join_type.value,
            suffix="_right"
        )
    
    def _sort_merge_join(self, left_df: pl.LazyFrame, right_df: pl.LazyFrame, 
                        join_config: JoinConfig) -> pl.LazyFrame:
        """排序合并连接实现"""
        # 预先排序两个数据集
        left_sorted = left_df.sort(join_config.left_key)
        right_sorted = right_df.sort(join_config.right_key)
        
        return left_sorted.join(
            right_sorted,
            left_on=join_config.left_key,
            right_on=join_config.right_key,
            how=join_config.join_type.value,
            suffix="_right"
        )
    
    def _nested_loop_join(self, left_df: pl.LazyFrame, right_df: pl.LazyFrame, 
                         join_config: JoinConfig) -> pl.LazyFrame:
        """嵌套循环连接实现（适用于小数据集）"""
        # 对于小数据集，直接收集后处理
        left_data = left_df.collect()
        right_data = right_df.collect()
        
        # 使用Polars的join，它会自动选择合适的方法
        return left_data.join(
            right_data,
            left_on=join_config.left_key,
            right_on=join_config.right_key,
            how=join_config.join_type.value,
            suffix="_right"
        ).lazy()
    
    def create_pivot_table(self,
                          df: pl.LazyFrame,
                          pivot_request: PivotRequest) -> pl.DataFrame:
        """创建数据透视表"""
        self.performance_monitor.start_monitoring()
        
        try:
            # 准备聚合函数
            agg_func = self._get_aggregation_function(pivot_request.aggregation)
            
            # 如果没有指定行、列或值字段，返回基础统计
            if not pivot_request.rows and not pivot_request.columns:
                result = self._create_basic_stats(df, pivot_request)
            elif pivot_request.rows and pivot_request.columns:
                # 完整的透视表
                result = self._create_full_pivot(df, pivot_request, agg_func)
            elif pivot_request.rows:
                # 只有行分组
                result = self._create_row_pivot(df, pivot_request, agg_func)
            elif pivot_request.columns:
                # 只有列分组
                result = self._create_column_pivot(df, pivot_request, agg_func)
            else:
                result = df.collect()
            
            # 记录性能统计
            stats = self.performance_monitor.end_monitoring("pivot_creation")
            
            return result
            
        except Exception as e:
            raise Exception(f"创建透视表失败: {str(e)}")
    
    def _get_aggregation_function(self, aggregation: str):
        """获取聚合函数"""
        agg_map = {
            "count": pl.count,
            "sum": pl.sum,
            "mean": pl.mean,
            "min": pl.min,
            "max": pl.max,
            "std": pl.std
        }
        return agg_map.get(aggregation, pl.count)
    
    def _create_basic_stats(self, df: pl.LazyFrame, pivot_request: PivotRequest) -> pl.DataFrame:
        """创建基础统计信息"""
        if pivot_request.values:
            # 对值字段进行统计
            agg_expr = []
            for value_col in pivot_request.values:
                agg_func = self._get_aggregation_function(pivot_request.aggregation)
                agg_expr.append(agg_func(value_col).alias(f"{value_col}_{pivot_request.aggregation}"))
            
            result = df.select(agg_expr).collect()
        else:
            # 简单的行数统计
            result = df.select(pl.count().alias("count")).collect()
        
        return result
    
    def _create_full_pivot(self, df: pl.LazyFrame, pivot_request: PivotRequest, 
                          agg_func) -> pl.DataFrame:
        """创建完整的透视表（行+列）"""
        # 构建聚合表达式
        agg_expr = []
        
        if pivot_request.values:
            for value_col in pivot_request.values:
                agg_expr.append(agg_func(value_col).alias(f"{value_col}_{pivot_request.aggregation}"))
        else:
            # 如果没有值字段，使用计数
            agg_expr.append(pl.count().alias("count"))
        
        # 执行分组和聚合
        group_cols = pivot_request.rows + pivot_request.columns
        result_df = df.group_by(group_cols).agg(agg_expr)
        
        # 收集结果
        return result_df.collect()
    
    def _create_row_pivot(self, df: pl.LazyFrame, pivot_request: PivotRequest, 
                         agg_func) -> pl.DataFrame:
        """创建行透视表"""
        # 构建聚合表达式
        agg_expr = []
        
        if pivot_request.values:
            for value_col in pivot_request.values:
                agg_expr.append(agg_func(value_col).alias(f"{value_col}_{pivot_request.aggregation}"))
        else:
            agg_expr.append(pl.count().alias("count"))
        
        # 按行分组
        result_df = df.group_by(pivot_request.rows).agg(agg_expr)
        
        return result_df.collect()
    
    def _create_column_pivot(self, df: pl.LazyFrame, pivot_request: PivotRequest, 
                            agg_func) -> pl.DataFrame:
        """创建列透视表"""
        # 类似于行透视，但按列分组
        agg_expr = []
        
        if pivot_request.values:
            for value_col in pivot_request.values:
                agg_expr.append(agg_func(value_col).alias(f"{value_col}_{pivot_request.aggregation}"))
        else:
            agg_expr.append(pl.count().alias("count"))
        
        # 按列分组
        result_df = df.group_by(pivot_request.columns).agg(agg_expr)
        
        return result_df.collect()
    
    def optimize_query_plan(self, lazy_frame: pl.LazyFrame, 
                          required_columns: Optional[List[str]] = None) -> pl.LazyFrame:
        """查询计划优化"""
        optimized = lazy_frame
        
        # 添加通用优化：过滤已删除的记录
        if "deleted_at" in lazy_frame.columns:
            optimized = optimized.filter(pl.col("deleted_at").is_null())
        
        # 如果只选择必要的列
        if required_columns:
            available_cols = [col for col in required_columns if col in lazy_frame.columns]
            if available_cols:
                optimized = optimized.select(available_cols)
        
        return optimized
    
    def get_performance_stats(self) -> Dict[str, Any]:
        """获取性能统计信息"""
        return self.performance_monitor.stats
    
    def clear_cache(self):
        """清理缓存的LazyFrame"""
        self.lazy_frames.clear()