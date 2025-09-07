"""
缓存预热和失效机制
实现MongoDB Change Streams监控和智能缓存失效
"""
import asyncio
import logging
from typing import Dict, List, Optional, Any, Callable
from datetime import datetime, timedelta
from pymongo import MongoClient
from pymongo.collection import Collection
from .manager import CacheManager
from .query_cache import QueryResultCache

logger = logging.getLogger(__name__)

class CacheWarmupAndInvalidation:
    """缓存预热和失效管理器"""
    
    def __init__(self, cache_manager: CacheManager, db_client: MongoClient, db_name: str):
        """
        初始化缓存预热和失效管理器
        
        Args:
            cache_manager: 缓存管理器实例
            db_client: MongoDB客户端
            db_name: 数据库名称
        """
        self.cache = cache_manager
        self.db_client = db_client
        self.db_name = db_name
        self.db = db_client[db_name]
        self.query_cache = QueryResultCache(cache_manager)
        
        # 监控配置
        self.monitored_collections = set()
        self.change_streams = {}
        self.warmup_queries = []
        
        # 预热配置
        self.warmup_enabled = True
        self.warmup_interval = 3600  # 1小时
        self.max_warmup_queries = 50  # 最大预热查询数
        
        logger.info("缓存预热和失效管理器已初始化")
    
    async def warmup_frequent_queries(self, query_logs: Optional[List[Dict[str, Any]]] = None):
        """
        预热频繁查询
        
        Args:
            query_logs: 查询日志数据，如果为None则从预设模式预热
        """
        if not self.warmup_enabled:
            logger.info("缓存预热已禁用")
            return
        
        try:
            logger.info("开始缓存预热...")
            
            if query_logs:
                # 从查询日志分析频繁查询
                frequent_patterns = await self._analyze_query_patterns(query_logs)
            else:
                # 使用预设的预热查询
                frequent_patterns = await self._get_preset_warmup_queries()
            
            warmup_count = 0
            for pattern in frequent_patterns:
                try:
                    # 检查是否已存在缓存
                    signature = self.query_cache.generate_query_signature(pattern)
                    if self.cache.exists("query_result", signature):
                        logger.debug(f"查询已存在缓存，跳过预热: {signature[:32]}...")
                        continue
                    
                    # 执行查询并缓存结果
                    result = await self._execute_query(pattern)
                    if result and self._should_cache_warmup_result(pattern, result):
                        success = self.query_cache.set_query_result(
                            signature,
                            result,
                            ttl=3600  # 预热缓存使用较长TTL
                        )
                        if success:
                            warmup_count += 1
                            logger.info(f"预热查询成功: {signature[:32]}...")
                    
                    # 限制预热数量
                    if warmup_count >= self.max_warmup_queries:
                        break
                        
                except Exception as e:
                    logger.error(f"预热查询失败: {e}")
                    continue
            
            logger.info(f"缓存预热完成，共预热 {warmup_count} 个查询")
            
        except Exception as e:
            logger.error(f"缓存预热过程出错: {e}")
    
    async def _analyze_query_patterns(self, query_logs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        分析查询模式
        
        Args:
            query_logs: 查询日志
            
        Returns:
            频繁查询模式列表
        """
        # 统计查询频率
        query_frequency = {}
        for log in query_logs:
            query_signature = log.get("query_signature")
            if query_signature:
                query_frequency[query_signature] = query_frequency.get(query_signature, 0) + 1
        
        # 按频率排序，取前N个
        sorted_queries = sorted(query_frequency.items(), key=lambda x: x[1], reverse=True)
        
        # 转换为查询模式
        frequent_patterns = []
        for signature, frequency in sorted_queries[:20]:  # 取前20个
            try:
                # 尝试解析查询签名
                pattern = json.loads(signature)
                pattern["frequency"] = frequency
                frequent_patterns.append(pattern)
            except:
                continue
        
        return frequent_patterns
    
    async def _get_preset_warmup_queries(self) -> List[Dict[str, Any]]:
        """
        获取预设的预热查询
        
        Returns:
            预设查询列表
        """
        # 基础预热查询
        preset_queries = [
            {
                "collections": ["users"],
                "row_fields": ["department"],
                "column_fields": ["status"],
                "value_fields": ["_id"],
                "aggregation_functions": {"_id": "count"},
                "frequency": 10
            },
            {
                "collections": ["orders"],
                "row_fields": ["status"],
                "column_fields": ["payment_method"],
                "value_fields": ["total_amount"],
                "aggregation_functions": {"total_amount": "sum"},
                "frequency": 8
            },
            {
                "collections": ["products"],
                "row_fields": ["category"],
                "column_fields": ["brand"],
                "value_fields": ["price"],
                "aggregation_functions": {"price": "avg"},
                "frequency": 6
            }
        ]
        
        # 尝试获取实际集合名称并调整预热查询
        try:
            collections = self.db.list_collection_names()
            
            # 根据实际集合调整预热查询
            adjusted_queries = []
            for query in preset_queries:
                collection = query["collections"][0]
                if collection in collections:
                    adjusted_queries.append(query)
            
            return adjusted_queries if adjusted_queries else preset_queries
            
        except Exception as e:
            logger.warning(f"获取数据库集合失败，使用默认预热查询: {e}")
            return preset_queries
    
    async def _execute_query(self, query_pattern: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """
        执行查询
        
        Args:
            query_pattern: 查询模式
            
        Returns:
            查询结果
        """
        try:
            # 这里应该调用实际的查询服务
            # 目前返回模拟数据
            collection_name = query_pattern["collections"][0]
            collection = self.db[collection_name]
            
            # 简单的聚合查询
            pipeline = []
            
            # 添加分组
            group_fields = {}
            if query_pattern.get("row_fields"):
                for field in query_pattern["row_fields"]:
                    group_fields[field] = f"${field}"
            if query_pattern.get("column_fields"):
                for field in query_pattern["column_fields"]:
                    group_fields[field] = f"${field}"
            
            if group_fields:
                group_stage = {
                    "_id": group_fields,
                    "count": {"$sum": 1}
                }
                
                # 添加聚合函数
                for field, func in query_pattern.get("aggregation_functions", {}).items():
                    if func == "sum":
                        group_stage[field] = {"$sum": f"${field}"}
                    elif func == "avg":
                        group_stage[field] = {"$avg": f"${field}"}
                    elif func == "min":
                        group_stage[field] = {"$min": f"${field}"}
                    elif func == "max":
                        group_stage[field] = {"$max": f"${field}"}
                
                pipeline.append({"$group": group_stage})
            
            # 执行查询
            cursor = collection.aggregate(pipeline)
            data = list(cursor)
            
            return {
                "data": data,
                "count": len(data),
                "query_time": 0.5,  # 模拟查询时间
                "timestamp": datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"执行预热查询失败: {e}")
            return None
    
    def _should_cache_warmup_result(self, query_pattern: Dict[str, Any], result: Dict[str, Any]) -> bool:
        """
        判断是否应该缓存预热结果
        
        Args:
            query_pattern: 查询模式
            result: 查询结果
            
        Returns:
            是否应该缓存
        """
        # 结果数据量适中
        data_size = len(result.get("data", []))
        if data_size < 5 or data_size > 1000:
            return False
        
        # 查询时间合理
        if result.get("query_time", 0) > 10:  # 超过10秒的查询不预热
            return False
        
        return True
    
    def setup_invalidation_triggers(self, collections: Optional[List[str]] = None):
        """
        设置缓存失效触发器
        
        Args:
            collections: 要监控的集合列表，如果为None则使用默认列表
        """
        if collections is None:
            collections = ["users", "products", "orders", "customers", "categories"]
        
        logger.info(f"设置缓存失效触发器，监控集合: {collections}")
        
        for collection_name in collections:
            if collection_name in self.monitored_collections:
                continue  # 已监控
            
            try:
                self._setup_collection_monitor(collection_name)
                self.monitored_collections.add(collection_name)
                logger.info(f"已设置集合 '{collection_name}' 的监控")
            except Exception as e:
                logger.error(f"设置集合 '{collection_name}' 监控失败: {e}")
    
    def _setup_collection_monitor(self, collection_name: str):
        """
        设置单个集合的变化监控
        
        Args:
            collection_name: 集合名称
        """
        try:
            collection = self.db[collection_name]
            
            # 创建change stream
            change_stream = collection.watch([
                {
                    "$match": {
                        "operationType": {"$in": ["insert", "update", "replace", "delete"]}
                    }
                }
            ])
            
            # 启动异步监控任务
            asyncio.create_task(
                self._process_collection_changes(collection_name, change_stream)
            )
            
            self.change_streams[collection_name] = change_stream
            
        except Exception as e:
            logger.error(f"设置集合 '{collection_name}' 监控失败: {e}")
            raise
    
    async def _process_collection_changes(self, collection_name: str, change_stream):
        """
        处理集合变化事件
        
        Args:
            collection_name: 集合名称
            change_stream: Change Stream游标
        """
        logger.info(f"开始监控集合 '{collection_name}' 的变化")
        
        try:
            async for change in change_stream:
                try:
                    operation_type = change.get("operationType", "unknown")
                    document_key = change.get("documentKey", {})
                    
                    logger.info(f"检测到集合 '{collection_name}' 变化: {operation_type}")
                    
                    # 失效涉及该集合的所有查询缓存
                    invalidated_count = self.query_cache.invalidate_collection_queries(collection_name)
                    
                    logger.info(f"集合 '{collection_name}' 变化处理完成，失效缓存: {invalidated_count} 个")
                    
                    # 可选：记录变化事件用于分析
                    self._record_change_event(collection_name, change)
                    
                except Exception as e:
                    logger.error(f"处理集合 '{collection_name}' 变化事件失败: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"集合 '{collection_name}' 监控任务出错: {e}")
        finally:
            logger.info(f"集合 '{collection_name}' 监控任务结束")
    
    def _record_change_event(self, collection_name: str, change: Dict[str, Any]):
        """
        记录变化事件
        
        Args:
            collection_name: 集合名称
            change: 变化事件
        """
        # 这里可以实现事件记录逻辑
        # 例如写入日志文件或发送到监控系统
        pass
    
    def invalidate_by_pattern(self, pattern: str) -> int:
        """
        按模式失效缓存
        
        Args:
            pattern: 匹配模式
            
        Returns:
            失效的缓存数量
        """
        return self.cache.invalidate_pattern(pattern)
    
    def invalidate_all(self) -> int:
        """
        失效所有查询缓存
        
        Returns:
            失效的缓存数量
        """
        return self.query_cache.invalidate_all_queries()
    
    def stop_monitoring(self):
        """
        停止监控
        """
        logger.info("停止缓存失效监控...")
        
        # 关闭所有change streams
        for collection_name, change_stream in self.change_streams.items():
            try:
                change_stream.close()
                logger.info(f"已关闭集合 '{collection_name}' 的监控")
            except Exception as e:
                logger.error(f"关闭集合 '{collection_name}' 监控失败: {e}")
        
        self.change_streams.clear()
        self.monitored_collections.clear()
        logger.info("缓存失效监控已停止")
    
    def get_monitoring_status(self) -> Dict[str, Any]:
        """
        获取监控状态
        
        Returns:
            监控状态信息
        """
        return {
            "monitored_collections": list(self.monitored_collections),
            "active_monitors": len(self.change_streams),
            "warmup_enabled": self.warmup_enabled,
            "warmup_interval": self.warmup_interval,
            "max_warmup_queries": self.max_warmup_queries
        }