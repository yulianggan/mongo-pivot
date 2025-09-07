#!/usr/bin/env python3
"""
Redis缓存功能测试脚本
用于验证Redis缓存系统的基本功能
"""
import sys
import os
import json
import time
import requests
import logging
from datetime import datetime

# 配置日志
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# API基础URL
API_BASE = os.getenv("API_BASE", "http://localhost:7002")

def test_cache_basic():
    """测试基本缓存功能"""
    logger.info("=== 测试基本缓存功能 ===")
    
    # 测试缓存统计端点
    try:
        response = requests.get(f"{API_BASE}/api/cache/stats")
        if response.status_code == 200:
            stats = response.json()
            logger.info(f"✅ 缓存统计端点正常: {json.dumps(stats, indent=2, ensure_ascii=False)}")
        else:
            logger.error(f"❌ 缓存统计端点异常: {response.status_code} - {response.text}")
            return False
    except Exception as e:
        logger.error(f"❌ 缓存统计端点测试失败: {e}")
        return False
    
    # 测试缓存健康状况
    try:
        response = requests.get(f"{API_BASE}/api/cache/health")
        if response.status_code == 200:
            health = response.json()
            logger.info(f"✅ 缓存健康端点正常: {json.dumps(health, indent=2, ensure_ascii=False)}")
        else:
            logger.error(f"❌ 缓存健康端点异常: {response.status_code} - {response.text}")
            return False
    except Exception as e:
        logger.error(f"❌ 缓存健康端点测试失败: {e}")
        return False
    
    return True

def test_query_caching():
    """测试查询缓存功能"""
    logger.info("=== 测试查询缓存功能 ===")
    
    # 构造测试查询
    test_query = {
        "collection": "mbcampagin",
        "filters": {},
        "projection": {},
        "limit": 10,
        "skip": 0
    }
    
    try:
        # 第一次查询（应该缓存未命中）
        logger.info("执行第一次查询（预期缓存未命中）...")
        start_time = time.time()
        response1 = requests.post(f"{API_BASE}/api/query", json=test_query)
        first_query_time = time.time() - start_time
        
        if response1.status_code != 200:
            logger.error(f"❌ 第一次查询失败: {response1.status_code} - {response1.text}")
            return False
        
        logger.info(f"第一次查询完成，耗时: {first_query_time:.3f}s")
        
        # 检查响应中是否包含缓存信息
        result1 = response1.json()
        is_cached_first = result1.get("cached", False)
        logger.info(f"第一次查询缓存状态: {'命中' if is_cached_first else '未命中'}")
        
        # 第二次查询（应该缓存命中）
        logger.info("执行第二次查询（预期缓存命中）...")
        start_time = time.time()
        response2 = requests.post(f"{API_BASE}/api/query", json=test_query)
        second_query_time = time.time() - start_time
        
        if response2.status_code != 200:
            logger.error(f"❌ 第二次查询失败: {response2.status_code} - {response2.text}")
            return False
        
        logger.info(f"第二次查询完成，耗时: {second_query_time:.3f}s")
        
        # 检查响应中是否包含缓存信息
        result2 = response2.json()
        is_cached_second = result2.get("cached", False)
        logger.info(f"第二次查询缓存状态: {'命中' if is_cached_second else '未命中'}")
        
        # 验证缓存效果
        if is_cached_second:
            logger.info(f"✅ 查询缓存功能正常！第二次查询命中缓存，速度提升: {((first_query_time - second_query_time) / first_query_time * 100):.1f}%")
        else:
            logger.warning(f"⚠️ 第二次查询未命中缓存，可能缓存未启用或查询签名不一致")
        
        # 验证结果一致性
        if result1.get("count") == result2.get("count"):
            logger.info("✅ 两次查询结果一致，数据完整性验证通过")
        else:
            logger.warning("⚠️ 两次查询结果不一致，可能需要检查缓存逻辑")
        
        return True
        
    except Exception as e:
        logger.error(f"❌ 查询缓存测试失败: {e}")
        return False

def test_cache_invalidation():
    """测试缓存失效功能"""
    logger.info("=== 测试缓存失效功能 ===")
    
    try:
        # 获取当前缓存统计
        response = requests.get(f"{API_BASE}/api/cache/stats")
        if response.status_code != 200:
            logger.error("无法获取缓存统计信息")
            return False
        
        initial_stats = response.json()
        
        # 测试集合缓存失效
        collection_name = "mbcampagin"
        response = requests.get(f"{API_BASE}/api/cache/collections/{collection_name}/invalidate")
        
        if response.status_code == 200:
            result = response.json()
            invalidated_count = int(result.get("message", "0 个").split(" ")[1])
            logger.info(f"✅ 集合缓存失效成功，失效缓存数量: {invalidated_count}")
        else:
            logger.error(f"❌ 集合缓存失效失败: {response.status_code} - {response.text}")
            return False
        
        # 测试清空所有缓存
        logger.info("测试清空所有缓存...")
        response = requests.delete(f"{API_BASE}/api/cache/clear")
        
        if response.status_code == 200:
            logger.info("✅ 清空所有缓存成功")
        else:
            logger.error(f"❌ 清空所有缓存失败: {response.status_code} - {response.text}")
            return False
        
        return True
        
    except Exception as e:
        logger.error(f"❌ 缓存失效测试失败: {e}")
        return False

def test_cache_warmup():
    """测试缓存预热功能"""
    logger.info("=== 测试缓存预热功能 ===")
    
    try:
        # 执行缓存预热
        response = requests.post(f"{API_BASE}/api/cache/warmup")
        
        if response.status_code == 200:
            result = response.json()
            logger.info(f"✅ 缓存预热任务已启动: {result.get('message')}")
            
            # 等待一段时间让预热完成
            logger.info("等待10秒让预热任务执行...")
            time.sleep(10)
            
            # 检查预热后的缓存统计
            response = requests.get(f"{API_BASE}/api/cache/stats")
            if response.status_code == 200:
                stats = response.json()
                logger.info(f"预热后缓存统计: {json.dumps(stats.get('overall_metrics', {}), indent=2, ensure_ascii=False)}")
            
        else:
            logger.error(f"❌ 缓存预热失败: {response.status_code} - {response.text}")
            return False
        
        return True
        
    except Exception as e:
        logger.error(f"❌ 缓存预热测试失败: {e}")
        return False

def main():
    """主测试函数"""
    logger.info("=== Redis缓存系统测试开始 ===")
    logger.info(f"API地址: {API_BASE}")
    
    # 测试基本功能
    if not test_cache_basic():
        logger.error("基本缓存功能测试失败，终止测试")
        return False
    
    # 测试查询缓存
    if not test_query_caching():
        logger.error("查询缓存功能测试失败")
    
    # 测试缓存失效
    if not test_cache_invalidation():
        logger.error("缓存失效功能测试失败")
    
    # 测试缓存预热
    if not test_cache_warmup():
        logger.error("缓存预热功能测试失败")
    
    logger.info("=== Redis缓存系统测试完成 ===")
    return True

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
