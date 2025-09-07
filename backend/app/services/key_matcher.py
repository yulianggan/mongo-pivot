from typing import List, Dict, Any, Optional
import re
from difflib import SequenceMatcher
import logging
from datetime import datetime

# 导入模型（处理相对导入）
try:
    from app.models.multi_table import JoinFieldSuggestion
except ImportError:
    # 处理直接运行的情况
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
    from backend.app.models.multi_table import JoinFieldSuggestion

logger = logging.getLogger(__name__)

class CompositeKeyMatcher:
    """复合键智能匹配器，用于建议表连接字段"""
    
    def __init__(self, similarity_threshold: float = 0.7):
        self.similarity_threshold = similarity_threshold
        self.name_patterns = {
            'id': ['id', 'ID', '_id', 'Id', 'identifier', 'key', 'code', 'no', 'number'],
            'name': ['name', 'Name', 'title', 'label', 'description'],
            'date': ['date', 'Date', 'time', 'Time', 'created', 'updated', 'timestamp'],
            'status': ['status', 'Status', 'state', 'State', 'type', 'Type', 'category'],
            'amount': ['amount', 'Amount', 'price', 'Price', 'cost', 'Cost', 'value', 'Value'],
            'user': ['user', 'User', 'customer', 'Customer', 'client', 'Client', 'person', 'Person']
        }
    
    def suggest_join_fields(self, 
                           left_schema: Dict[str, Any], 
                           right_schema: Dict[str, Any],
                           sample_data_limit: int = 100) -> List[JoinFieldSuggestion]:
        """智能建议连接字段"""
        suggestions = []
        
        # 获取字段统计信息
        left_stats = self._analyze_field_stats(left_schema, sample_data_limit)
        right_stats = self._analyze_field_stats(right_schema, sample_data_limit)
        
        # 为每对字段计算相似度
        for left_field, left_info in left_schema.items():
            for right_field, right_info in right_schema.items():
                # 跳过系统字段
                if left_field.startswith('_') or right_field.startswith('_'):
                    continue
                
                # 计算综合相似度
                score = self._calculate_similarity(
                    left_field, left_info, left_stats.get(left_field, {}),
                    right_field, right_info, right_stats.get(right_field, {})
                )
                
                if score >= self.similarity_threshold:
                    reason = self._get_similarity_reason(
                        left_field, right_field, left_info, right_info, score
                    )
                    
                    suggestions.append(JoinFieldSuggestion(
                        left_field=left_field,
                        right_field=right_field,
                        confidence=round(score, 3),
                        reason=reason
                    ))
        
        # 按置信度排序
        suggestions.sort(key=lambda x: x.confidence, reverse=True)
        
        # 返回前N个建议
        return suggestions[:20]
    
    def _analyze_field_stats(self, schema: Dict[str, Any], sample_limit: int) -> Dict[str, Dict]:
        """分析字段统计信息"""
        stats = {}
        
        for field, field_info in schema.items():
            field_stats = {
                'type': field_info.get('type', 'unknown'),
                'sample_values': field_info.get('sample_values', []),
                'null_count': field_info.get('null_count', 0),
                'unique_count': field_info.get('unique_count', 0),
                'total_count': field_info.get('total_count', 0)
            }
            
            # 计算额外统计
            if field_stats['total_count'] > 0:
                field_stats['null_ratio'] = field_stats['null_count'] / field_stats['total_count']
                field_stats['unique_ratio'] = field_stats['unique_count'] / field_stats['total_count']
            else:
                field_stats['null_ratio'] = 0
                field_stats['unique_ratio'] = 0
            
            stats[field] = field_stats
        
        return stats
    
    def _calculate_similarity(self, 
                             left_field: str, left_info: Dict, left_stats: Dict,
                             right_field: str, right_info: Dict, right_stats: Dict) -> float:
        """计算字段相似度"""
        
        # 1. 名称相似度 (40%)
        name_similarity = self._calculate_name_similarity(left_field, right_field)
        
        # 2. 类型兼容性 (30%)
        type_compatibility = self._calculate_type_compatibility(left_info, right_info)
        
        # 3. 数据分布相似度 (20%)
        distribution_similarity = self._calculate_distribution_similarity(left_stats, right_stats)
        
        # 4. 语义相似度 (10%)
        semantic_similarity = self._calculate_semantic_similarity(left_field, right_field)
        
        # 加权计算总分
        total_score = (
            name_similarity * 0.4 +
            type_compatibility * 0.3 +
            distribution_similarity * 0.2 +
            semantic_similarity * 0.1
        )
        
        return min(total_score, 1.0)
    
    def _calculate_name_similarity(self, left_field: str, right_field: str) -> float:
        """计算字段名称相似度"""
        
        # 完全匹配
        if left_field == right_field:
            return 1.0
        
        # 忽略大小写匹配
        if left_field.lower() == right_field.lower():
            return 0.95
        
        # 忽略前缀后缀匹配
        left_clean = self._clean_field_name(left_field)
        right_clean = self._clean_field_name(right_field)
        
        if left_clean == right_clean:
            return 0.9
        
        # 序列匹配算法
        similarity = SequenceMatcher(None, left_clean, right_clean).ratio()
        
        # 子字符串匹配加成
        if left_clean in right_clean or right_clean in left_clean:
            similarity = min(similarity + 0.2, 0.9)
        
        return similarity
    
    def _calculate_type_compatibility(self, left_info: Dict, right_info: Dict) -> float:
        """计算类型兼容性"""
        left_type = left_info.get('type', 'unknown')
        right_type = right_info.get('type', 'unknown')
        
        # 相同类型
        if left_type == right_type:
            return 1.0
        
        # 兼容类型映射
        compatible_types = {
            'string': ['text', 'varchar', 'char'],
            'number': ['int', 'integer', 'float', 'double', 'decimal'],
            'date': ['datetime', 'timestamp'],
            'boolean': ['bool', 'bit']
        }
        
        # 检查是否属于同一兼容组
        for base_type, compatible_list in compatible_types.items():
            if (left_type in [base_type] + compatible_list and 
                right_type in [base_type] + compatible_list):
                return 0.8
        
        # 数字和字符串之间有部分兼容性
        if (left_type in ['number', 'int', 'float'] and right_type in ['string', 'text']) or \
           (right_type in ['number', 'int', 'float'] and left_type in ['string', 'text']):
            return 0.6
        
        return 0.2  # 低兼容性
    
    def _calculate_distribution_similarity(self, left_stats: Dict, right_stats: Dict) -> float:
        """计算数据分布相似度"""
        
        # 如果没有统计信息，返回中等分数
        if not left_stats or not right_stats:
            return 0.5
        
        # 空值比例相似度
        left_null_ratio = left_stats.get('null_ratio', 0)
        right_null_ratio = right_stats.get('null_ratio', 0)
        
        null_similarity = 1.0 - abs(left_null_ratio - right_null_ratio)
        
        # 唯一值比例相似度
        left_unique_ratio = left_stats.get('unique_ratio', 0)
        right_unique_ratio = right_stats.get('unique_ratio', 0)
        
        unique_similarity = 1.0 - abs(left_unique_ratio - right_unique_ratio)
        
        # 样本值相似度（如果有样本数据）
        sample_similarity = 0.5  # 默认值
        
        left_samples = left_stats.get('sample_values', [])
        right_samples = right_stats.get('sample_values', [])
        
        if left_samples and right_samples:
            # 计算样本值的交集
            common_values = set(left_samples) & set(right_samples)
            total_samples = len(set(left_samples) | set(right_samples))
            
            if total_samples > 0:
                sample_similarity = len(common_values) / total_samples
        
        # 加权平均
        return (null_similarity * 0.3 + unique_similarity * 0.4 + sample_similarity * 0.3)
    
    def _calculate_semantic_similarity(self, left_field: str, right_field: str) -> float:
        """计算语义相似度"""
        
        # 检查是否属于同一语义类别
        left_category = self._get_semantic_category(left_field)
        right_category = self._get_semantic_category(right_field)
        
        if left_category and right_category and left_category == right_category:
            return 0.9
        
        return 0.1  # 默认低语义相似度
    
    def _get_semantic_category(self, field_name: str) -> Optional[str]:
        """获取字段的语义类别"""
        
        field_lower = field_name.lower()
        
        for category, patterns in self.name_patterns.items():
            for pattern in patterns:
                if pattern.lower() in field_lower:
                    return category
        
        return None
    
    def _clean_field_name(self, field_name: str) -> str:
        """清理字段名，移除常见前缀后缀"""
        
        # 常见前缀
        prefixes = ['tbl_', 'table_', 't_', 'dim_', 'fact_', 'stg_', 'tmp_']
        
        # 常见后缀
        suffixes = ['_id', '_key', '_code', '_name', '_desc', '_flag', '_status', '_type']
        
        cleaned = field_name.lower()
        
        # 移除前缀
        for prefix in prefixes:
            if cleaned.startswith(prefix):
                cleaned = cleaned[len(prefix):]
                break
        
        # 移除后缀
        for suffix in suffixes:
            if cleaned.endswith(suffix):
                cleaned = cleaned[:-len(suffix)]
                break
        
        return cleaned
    
    def _get_similarity_reason(self, left_field: str, right_field: str, 
                              left_info: Dict, right_info: Dict, score: float) -> str:
        """生成相似度原因说明"""
        
        reasons = []
        
        # 名称原因
        name_sim = self._calculate_name_similarity(left_field, right_field)
        if name_sim > 0.9:
            reasons.append("字段名高度相似")
        elif name_sim > 0.7:
            reasons.append("字段名相似")
        
        # 类型原因
        type_comp = self._calculate_type_compatibility(left_info, right_info)
        if type_comp > 0.8:
            reasons.append("数据类型兼容")
        
        # 语义原因
        left_category = self._get_semantic_category(left_field)
        right_category = self._get_semantic_category(right_field)
        if left_category and right_category and left_category == right_category:
            reasons.append(f"语义类别匹配: {left_category}")
        
        # 综合评分原因
        if score > 0.9:
            reasons.append("高置信度匹配")
        elif score > 0.8:
            reasons.append("良好匹配")
        
        return "; ".join(reasons) if reasons else "基于综合相似度计算"
    
    def analyze_collection_relationships(self, 
                                       collections_schema: Dict[str, Dict]) -> Dict[str, List[JoinFieldSuggestion]]:
        """分析多个集合之间的潜在关系"""
        
        relationships = {}
        collection_names = list(collections_schema.keys())
        
        for i, left_collection in enumerate(collection_names):
            for right_collection in collection_names[i+1:]:
                # 为每对集合生成建议
                left_schema = collections_schema[left_collection]
                right_schema = collections_schema[right_collection]
                
                suggestions = self.suggest_join_fields(left_schema, right_schema)
                
                if suggestions:
                    relationship_key = f"{left_collection} -> {right_collection}"
                    relationships[relationship_key] = suggestions
        
        return relationships
    
    def generate_join_recommendations(self, 
                                    left_collection: str, 
                                    right_collection: str,
                                    left_schema: Dict, 
                                    right_schema: Dict) -> Dict[str, Any]:
        """生成连接推荐配置"""
        
        suggestions = self.suggest_join_fields(left_schema, right_schema)
        
        if not suggestions:
            return {
                "has_recommendations": False,
                "message": "未找到合适的连接字段"
            }
        
        # 选择最佳建议
        best_suggestion = suggestions[0]
        
        # 推荐连接类型
        join_type = self._recommend_join_type(best_suggestion, left_schema, right_schema)
        
        # 生成完整推荐
        recommendation = {
            "has_recommendations": True,
            "best_suggestion": best_suggestion,
            "all_suggestions": suggestions,
            "recommended_join_type": join_type,
            "confidence": best_suggestion.confidence,
            "alternatives": suggestions[1:3]  # 提供备选方案
        }
        
        return recommendation
    
    def _recommend_join_type(self, best_suggestion: JoinFieldSuggestion,
                           left_schema: Dict, right_schema: Dict) -> str:
        """推荐连接类型"""
        
        left_field = best_suggestion.left_field
        right_field = best_suggestion.right_field
        
        # 获取字段信息
        left_info = left_schema.get(left_field, {})
        right_info = right_schema.get(right_field, {})
        
        # 检查是否为主键或唯一键
        left_unique_ratio = left_info.get('unique_ratio', 0)
        right_unique_ratio = right_info.get('unique_ratio', 0)
        
        # 如果两边都是高唯一性，推荐内连接
        if left_unique_ratio > 0.9 and right_unique_ratio > 0.9:
            return "inner"
        
        # 如果一边是主键，推荐左连接或右连接
        if left_unique_ratio > 0.9:
            return "left"
        elif right_unique_ratio > 0.9:
            return "right"
        
        # 默认推荐左连接
        return "left"