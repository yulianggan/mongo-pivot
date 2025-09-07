"""
缓存性能监控模块
实现缓存命中率、响应时间等关键指标的收集和报告
"""
import time
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta
from collections import defaultdict, deque
from .manager import CacheManager

logger = logging.getLogger(__name__)

class CacheMetrics:
    """缓存性能监控器"""
    
    def __init__(self, cache_manager: CacheManager, max_history_size: int = 10000):
        """
        初始化缓存监控器
        
        Args:
            cache_manager: 缓存管理器实例
            max_history_size: 最大历史记录数
        """
        self.cache = cache_manager
        self.max_history_size = max_history_size
        
        # 基础指标
        self.metrics = {
            "hit_count": 0,
            "miss_count": 0,
            "set_count": 0,
            "delete_count": 0,
            "total_response_time": 0.0,
            "total_cache_size": 0,
            "error_count": 0
        }
        
        # 历史记录（用于趋势分析）
        self.history = {
            "hits": deque(maxlen=max_history_size),
            "misses": deque(maxlen=max_history_size),
            "response_times": deque(maxlen=max_history_size),
            "cache_sizes": deque(maxlen=max_history_size),
            "timestamps": deque(maxlen=max_history_size)
        }
        
        # 性能统计窗口（最近1小时）
        self.performance_window = timedelta(hours=1)
        
        # 集合级别的统计
        self.collection_stats = defaultdict(lambda: {
            "hit_count": 0,
            "miss_count": 0,
            "query_count": 0,
            "avg_response_time": 0.0
        })
        
        # 查询模式统计
        self.query_pattern_stats = defaultdict(lambda: {
            "count": 0,
            "hit_ratio": 0.0,
            "avg_response_time": 0.0,
            "last_access": None
        })
        
        logger.info("缓存性能监控器已初始化")
    
    def record_cache_hit(self, response_time: float, query_metadata: Optional[Dict[str, Any]] = None):
        """
        记录缓存命中
        
        Args:
            response_time: 响应时间（秒）
            query_metadata: 查询元数据
        """
        self.metrics["hit_count"] += 1
        self.metrics["total_response_time"] += response_time
        
        # 记录历史
        current_time = datetime.now()
        self.history["hits"].append(1)
        self.history["misses"].append(0)
        self.history["response_times"].append(response_time)
        self.history["timestamps"].append(current_time)
        
        # 记录集合级别统计
        if query_metadata and query_metadata.get("collections"):
            for collection in query_metadata["collections"]:
                self.collection_stats[collection]["hit_count"] += 1
                self.collection_stats[collection]["query_count"] += 1
                self._update_average_response_time(collection, response_time)
        
        # 记录查询模式统计
        if query_metadata and query_metadata.get("query_signature"):
            self._update_query_pattern_stats(query_metadata["query_signature"], True, response_time)
        
        logger.debug(f"缓存命中记录: response_time={response_time:.3f}s")
    
    def record_cache_miss(self, response_time: float, query_metadata: Optional[Dict[str, Any]] = None):
        """
        记录缓存未命中
        
        Args:
            response_time: 响应时间（秒）
            query_metadata: 查询元数据
        """
        self.metrics["miss_count"] += 1
        self.metrics["total_response_time"] += response_time
        
        # 记录历史
        current_time = datetime.now()
        self.history["hits"].append(0)
        self.history["misses"].append(1)
        self.history["response_times"].append(response_time)
        self.history["timestamps"].append(current_time)
        
        # 记录集合级别统计
        if query_metadata and query_metadata.get("collections"):
            for collection in query_metadata["collections"]:
                self.collection_stats[collection]["miss_count"] += 1
                self.collection_stats[collection]["query_count"] += 1
                self._update_average_response_time(collection, response_time)
        
        # 记录查询模式统计
        if query_metadata and query_metadata.get("query_signature"):
            self._update_query_pattern_stats(query_metadata["query_signature"], False, response_time)
        
        logger.debug(f"缓存未命中记录: response_time={response_time:.3f}s")
    
    def record_cache_set(self, key_size: int = 0):
        """
        记录缓存设置
        
        Args:
            key_size: 键大小（字节）
        """
        self.metrics["set_count"] += 1
        self.metrics["total_cache_size"] += key_size
        
        current_time = datetime.now()
        self.history["cache_sizes"].append(key_size)
        
        logger.debug(f"缓存设置记录: key_size={key_size} bytes")
    
    def record_cache_delete(self):
        """记录缓存删除"""
        self.metrics["delete_count"] += 1
        logger.debug("缓存删除记录")
    
    def record_error(self, error_type: str, error_message: str):
        """
        记录缓存错误
        
        Args:
            error_type: 错误类型
            error_message: 错误信息
        """
        self.metrics["error_count"] += 1
        logger.error(f"缓存错误记录: {error_type} - {error_message}")
    
    def _update_average_response_time(self, collection: str, response_time: float):
        """
        更新平均响应时间
        
        Args:
            collection: 集合名称
            response_time: 响应时间
        """
        stats = self.collection_stats[collection]
        current_avg = stats["avg_response_time"]
        query_count = stats["query_count"]
        
        # 增量更新平均值
        stats["avg_response_time"] = (current_avg * (query_count - 1) + response_time) / query_count
    
    def _update_query_pattern_stats(self, query_signature: str, hit: bool, response_time: float):
        """
        更新查询模式统计
        
        Args:
            query_signature: 查询签名
            hit: 是否命中
            response_time: 响应时间
        """
        stats = self.query_pattern_stats[query_signature]
        
        # 更新计数
        stats["count"] += 1
        stats["last_access"] = datetime.now()
        
        # 更新命中率
        if hit:
            total_hits = stats["hit_ratio"] * (stats["count"] - 1) + 1
        else:
            total_hits = stats["hit_ratio"] * (stats["count"] - 1)
        
        stats["hit_ratio"] = total_hits / stats["count"]
        
        # 更新平均响应时间
        current_avg = stats["avg_response_time"]
        stats["avg_response_time"] = (current_avg * (stats["count"] - 1) + response_time) / stats["count"]
    
    def get_hit_ratio(self) -> float:
        """
        获取缓存命中率
        
        Returns:
            命中率（0-1）
        """
        total_requests = self.metrics["hit_count"] + self.metrics["miss_count"]
        if total_requests == 0:
            return 0.0
        return self.metrics["hit_count"] / total_requests
    
    def get_average_response_time(self) -> float:
        """
        获取平均响应时间
        
        Returns:
            平均响应时间（秒）
        """
        total_requests = self.metrics["hit_count"] + self.metrics["miss_count"]
        if total_requests == 0:
            return 0.0
        return self.metrics["total_response_time"] / total_requests
    
    def get_recent_performance(self, minutes: int = 60) -> Dict[str, Any]:
        """
        获取最近性能数据
        
        Args:
            minutes: 时间范围（分钟）
            
        Returns:
            性能数据
        """
        cutoff_time = datetime.now() - timedelta(minutes=minutes)
        
        # 过滤最近的数据
        recent_data = {
            "hits": [],
            "misses": [],
            "response_times": [],
            "timestamps": []
        }
        
        for i, timestamp in enumerate(self.history["timestamps"]):
            if timestamp >= cutoff_time:
                recent_data["hits"].append(self.history["hits"][i])
                recent_data["misses"].append(self.history["misses"][i])
                recent_data["response_times"].append(self.history["response_times"][i])
                recent_data["timestamps"].append(timestamp)
        
        if not recent_data["hits"]:
            return {
                "period_minutes": minutes,
                "hit_ratio": 0.0,
                "avg_response_time": 0.0,
                "total_requests": 0,
                "requests_per_minute": 0.0
            }
        
        total_hits = sum(recent_data["hits"])
        total_misses = sum(recent_data["misses"])
        total_requests = total_hits + total_misses
        avg_response_time = sum(recent_data["response_times"]) / len(recent_data["response_times"])
        
        return {
            "period_minutes": minutes,
            "hit_ratio": total_hits / max(total_requests, 1),
            "avg_response_time": avg_response_time,
            "total_requests": total_requests,
            "requests_per_minute": total_requests / max(minutes, 1)
        }
    
    def get_collection_performance(self) -> Dict[str, Any]:
        """
        获取集合级别性能数据
        
        Returns:
            集合性能数据
        """
        collection_performance = {}
        
        for collection, stats in self.collection_stats.items():
            total_requests = stats["hit_count"] + stats["miss_count"]
            if total_requests > 0:
                collection_performance[collection] = {
                    "total_queries": stats["query_count"],
                    "hit_ratio": stats["hit_count"] / total_requests,
                    "avg_response_time": stats["avg_response_time"],
                    "cache_efficiency": "high" if stats["hit_count"] / total_requests > 0.7 else "low"
                }
        
        return collection_performance
    
    def get_top_query_patterns(self, limit: int = 10) -> List[Dict[str, Any]]:
        """
        获取热门查询模式
        
        Args:
            limit: 数量限制
            
        Returns:
            热门查询模式列表
        """
        if not self.query_pattern_stats:
            return []
        
        # 按访问次数排序
        sorted_patterns = sorted(
            self.query_pattern_stats.items(),
            key=lambda x: x[1]["count"],
            reverse=True
        )
        
        top_patterns = []
        for signature, stats in sorted_patterns[:limit]:
            top_patterns.append({
                "query_signature": signature[:50] + "..." if len(signature) > 50 else signature,
                "access_count": stats["count"],
                "hit_ratio": stats["hit_ratio"],
                "avg_response_time": stats["avg_response_time"],
                "last_access": stats["last_access"].isoformat() if stats["last_access"] else None
            })
        
        return top_patterns
    
    def generate_report(self) -> Dict[str, Any]:
        """
        生成性能报告
        
        Returns:
            性能报告
        """
        # 获取Redis统计信息
        redis_stats = self.cache.get_stats()
        
        # 获取最近性能数据
        recent_performance = self.get_recent_performance(60)  # 最近1小时
        
        # 获取集合性能
        collection_performance = self.get_collection_performance()
        
        # 获取热门查询模式
        top_patterns = self.get_top_query_patterns(10)
        
        # 计算总体命中率
        hit_ratio = self.get_hit_ratio()
        
        # 评估缓存健康状况
        cache_health = self._evaluate_cache_health(hit_ratio, recent_performance)
        
        return {
            "timestamp": datetime.now().isoformat(),
            "overall_metrics": {
                "cache_hit_ratio": hit_ratio,
                "total_requests": self.metrics["hit_count"] + self.metrics["miss_count"],
                "cache_operations": {
                    "hits": self.metrics["hit_count"],
                    "misses": self.metrics["miss_count"],
                    "sets": self.metrics["set_count"],
                    "deletes": self.metrics["delete_count"]
                },
                "average_response_time": self.get_average_response_time(),
                "error_count": self.metrics["error_count"]
            },
            "recent_performance": recent_performance,
            "redis_stats": redis_stats,
            "collection_performance": collection_performance,
            "top_query_patterns": top_patterns,
            "cache_health": cache_health,
            "recommendations": self._generate_recommendations(hit_ratio, collection_performance)
        }
    
    def _evaluate_cache_health(self, hit_ratio: float, recent_performance: Dict[str, Any]) -> str:
        """
        评估缓存健康状况
        
        Args:
            hit_ratio: 命中率
            recent_performance: 最近性能数据
            
        Returns:
            健康状况评估
        """
        if hit_ratio >= 0.7:
            return "excellent"
        elif hit_ratio >= 0.5:
            return "good"
        elif hit_ratio >= 0.3:
            return "needs_improvement"
        else:
            return "poor"
    
    def _generate_recommendations(self, hit_ratio: float, collection_performance: Dict[str, Any]) -> List[str]:
        """
        生成优化建议
        
        Args:
            hit_ratio: 命中率
            collection_performance: 集合性能数据
            
        Returns:
            优化建议列表
        """
        recommendations = []
        
        if hit_ratio < 0.5:
            recommendations.append("命中率较低，建议优化缓存策略或增加缓存容量")
        
        if hit_ratio > 0.9:
            recommendations.append("命中率很高，缓存策略运行良好")
        
        # 检查低效的集合
        inefficient_collections = [
            coll for coll, perf in collection_performance.items()
            if perf["hit_ratio"] < 0.3 and perf["total_queries"] > 100
        ]
        
        if inefficient_collections:
            recommendations.append(f"以下集合缓存效率低，需要优化: {', '.join(inefficient_collections)}")
        
        # 检查错误率
        total_requests = self.metrics["hit_count"] + self.metrics["miss_count"]
        if total_requests > 0 and self.metrics["error_count"] / total_requests > 0.01:
            recommendations.append("错误率较高，建议检查缓存系统稳定性")
        
        if not recommendations:
            recommendations.append("缓存系统运行正常，无需特殊优化")
        
        return recommendations
    
    def reset_metrics(self):
        """重置所有指标"""
        # 重置基础指标
        for key in self.metrics:
            self.metrics[key] = 0
        
        # 清空历史记录
        for key in self.history:
            self.history[key].clear()
        
        # 清空集合统计
        self.collection_stats.clear()
        self.query_pattern_stats.clear()
        
        logger.info("缓存性能指标已重置")
    
    def export_metrics(self, format: str = "json") -> str:
        """
        导出指标数据
        
        Args:
            format: 导出格式 (json/csv)
            
        Returns:
            导出的数据
        """
        report = self.generate_report()
        
        if format == "json":
            import json
            return json.dumps(report, indent=2, ensure_ascii=False)
        elif format == "csv":
            # 简单的CSV导出
            csv_data = []
            csv_data.append("timestamp,metric,value")
            csv_data.append(f"{report['timestamp']},hit_ratio,{report['overall_metrics']['cache_hit_ratio']}")
            csv_data.append(f"{report['timestamp']},total_requests,{report['overall_metrics']['total_requests']}")
            csv_data.append(f"{report['timestamp']},avg_response_time,{report['overall_metrics']['average_response_time']}")
            
            return "\n".join(csv_data)
        else:
            raise ValueError(f"不支持的导出格式: {format}")

