#!/usr/bin/env python3
"""
Polars集成测试脚本
用于验证Polars数据处理引擎的功能和性能
"""

import sys
import os
import time
import json
import requests
from typing import Dict, Any
import pandas as pd
import polars as pl

# 添加后端目录到路径
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from polars_engine import PolarsDataEngine
from models import PivotRequest, JoinConfig, JoinType, JoinStrategy


class PolarsIntegrationTester:
    """Polars集成测试器"""
    
    def __init__(self, base_url: str = "http://localhost:7002"):
        self.base_url = base_url
        self.engine = PolarsDataEngine()
        self.test_results = []
    
    def log_test_result(self, test_name: str, success: bool, details: Dict[str, Any] = None):
        """记录测试结果"""
        result = {
            "test_name": test_name,
            "success": success,
            "timestamp": time.time(),
            "details": details or {}
        }
        self.test_results.append(result)
        
        status = "✓" if success else "✗"
        print(f"{status} {test_name}")
        if not success and details:
            print(f"  错误: {details.get('error', '未知错误')}")
    
    def test_basic_functionality(self) -> bool:
        """测试基本功能"""
        print("\n=== 测试基本功能 ===")
        
        try:
            # 测试1: 创建PolarsDataEngine实例
            test_name = "创建PolarsDataEngine实例"
            try:
                engine = PolarsDataEngine()
                self.log_test_result(test_name, True)
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
                return False
            
            # 测试2: 测试基本数据加载（需要MongoDB连接）
            test_name = "MongoDB数据加载功能"
            try:
                # 尝试加载数据（假设存在test集合）
                df = self.engine.load_from_mongodb("test", {}, limit=10)
                count = df.select(pl.count()).collect().item()
                self.log_test_result(test_name, True, {"record_count": count})
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e), "note": "需要MongoDB连接"})
            
            # 测试3: 测试透视表创建（使用模拟数据）
            test_name = "透视表创建功能"
            try:
                # 创建测试数据
                test_data = pl.DataFrame({
                    "category": ["A", "B", "A", "B", "A", "B"],
                    "type": ["X", "Y", "X", "Y", "X", "Y"],
                    "value": [10, 20, 15, 25, 12, 22]
                })
                
                pivot_request = PivotRequest(
                    collection="test",
                    rows=["category"],
                    columns=["type"],
                    values=["value"],
                    aggregation="sum"
                )
                
                result = self.engine.create_pivot_table(test_data.lazy(), pivot_request)
                self.log_test_result(test_name, True, {"result_shape": result.shape})
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            return True
            
        except Exception as e:
            print(f"基本功能测试失败: {str(e)}")
            return False
    
    def test_join_functionality(self) -> bool:
        """测试JOIN功能"""
        print("\n=== 测试JOIN功能 ===")
        
        try:
            # 创建测试数据集
            left_data = pl.DataFrame({
                "id": [1, 2, 3, 4, 5],
                "name": ["Alice", "Bob", "Charlie", "David", "Eve"],
                "age": [25, 30, 35, 28, 32]
            })
            
            right_data = pl.DataFrame({
                "user_id": [1, 2, 3, 6, 7],
                "salary": [50000, 60000, 55000, 70000, 80000],
                "department": ["IT", "HR", "IT", "Finance", "Marketing"]
            })
            
            # 测试1: 基本内连接
            test_name = "基本内连接 (INNER JOIN)"
            try:
                join_config = JoinConfig(
                    right_collection="right_table",
                    left_key="id",
                    right_key="user_id",
                    join_type=JoinType.INNER
                )
                
                result = self.engine.perform_join(
                    left_data.lazy(), 
                    right_data.lazy(), 
                    join_config
                )
                result_count = result.select(pl.count()).collect().item()
                self.log_test_result(test_name, True, {"result_count": result_count})
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            # 测试2: 左连接
            test_name = "左连接 (LEFT JOIN)"
            try:
                join_config = JoinConfig(
                    right_collection="right_table",
                    left_key="id",
                    right_key="user_id",
                    join_type=JoinType.LEFT
                )
                
                result = self.engine.perform_join(
                    left_data.lazy(), 
                    right_data.lazy(), 
                    join_config
                )
                result_count = result.select(pl.count()).collect().item()
                self.log_test_result(test_name, True, {"result_count": result_count})
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            # 测试3: 不同JOIN策略
            test_name = "不同JOIN策略测试"
            try:
                strategies = [JoinStrategy.HASH, JoinStrategy.SORT_MERGE, JoinStrategy.NESTED_LOOP]
                strategy_results = {}
                
                for strategy in strategies:
                    join_config = JoinConfig(
                        right_collection="right_table",
                        left_key="id",
                        right_key="user_id",
                        join_type=JoinType.INNER,
                        strategy=strategy
                    )
                    
                    result = self.engine.perform_join(
                        left_data.lazy(), 
                        right_data.lazy(), 
                        join_config
                    )
                    result_count = result.select(pl.count()).collect().item()
                    strategy_results[strategy.value] = result_count
                
                self.log_test_result(test_name, True, {"strategy_results": strategy_results})
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            return True
            
        except Exception as e:
            print(f"JOIN功能测试失败: {str(e)}")
            return False
    
    def test_performance_comparison(self) -> bool:
        """测试性能对比"""
        print("\n=== 测试性能对比 ===")
        
        try:
            # 创建不同规模的数据集进行测试
            data_sizes = [1000, 5000, 10000]
            
            for size in data_sizes:
                print(f"\n测试数据规模: {size} 条记录")
                
                # 创建测试数据
                import numpy as np
                
                test_data = pl.DataFrame({
                    "id": range(size),
                    "category": np.random.choice(["A", "B", "C"], size),
                    "type": np.random.choice(["X", "Y", "Z"], size),
                    "value": np.random.randn(size) * 100,
                    "quantity": np.random.randint(1, 100, size)
                })
                
                # Pandas处理时间
                pandas_df = test_data.to_pandas()
                start_time = time.time()
                
                # 执行pandas透视表操作
                pandas_result = pandas_df.groupby(["category", "type"]).agg({
                    "value": "mean",
                    "quantity": "sum"
                }).reset_index()
                
                pandas_time = time.time() - start_time
                
                # Polars处理时间
                start_time = time.time()
                
                pivot_request = PivotRequest(
                    collection="test",
                    rows=["category"],
                    columns=["type"],
                    values=["value", "quantity"],
                    aggregation="mean"
                )
                
                polars_result = self.engine.create_pivot_table(test_data.lazy(), pivot_request)
                polars_time = time.time() - start_time
                
                # 内存使用对比
                pandas_memory = pandas_result.memory_usage(deep=True).sum()
                polars_memory = polars_result.estimated_size()
                
                test_name = f"性能对比 - {size} 条记录"
                self.log_test_result(test_name, True, {
                    "pandas_time": pandas_time,
                    "polars_time": polars_time,
                    "speed_improvement": pandas_time / polars_time if polars_time > 0 else 0,
                    "pandas_memory": pandas_memory,
                    "polars_memory": polars_memory,
                    "memory_improvement": pandas_memory / polars_memory if polars_memory > 0 else 0
                })
            
            return True
            
        except Exception as e:
            print(f"性能对比测试失败: {str(e)}")
            return False
    
    def test_api_endpoints(self) -> bool:
        """测试API端点"""
        print("\n=== 测试API端点 ===")
        
        try:
            # 测试1: 健康检查端点
            test_name = "健康检查端点"
            try:
                response = requests.get(f"{self.base_url}/api/health")
                self.log_test_result(test_name, response.status_code == 200)
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e), "note": "后端服务可能未启动"})
            
            # 测试2: 集合列表端点
            test_name = "集合列表端点"
            try:
                response = requests.get(f"{self.base_url}/api/collections")
                self.log_test_result(test_name, response.status_code == 200)
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            # 测试3: 性能测试端点
            test_name = "性能测试端点"
            try:
                response = requests.get(f"{self.base_url}/api/performance-test", params={"collection": "test", "limit": 100})
                self.log_test_result(test_name, response.status_code == 200)
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            return True
            
        except Exception as e:
            print(f"API端点测试失败: {str(e)}")
            return False
    
    def test_memory_management(self) -> bool:
        """测试内存管理功能"""
        print("\n=== 测试内存管理 ===")
        
        try:
            # 测试1: 内存管理器初始化
            test_name = "内存管理器初始化"
            try:
                from polars_engine import MemoryManager
                mm = MemoryManager(max_memory_gb=2.0)
                memory_usage = mm.get_memory_usage()
                self.log_test_result(test_name, True, {"initial_memory_mb": memory_usage / (1024 * 1024)})
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            # 测试2: 分块处理
            test_name = "分块处理功能"
            try:
                # 创建大数据集
                large_data = pl.DataFrame({
                    "id": range(10000),
                    "data": [f"test_{i}" for i in range(10000)]
                })
                
                from polars_engine import MemoryManager
                mm = MemoryManager(max_memory_gb=1.0)
                
                chunk_sizes = []
                for chunk in mm.chunk_processing(large_data.lazy(), chunk_size=1000):
                    chunk_sizes.append(len(chunk))
                
                self.log_test_result(test_name, True, {
                    "total_chunks": len(chunk_sizes),
                    "chunk_sizes": chunk_sizes[:3]  # 只显示前3个
                })
            except Exception as e:
                self.log_test_result(test_name, False, {"error": str(e)})
            
            return True
            
        except Exception as e:
            print(f"内存管理测试失败: {str(e)}")
            return False
    
    def run_all_tests(self) -> Dict[str, Any]:
        """运行所有测试"""
        print("开始Polars集成测试...")
        print(f"后端服务地址: {self.base_url}")
        
        # 运行所有测试模块
        tests = [
            ("基本功能测试", self.test_basic_functionality),
            ("JOIN功能测试", self.test_join_functionality),
            ("性能对比测试", self.test_performance_comparison),
            ("API端点测试", self.test_api_endpoints),
            ("内存管理测试", self.test_memory_management)
        ]
        
        overall_success = True
        for test_name, test_func in tests:
            try:
                success = test_func()
                if not success:
                    overall_success = False
            except Exception as e:
                print(f"测试模块 {test_name} 执行失败: {str(e)}")
                overall_success = False
        
        # 生成测试报告
        test_report = self.generate_test_report()
        
        print(f"\n=== 测试完成 ===")
        print(f"总体结果: {'通过' if overall_success else '失败'}")
        print(f"总测试数: {len(self.test_results)}")
        print(f"通过测试: {sum(1 for r in self.test_results if r['success'])}")
        print(f"失败测试: {sum(1 for r in self.test_results if not r['success'])}")
        
        return test_report
    
    def generate_test_report(self) -> Dict[str, Any]:
        """生成测试报告"""
        successful_tests = [r for r in self.test_results if r['success']]
        failed_tests = [r for r in self.test_results if not r['success']]
        
        # 计算性能统计
        performance_tests = [r for r in self.test_results if 'speed_improvement' in r.get('details', {})]
        avg_speed_improvement = sum(r['details']['speed_improvement'] for r in performance_tests) / len(performance_tests) if performance_tests else 0
        avg_memory_improvement = sum(r['details']['memory_improvement'] for r in performance_tests) / len(performance_tests) if performance_tests else 0
        
        return {
            "summary": {
                "total_tests": len(self.test_results),
                "passed": len(successful_tests),
                "failed": len(failed_tests),
                "success_rate": len(successful_tests) / len(self.test_results) if self.test_results else 0
            },
            "performance_metrics": {
                "average_speed_improvement": avg_speed_improvement,
                "average_memory_improvement": avg_memory_improvement
            },
            "failed_tests": [
                {
                    "name": r['test_name'],
                    "details": r['details']
                }
                for r in failed_tests
            ],
            "all_results": self.test_results,
            "timestamp": time.time()
        }


def main():
    """主函数"""
    # 检查命令行参数
    base_url = "http://localhost:7002"
    if len(sys.argv) > 1:
        base_url = sys.argv[1]
    
    print("=" * 60)
    print("Polars数据处理引擎集成测试")
    print("=" * 60)
    
    # 创建测试器并运行测试
    tester = PolarsIntegrationTester(base_url)
    test_report = tester.run_all_tests()
    
    # 保存测试报告
    report_file = "polars_test_report.json"
    with open(report_file, 'w', encoding='utf-8') as f:
        json.dump(test_report, f, ensure_ascii=False, indent=2)
    
    print(f"\n测试报告已保存到: {report_file}")
    
    # 返回退出码
    sys.exit(0 if test_report['summary']['failed'] == 0 else 1)


if __name__ == "__main__":
    main()