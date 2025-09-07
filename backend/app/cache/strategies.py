"""
智能缓存策略模块
实现分层缓存、智能TTL决策和缓存优化策略
"""
import logging
from typing import Dict, Any, Optional
from datetime import datetime
from .manager import CacheManager

logger = logging.getLogger(__name__)

class TieredCacheStrategy:
    """分层缓存策略"""
    
    def __init__(self, cache_manager: CacheManager):
        """
        初始化分层缓存策略
        
        Args:
            cache_manager: 缓存管理器实例
        """
        self.cache = cache_manager
        self.tiers = {
            "hot": {"ttl": 300, "priority": 1},      # 5分钟，热数据
            "warm": {"ttl": 1800, "priority": 2},    # 30分钟，温数据
            "cold": {"ttl": 7200, "priority": 3}     # 2小时，冷数据
        }
        
        # 易变集合列表
        self.volatile_collections = ["logs", "events", "realtime_data", "tracking", "analytics"]
        
        # 重要集合列表（高优先级缓存）
        self.important_collections = ["users", "products", "orders", "customers"]
    
    def get_cache_tier(self, query_metadata: Dict[str, Any]) -> str:
        """
        根据查询特征确定缓存层级
        
        Args:
            query_metadata: 查询元数据
            
        Returns:
            缓存层级 (hot/warm/cold)
        """
        factors = {
            "data_size": query_metadata.get("estimated_size", 0),
            "complexity": query_metadata.get("join_count", 0),
            "frequency": query_metadata.get("access_frequency", 0),
            "computation_cost": query_metadata.get("processing_time", 0),
            "collections": query_metadata.get("collections", [])
        }
        
        # 基础分数计算
        score = (
            min(factors["data_size"] / 100000, 1) * 0.3 +
            min(factors["complexity"] / 5, 1) * 0.2 +
            min(factors["frequency"] / 10, 1) * 0.3 +
            min(factors["computation_cost"] / 30, 1) * 0.2
        )
        
        # 集合类型调整
        if any(col in self.important_collections for col in factors["collections"]):
            score += 0.2  # 重要集合提高优先级
        
        if any(col in self.volatile_collections for col in factors["collections"]):
            score -= 0.3  # 易变集合降低优先级
        
        # 确保分数在0-1范围内
        score = max(0, min(1, score))
        
        # 确定层级
        if score > 0.7:
            return "hot"
        elif score > 0.4:
            return "warm"
        else:
            return "cold"
    
    def get_ttl_by_tier(self, tier: str) -> int:
        """
        根据层级获取TTL
        
        Args:
            tier: 缓存层级
            
        Returns:
            TTL（秒）
        """
        return self.tiers.get(tier, {}).get("ttl", 1800)
    
    def should_cache_result(self, query_metadata: Dict[str, Any], result: Dict[str, Any]) -> bool:
        """
        判断是否应该缓存结果
        
        Args:
            query_metadata: 查询元数据
            result: 查询结果
            
        Returns:
            是否应该缓存
        """
        # 结果太小不缓存
        result_size = len(result.get("data", []))
        if result_size < 10:
            logger.debug(f"结果数据太小，不缓存 (size: {result_size})")
            return False
        
        # 计算时间太短不缓存（小于1秒）
        if query_metadata.get("processing_time", 0) < 1:
            logger.debug(f"查询时间太短，不缓存 (time: {query_metadata.get('processing_time', 0)}s)")
            return False
        
        # 数据变化频繁的集合谨慎缓存
        collections = query_metadata.get("collections", [])
        if any(col in self.volatile_collections for col in collections):
            logger.debug(f"涉及易变集合，谨慎缓存 (collections: {collections})")
            return False
        
        # 检查是否包含敏感数据
        if self._contains_sensitive_data(result):
            logger.warning("结果包含敏感数据，不缓存")
            return False
        
        return True
    
    def _contains_sensitive_data(self, result: Dict[str, Any]) -> bool:
        """
        检查结果是否包含敏感数据
        
        Args:
            result: 查询结果
            
        Returns:
            是否包含敏感数据
        """
        sensitive_keywords = ["password", "secret", "token", "key", "private"]
        
        def check_data(data):
            if isinstance(data, dict):
                for key, value in data.items():
                    if any(keyword in str(key).lower() for keyword in sensitive_keywords):
                        return True
                    if check_data(value):
                        return True
            elif isinstance(data, list):
                for item in data:
                    if check_data(item):
                        return True
            elif isinstance(data, str):
                # 检查是否包含常见的敏感数据模式
                if len(data) > 20 and (data.startswith("eyJ") or data.startswith("-----BEGIN")):
                    return True  # 可能是JWT或证书
            return False
        
        return check_data(result)
    
    def optimize_cache_key(self, base_key: str, query_metadata: Dict[str, Any]) -> str:
        """
        优化缓存键
        
        Args:
            base_key: 基础缓存键
            query_metadata: 查询元数据
            
        Returns:
            优化后的缓存键
        """
        # 添加层级信息到键中
        tier = self.get_cache_tier(query_metadata)
        return f"{tier}:{base_key}"
    
    def get_cache_recommendations(self, query_metadata: Dict[str, Any]) -> Dict[str, Any]:
        """
        获取缓存建议
        
        Args:
            query_metadata: 查询元数据
            
        Returns:
            缓存建议
        """
        tier = self.get_cache_tier(query_metadata)
        ttl = self.get_ttl_by_tier(tier)
        
        recommendations = {
            "tier": tier,
            "ttl": ttl,
            "should_cache": True,
            "reason": f"基于查询特征，建议使用 {tier} 级缓存，TTL: {ttl}秒"
        }
        
        # 特殊情况处理
        if any(col in self.volatile_collections for col in query_metadata.get("collections", [])):
            recommendations["should_cache"] = False
            recommendations["reason"] = "涉及易变数据集合，不建议缓存"
        
        if query_metadata.get("processing_time", 0) < 1:
            recommendations["should_cache"] = False
            recommendations["reason"] = "查询执行时间过短，缓存收益不大"
        
        return recommendations

