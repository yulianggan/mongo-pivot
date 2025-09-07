#!/usr/bin/env python3
"""
Redis缓存系统部署验证脚本
用于验证Redis服务部署和配置正确性
"""
import subprocess
import time
import sys
import json

def check_docker_services():
    """检查Docker服务状态"""
    print("=== 检查Docker服务状态 ===")
    
    try:
        # 检查Redis容器
        result = subprocess.run(
            ["docker", "ps", "--filter", "name=mongo_pivot_redis", "--format", "table {{.Names}}\t{{.Status}}"],
            capture_output=True, text=True
        )
        
        if result.returncode == 0 and "mongo_pivot_redis" in result.stdout:
            print("✅ Redis容器运行正常")
            print(result.stdout)
            return True
        else:
            print("❌ Redis容器未运行或状态异常")
            return False
            
    except Exception as e:
        print(f"❌ 检查Docker服务失败: {e}")
        return False

def check_redis_connection():
    """检查Redis连接"""
    print("\n=== 检查Redis连接 ===")
    
    try:
        import redis
        
        # 测试Redis连接
        client = redis.from_url("redis://localhost:6379/0", decode_responses=True)
        
        # 测试ping
        response = client.ping()
        if response:
            print("✅ Redis连接正常")
            
            # 获取Redis信息
            info = client.info()
            print(f"Redis版本: {info.get('redis_version', 'unknown')}")
            print(f"内存使用: {info.get('used_memory_human', 'unknown')}")
            print(f"连接客户端数: {info.get('connected_clients', 0)}")
            
            return True
        else:
            print("❌ Redis连接失败")
            return False
            
    except Exception as e:
        print(f"❌ Redis连接测试失败: {e}")
        return False

def check_backend_cache_integration():
    """检查后端缓存集成"""
    print("\n=== 检查后端缓存集成 ===")
    
    try:
        import requests
        
        # 测试缓存统计端点
        response = requests.get("http://localhost:7002/api/cache/stats", timeout=10)
        
        if response.status_code == 200:
            stats = response.json()
            print("✅ 后端缓存API正常")
            print(f"缓存命中率: {stats.get('overall_metrics', {}).get('cache_hit_ratio', 0):.2%}")
            print(f"总请求数: {stats.get('overall_metrics', {}).get('total_requests', 0)}")
            return True
        else:
            print(f"❌ 后端缓存API异常: {response.status_code}")
            return False
            
    except requests.exceptions.ConnectionError:
        print("❌ 无法连接到后端服务，请确保服务已启动")
        return False
    except Exception as e:
        print(f"❌ 后端缓存集成测试失败: {e}")
        return False

def check_configuration_files():
    """检查配置文件"""
    print("\n=== 检查配置文件 ===")
    
    # 检查Redis配置文件
    try:
        with open("redis/redis.conf", "r") as f:
            config_content = f.read()
            
        if "maxmemory 2gb" in config_content:
            print("✅ Redis配置文件存在且配置正确")
        else:
            print("⚠️ Redis配置文件存在但可能需要检查配置")
            
    except FileNotFoundError:
        print("❌ Redis配置文件不存在")
        return False
    except Exception as e:
        print(f"❌ 检查Redis配置文件失败: {e}")
        return False
    
    # 检查环境文件
    try:
        with open(".env", "r") as f:
            env_content = f.read()
            
        if "REDIS_URL" in env_content:
            print("✅ 环境文件包含Redis配置")
        else:
            print("⚠️ 环境文件可能缺少Redis配置")
            
    except FileNotFoundError:
        print("⚠️ 环境文件不存在，使用默认配置")
    except Exception as e:
        print(f"❌ 检查环境文件失败: {e}")
        
    return True

def check_python_dependencies():
    """检查Python依赖"""
    print("\n=== 检查Python依赖 ===")
    
    try:
        import redis
        print(f"✅ Redis库已安装: {redis.__version__}")
        
        import fastapi
        print(f"✅ FastAPI已安装: {fastapi.__version__}")
        
        return True
        
    except ImportError as e:
        print(f"❌ Python依赖缺失: {e}")
        return False
    except Exception as e:
        print(f"❌ 检查Python依赖失败: {e}")
        return False

def main():
    """主验证函数"""
    print("=== Redis缓存系统部署验证 ===")
    print(f"验证时间: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    
    checks = [
        ("Python依赖", check_python_dependencies),
        ("配置文件", check_configuration_files),
        ("Docker服务", check_docker_services),
        ("Redis连接", check_redis_connection),
        ("后端集成", check_backend_cache_integration)
    ]
    
    results = {}
    
    for check_name, check_func in checks:
        try:
            print(f"\n{'='*50}")
            result = check_func()
            results[check_name] = result
            
            if result:
                print(f"✅ {check_name}: 通过")
            else:
                print(f"❌ {check_name}: 失败")
                
        except Exception as e:
            print(f"❌ {check_name}: 异常 - {e}")
            results[check_name] = False
    
    # 汇总结果
    print(f"\n{'='*50}")
    print("=== 验证结果汇总 ===")
    
    passed = sum(results.values())
    total = len(results)
    
    for check_name, result in results.items():
        status = "✅ 通过" if result else "❌ 失败"
        print(f"{check_name}: {status}")
    
    print(f"\n总体结果: {passed}/{total} 项检查通过")
    
    if passed == total:
        print("🎉 Redis缓存系统部署验证通过！")
        return 0
    else:
        print("⚠️ 部分检查未通过，请查看详细信息")
        return 1

if __name__ == "__main__":
    sys.exit(main())

# 快速检查函数（用于脚本导入）
def quick_check():
    """快速检查核心功能"""
    try:
        import redis
        client = redis.from_url("redis://localhost:6379/0")
        return client.ping()
    except:
        return False

if __name__ == "__main__":
    import sys
    sys.exit(main())
else:
    # 模块被导入时执行快速检查
    if quick_check():
        print("✅ Redis连接正常")
    else:
        print("⚠️ Redis连接异常")