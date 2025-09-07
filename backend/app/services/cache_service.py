"""
缓存服务集成模块
提供统一的缓存服务接口，整合所有缓存组件
"""
import os
import time
import json
import logging
from typing import Dict, Any, Optional, List
from datetime import datetime
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

# 导入缓存模块（使用绝对导入）
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from app.cache.manager import CacheManager
from app.cache.query_cache import QueryResultCache
from app.cache.strategies import TieredCacheStrategy, AdaptiveCacheStrategy
from app.cache.warmup import CacheWarmupAndInvalidation
from app.cache.metrics import CacheMetrics, CacheAlertManager

logger = logging.getLogger(__name__)

class CacheService:
    """缓存服务主类"""
    
    def __init__(self, redis_url: str = None, db_client=None, db_name: str = None):
        """
        初始化缓存服务
        
        Args:
            redis_url: Redis连接URL
            db_client: MongoDB客户端
            db_name: 数据库名称
        """
        self.redis_url = redis_url or os.getenv("REDIS_URL", "redis://redis:6379/0")
        self.db_client = db_client
        self.db_name = db_name
        
        # 初始化缓存组件
        self._initialize_components()
        
        logger.info(f"缓存服务已初始化，Redis URL: {self.redis_url}")
    
    def _initialize_components(self):
        """初始化缓存组件"""
        try:
            # 基础缓存管理器
            self.cache_manager = CacheManager(self.redis_url)
            
            # 查询结果缓存
            self.query_cache = QueryResultCache(self.cache_manager)
            
            # 智能缓存策略
            self.tiered_strategy = TieredCacheStrategy(self.cache_manager)
            self.adaptive_strategy = AdaptiveCacheStrategy(self.cache_manager)
            
            # 性能监控
            self.metrics = CacheMetrics(self.cache_manager)
            self.alert_manager = CacheAlertManager(self.metrics)
            
            # 预热和失效管理
            if self.db_client and self.db_name:
                self.warmup_manager = CacheWarmupAndInvalidation(
                    self.cache_manager, self.db_client, self.db_name
                )
            else:
                self.warmup_manager = None
                logger.warning("未提供数据库连接，缓存预热和失效功能不可用")
            
            logger.info("所有缓存组件初始化完成")
            
        except Exception as e:
            logger.error(f"缓存组件初始化失败: {e}")
            raise
    
    def get_cached_query_result(self, request_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """
        获取缓存的查询结果
        
        Args:
            request_data: 查询请求数据
            
        Returns:
            缓存结果，如果不存在返回None
        """
        try:
            # 生成查询签名
            query_signature = self.query_cache.generate_query_signature(request_data)
            
            # 检查是否应该缓存此查询
            query_metadata = self._extract_query_metadata(request_data)
            
            # 获取缓存结果
            cached_result = self.query_cache.get_query_result(query_signature)
            
            if cached_result:
                # 记录命中统计
                self.metrics.record_cache_hit(0.01, query_metadata)  # 模拟响应时间
                logger.info(f"查询缓存命中: {query_signature[:32]}...")
                
                # 添加缓存元数据
                return {
                    **cached_result,
                    "cached": True,
                    "cache_timestamp": cached_result.get("timestamp"),
                    "cache_signature": query_signature
                }
            
            # 记录未命中统计
            self.metrics.record_cache_miss(0.01, query_metadata)
            logger.info(f"查询缓存未命中: {query_signature[:32]}...")
            
            return None
            
        except Exception as e:
            logger.error(f"获取缓存查询结果失败: {e}")
            self.metrics.record_error("get_cached_query_result", str(e))
            return None
    
    def cache_query_result(self, request_data: Dict[str, Any], result: Dict[str, Any]) -> bool:
        """
        缓存查询结果
        
        Args:
            request_data: 查询请求数据
            result: 查询结果
            
        Returns:
            是否缓存成功
        """
        try:
            # 生成查询签名
            query_signature = self.query_cache.generate_query_signature(request_data)
            
            # 提取查询元数据
            query_metadata = self._extract_query_metadata(request_data, result)
            
            # 使用智能策略决定是否缓存
            if not self.tiered_strategy.should_cache_result(query_metadata, result):
                logger.info(f"根据策略，不缓存此查询结果: {query_signature[:32]}...")
                return False
            
            # 确定缓存层级和TTL
            tier = self.tiered_strategy.get_cache_tier(query_metadata)
            base_ttl = self.tiered_strategy.get_ttl_by_tier(tier)
            
            # 使用自适应策略调整TTL
            adaptive_ttl = self.adaptive_strategy.get_adaptive_ttl(query_signature, base_ttl)
            
            # 缓存结果
            success = self.query_cache.set_query_result(query_signature, result, adaptive_ttl)
            
            if success:
                self.metrics.record_cache_set(len(json.dumps(result)))
                logger.info(f"查询结果缓存成功: {query_signature[:32]}..., TTL: {adaptive_ttl}s, Tier: {tier}")
            else:
                logger.error(f"查询结果缓存失败: {query_signature[:32]}...")
            
            return success
            
        except Exception as e:
            logger.error(f"缓存查询结果失败: {e}")
            self.metrics.record_error("cache_query_result", str(e))
            return False
    
    def invalidate_collection_cache(self, collection_name: str) -> int:
        """
        失效指定集合的缓存
        
        Args:
            collection_name: 集合名称
            
        Returns:
            失效的缓存数量
        """
        try:
            invalidated_count = self.query_cache.invalidate_collection_queries(collection_name)
            self.metrics.record_cache_delete()
            logger.info(f"集合 '{collection_name}' 缓存失效完成: {invalidated_count} 个")
            return invalidated_count
        except Exception as e:
            logger.error(f"失效集合缓存失败: {e}")
            self.metrics.record_error("invalidate_collection_cache", str(e))
            return 0
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """
        获取缓存统计信息
        
        Returns:
            缓存统计信息
        """
        try:
            return self.metrics.generate_report()
        except Exception as e:
            logger.error(f"获取缓存统计信息失败: {e}")
            return {"error": str(e)}
    
    def get_cache_health(self) -> Dict[str, Any]:
        """
        获取缓存健康状况
        
        Returns:
            缓存健康状况
        """
        try:
            stats = self.get_cache_stats()
            alerts = self.alert_manager.check_alerts()
            
            return {
                "status": "healthy" if not alerts else "needs_attention",
                "alerts": alerts,
                "performance": {
                    "hit_ratio": stats.get("overall_metrics", {}).get("cache_hit_ratio", 0),
                    "avg_response_time": stats.get("overall_metrics", {}).get("average_response_time", 0)
                },
                "redis_status": stats.get("redis_stats", {})
            }
        except Exception as e:
            logger.error(f"获取缓存健康状况失败: {e}")
            return {"status": "error", "error": str(e)}
    
    def clear_all_cache(self) -> bool:
        """
        清空所有缓存
        
        Returns:
            是否清空成功
        """
        try:
            success = self.cache_manager.flush_all()
            if success:
                logger.info("所有缓存已清空")
            else:
                logger.error("清空缓存失败")
            return success
        except Exception as e:
            logger.error(f"清空缓存失败: {e}")
            return False
    
    def warmup_cache(self, query_logs: Optional[List[Dict[str, Any]]] = None):
        """
        执行缓存预热
        
        Args:
            query_logs: 查询日志数据
        """
        if not self.warmup_manager:
            logger.warning("缓存预热管理器未初始化，无法执行预热")
            return
        
        try:
            logger.info("开始执行缓存预热...")
            asyncio.create_task(self.warmup_manager.warmup_frequent_queries(query_logs))
            logger.info("缓存预热任务已启动")
        except Exception as e:
            logger.error(f"执行缓存预热失败: {e}")
    
    def setup_cache_invalidation(self, collections: Optional[List[str]] = None):
        """
        设置缓存失效监控
        
        Args:
            collections: 要监控的集合列表
        """
        if not self.warmup_manager:
            logger.warning("缓存失效管理器未初始化，无法设置监控")
            return
        
        try:
            self.warmup_manager.setup_invalidation_triggers(collections)
            logger.info("缓存失效监控已设置")
        except Exception as e:
            logger.error(f"设置缓存失效监控失败: {e}")
    
    def _extract_query_metadata(self, request_data: Dict[str, Any], result: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        提取查询元数据
        
        Args:
            request_data: 请求数据
            result: 查询结果
            
        Returns:
            查询元数据
        """
        metadata = {
            "collections": request_data.get("collections", []),
            "row_fields": request_data.get("row_fields", []),
            "column_fields": request_data.get("column_fields", []),
            "value_fields": request_data.get("value_fields", []),
            "join_config": request_data.get("join_config"),
            "filters": request_data.get("filters"),
            "query_signature": self.query_cache.generate_query_signature(request_data)
        }
        
        # 从结果中提取信息
        if result:
            metadata["result_size"] = len(result.get("data", []))
            metadata["estimated_size"] = len(json.dumps(result))
        
        return metadata

class CacheMiddleware(BaseHTTPMiddleware):
    """缓存中间件"""
    
    def __init__(self, app, cache_service: CacheService):
        """
        初始化缓存中间件
        
        Args:
            app: FastAPI应用
            cache_service: 缓存服务
        """
        super().__init__(app)
        self.cache_service = cache_service
    
    async def dispatch(self, request: Request, call_next):
        """
        处理请求
        
        Args:
            request: 请求对象
            call_next: 下一个处理函数
            
        Returns:
            响应对象
        """
        start_time = time.time()
        
        # 只缓存特定的查询端点
        cacheable_endpoints = ["/api/query", "/api/multi-table-query"]
        
        if request.method == "POST" and request.url.path in cacheable_endpoints:
            try:
                # 读取请求体
                request_body = await request.body()
                request_data = json.loads(request_body)
                
                # 尝试从缓存获取结果
                cached_result = self.cache_service.get_cached_query_result(request_data)
                
                if cached_result:
                    # 缓存命中
                    response_time = time.time() - start_time
                    logger.info(f"缓存中间件命中: {request.url.path}, 响应时间: {response_time:.3f}s")
                    
                    return JSONResponse(content=cached_result)
                
                # 缓存未命中，继续处理
                response = await call_next(request)
                process_time = time.time() - start_time
                
                # 如果响应成功，缓存结果
                if response.status_code == 200:
                    response_body = b""
                    async for chunk in response.body_iterator:
                        response_body += chunk
                    
                    result_data = json.loads(response_body)
                    
                    # 异步缓存结果（不阻塞响应）
                    asyncio.create_task(
                        self._cache_result_async(request_data, result_data)
                    )
                    
                    # 重建响应
                    return JSONResponse(content=result_data)
                
                return response
                
            except Exception as e:
                logger.error(f"缓存中间件处理失败: {e}")
                # 出错时直接继续处理
                return await call_next(request)
        
        # 非缓存端点，直接处理
        return await call_next(request)
    
    async def _cache_result_async(self, request_data: Dict[str, Any], result: Dict[str, Any]):
        """
        异步缓存结果
        
        Args:
            request_data: 请求数据
            result: 查询结果
        """
        try:
            self.cache_service.cache_query_result(request_data, result)
        except Exception as e:
            logger.error(f"异步缓存结果失败: {e}")

# 全局缓存服务实例
cache_service: Optional[CacheService] = None

def initialize_cache_service(redis_url: str = None, db_client=None, db_name: str = None) -> CacheService:
    """
    初始化全局缓存服务
    
    Args:
        redis_url: Redis连接URL
        db_client: MongoDB客户端
        db_name: 数据库名称
        
    Returns:
        缓存服务实例
    """
    global cache_service
    
    if cache_service is None:
        cache_service = CacheService(redis_url, db_client, db_name)
        logger.info("全局缓存服务已初始化")
    
    return cache_service

def get_cache_service() -> Optional[CacheService]:
    """
    获取缓存服务实例
    
    Returns:
        缓存服务实例
    """
    return cache_service