class AdaptiveCacheStrategy:
    """自适应缓存策略"""
    
    def __init__(self, cache_manager: CacheManager):
        """
        初始化自适应缓存策略
        
        Args:
            cache_manager: 缓存管理器实例
        """
        self.cache = cache_manager
        self.access_stats = {}  # 访问统计
        self.performance_stats = {}  # 性能统计
    
    def record_access(self, query_signature: str, hit: bool, response_time: float):
        """
        记录访问信息
        
        Args:
            query_signature: 查询签名
            hit: 是否命中缓存
            response_time: 响应时间
        """
        if query_signature not in self.access_stats:
            self.access_stats[query_signature] = {
                "total_accesses": 0,
                "cache_hits": 0,
                "cache_misses": 0,
                "total_response_time": 0.0,
                "last_access": None
            }
        
        stats = self.access_stats[query_signature]
        stats["total_accesses"] += 1
        stats["total_response_time"] += response_time
        stats["last_access"] = datetime.now()
        
        if hit:
            stats["cache_hits"] += 1
        else:
            stats["cache_misses"] += 1
    
    def get_adaptive_ttl(self, query_signature: str, base_ttl: int) -> int:
        """
        获取自适应TTL
        
        Args:
            query_signature: 查询签名
            base_ttl: 基础TTL
            
        Returns:
            调整后的TTL
        """
        if query_signature not in self.access_stats:
            return base_ttl
        
        stats = self.access_stats[query_signature]
        
        # 计算访问频率（每分钟访问次数）
        if stats["last_access"]:
            time_since_last = (datetime.now() - stats["last_access"]).total_seconds() / 60
            frequency = stats["total_accesses"] / max(time_since_last, 1)
        else:
            frequency = 0
        
        # 计算命中率
        hit_ratio = stats["cache_hits"] / max(stats["total_accesses"], 1)
        
        # 自适应调整TTL
        if frequency > 5 and hit_ratio > 0.8:  # 高频高命中率
            return int(base_ttl * 1.5)  # 延长50%
        elif frequency > 2 and hit_ratio > 0.6:  # 中频中命中率
            return base_ttl  # 保持不变
        elif hit_ratio < 0.3:  # 低命中率
            return int(base_ttl * 0.5)  # 缩短50%
        else:
            return base_ttl
    
    def should_preload(self, query_signature: str, query_metadata: Dict[str, Any]) -> bool:
        """
        判断是否应该预加载
        
        Args:
            query_signature: 查询签名
            query_metadata: 查询元数据
            
        Returns:
            是否应该预加载
        """
        if query_signature not in self.access_stats:
            return False
        
        stats = self.access_stats[query_signature]
        
        # 访问频率高且即将过期
        frequency = stats["total_accesses"] / max((datetime.now() - stats["last_access"]).total_seconds() / 3600, 1)
        
        # 检查缓存是否存在且即将过期
        exists = self.cache.exists("query_result", query_signature)
        ttl = self.cache.get_ttl("query_result", query_signature)
        
        return (frequency > 10 and  # 高频访问
                exists and  # 缓存存在
                0 < ttl < 300)  # 即将过期（5分钟内）
    
    def get_performance_report(self) -> Dict[str, Any]:
        """
        获取性能报告
        
        Returns:
            性能报告
        """
        if not self.access_stats:
            return {"message": "暂无访问数据"}
        
        total_queries = len(self.access_stats)
        total_accesses = sum(stats["total_accesses"] for stats in self.access_stats.values())
        total_hits = sum(stats["cache_hits"] for stats in self.access_stats.values())
        total_misses = sum(stats["cache_misses"] for stats in self.access_stats.values())
        
        avg_response_time = sum(
            stats["total_response_time"] / max(stats["total_accesses"], 1)
            for stats in self.access_stats.values()
        ) / max(total_queries, 1)
        
        hit_ratio = total_hits / max(total_accesses, 1)
        
        return {
            "total_queries": total_queries,
            "total_accesses": total_accesses,
            "cache_hit_ratio": hit_ratio,
            "average_response_time": avg_response_time,
            "top_queries": self._get_top_queries(10),
            "performance_trends": self._get_performance_trends()
        }
    
    def _get_top_queries(self, limit: int) -> List[Dict[str, Any]]:
        """
        获取热门查询
        
        Args:
            limit: 数量限制
            
        Returns:
            热门查询列表
        """
        sorted_queries = sorted(
            self.access_stats.items(),
            key=lambda x: x[1]["total_accesses"],
            reverse=True
        )
        
        return [
            {
                "query_signature": signature[:50] + "..." if len(signature) > 50 else signature,
                "total_accesses": stats["total_accesses"],
                "cache_hit_ratio": stats["cache_hits"] / max(stats["total_accesses"], 1),
                "avg_response_time": stats["total_response_time"] / max(stats["total_accesses"], 1)
            }
            for signature, stats in sorted_queries[:limit]
        ]
    
    def _get_performance_trends(self) -> Dict[str, Any]:
        """
        获取性能趋势
        
        Returns:
            性能趋势
        """
        # 这里可以实现更复杂的趋势分析
        # 目前返回基础统计
        return {
            "cache_efficiency": "good" if self._calculate_overall_hit_ratio() > 0.7 else "needs_improvement",
            "adaptive_adjustments": len([s for s in self.access_stats.values() if s["total_accesses"] > 5])
        }
    
    def _calculate_overall_hit_ratio(self) -> float:
        """
        计算整体命中率
        
        Returns:
            整体命中率
        """
        total_hits = sum(stats["cache_hits"] for stats in self.access_stats.values())
        total_misses = sum(stats["cache_misses"] for stats in self.access_stats.values())
        return total_hits / max(total_hits + total_misses, 1)