class CacheAlertManager:
    """缓存告警管理器"""
    
    def __init__(self, metrics: CacheMetrics):
        """
        初始化告警管理器
        
        Args:
            metrics: 缓存指标监控器
        """
        self.metrics = metrics
        self.alert_thresholds = {
            "hit_ratio_low": 0.3,  # 命中率过低
            "response_time_high": 5.0,  # 响应时间过长
            "error_rate_high": 0.05,  # 错误率过高
            "cache_size_high": 1000000  # 缓存大小过大（字节）
        }
        self.alert_history = deque(maxlen=1000)
    
    def check_alerts(self) -> List[Dict[str, Any]]:
        """
        检查告警条件
        
        Returns:
            告警列表
        """
        alerts = []
        
        # 检查命中率告警
        hit_ratio = self.metrics.get_hit_ratio()
        if hit_ratio < self.alert_thresholds["hit_ratio_low"]:
            alerts.append({
                "type": "hit_ratio_low",
                "level": "warning",
                "message": f"缓存命中率过低: {hit_ratio:.2%} (阈值: {self.alert_thresholds['hit_ratio_low']:.2%})",
                "timestamp": datetime.now().isoformat(),
                "value": hit_ratio,
                "threshold": self.alert_thresholds["hit_ratio_low"]
            })
        
        # 检查响应时间告警
        avg_response_time = self.metrics.get_average_response_time()
        if avg_response_time > self.alert_thresholds["response_time_high"]:
            alerts.append({
                "type": "response_time_high",
                "level": "warning",
                "message": f"平均响应时间过长: {avg_response_time:.3f}s (阈值: {self.alert_thresholds['response_time_high']:.3f}s)",
                "timestamp": datetime.now().isoformat(),
                "value": avg_response_time,
                "threshold": self.alert_thresholds["response_time_high"]
            })
        
        # 检查错误率告警
        total_requests = self.metrics.metrics["hit_count"] + self.metrics.metrics["miss_count"]
        if total_requests > 0:
            error_rate = self.metrics.metrics["error_count"] / total_requests
            if error_rate > self.alert_thresholds["error_rate_high"]:
                alerts.append({
                    "type": "error_rate_high",
                    "level": "critical",
                    "message": f"缓存错误率过高: {error_rate:.2%} (阈值: {self.alert_thresholds['error_rate_high']:.2%})",
                    "timestamp": datetime.now().isoformat(),
                    "value": error_rate,
                    "threshold": self.alert_thresholds["error_rate_high"]
                })
        
        # 记录告警历史
        for alert in alerts:
            self.alert_history.append(alert)
        
        return alerts
    
    def get_alert_summary(self) -> Dict[str, Any]:
        """
        获取告警摘要
        
        Returns:
            告警摘要
        """
        recent_alerts = [
            alert for alert in self.alert_history
            if datetime.fromisoformat(alert["timestamp"]) > datetime.now() - timedelta(hours=24)
        ]
        
        alert_counts = defaultdict(int)
        for alert in recent_alerts:
            alert_counts[alert["type"]] += 1
        
        return {
            "total_alerts_24h": len(recent_alerts),
            "alert_breakdown": dict(alert_counts),
            "last_alert": recent_alerts[-1] if recent_alerts else None,
            "alert_thresholds": self.alert_thresholds
        }