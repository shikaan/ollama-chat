#!/usr/bin/env python3
"""
Higgs Audio API 测试脚本
用于测试 API 连接和基本功能
"""

import requests
import json
import argparse
import time

def test_models_api(base_url):
    """测试模型列表 API"""
    try:
        response = requests.get(f"{base_url}/v1/models", timeout=10)
        if response.status_code == 200:
            models = response.json()
            print("✅ 模型列表 API 正常")
            print(f"可用模型: {[model['id'] for model in models['data']]}")
            return True
        else:
            print(f"❌ 模型列表 API 失败: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ 模型列表 API 错误: {e}")
        return False

def test_chat_completion(base_url, model):
    """测试聊天完成 API"""
    try:
        payload = {
            "model": model,
            "messages": [
                {
                    "role": "system",
                    "content": "Generate audio following instruction.\n\n<|scene_desc_start|>\nAudio is recorded from a quiet room.\n<|scene_desc_end|>"
                },
                {
                    "role": "user",
                    "content": "Hello, this is a test message."
                }
            ],
            "modalities": ["text", "audio"],
            "temperature": 0.7,
            "max_completion_tokens": 100
        }
        
        print("🔄 测试聊天完成 API...")
        start_time = time.time()
        
        response = requests.post(
            f"{base_url}/v1/chat/completions",
            json=payload,
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            print("✅ 聊天完成 API 正常")
            print(f"响应时间: {time.time() - start_time:.2f} 秒")
            
            if 'choices' in result and len(result['choices']) > 0:
                choice = result['choices'][0]
                if 'message' in choice:
                    message = choice['message']
                    if 'content' in message:
                        print(f"文本响应: {message['content'][:100]}...")
                    if 'audio' in message:
                        print("✅ 音频响应已生成")
            return True
        else:
            print(f"❌ 聊天完成 API 失败: {response.status_code}")
            print(f"错误信息: {response.text}")
            return False
    except Exception as e:
        print(f"❌ 聊天完成 API 错误: {e}")
        return False

def test_audio_speech(base_url, model):
    """测试音频语音 API"""
    try:
        payload = {
            "model": model,
            "voice": "en_woman",
            "input": "Hello, this is a test of the audio speech API.",
            "response_format": "pcm"
        }
        
        print("🔄 测试音频语音 API...")
        start_time = time.time()
        
        response = requests.post(
            f"{base_url}/v1/audio/speech",
            json=payload,
            timeout=30
        )
        
        if response.status_code == 200:
            print("✅ 音频语音 API 正常")
            print(f"响应时间: {time.time() - start_time:.2f} 秒")
            print(f"音频数据大小: {len(response.content)} 字节")
            return True
        else:
            print(f"❌ 音频语音 API 失败: {response.status_code}")
            print(f"错误信息: {response.text}")
            return False
    except Exception as e:
        print(f"❌ 音频语音 API 错误: {e}")
        return False

def main():
    parser = argparse.ArgumentParser(description='测试 Higgs Audio API')
    parser.add_argument('--base-url', type=str, default='http://localhost:8000', help='API 基础 URL')
    parser.add_argument('--model', type=str, default='higgs-audio-v2-generation-3B-base', help='模型名称')
    
    args = parser.parse_args()
    
    print(f"🧪 测试 Higgs Audio API")
    print(f"基础 URL: {args.base_url}")
    print(f"模型: {args.model}")
    print("-" * 50)
    
    # 测试各个 API
    tests = [
        ("模型列表", lambda: test_models_api(args.base_url)),
        ("聊天完成", lambda: test_chat_completion(args.base_url, args.model)),
        ("音频语音", lambda: test_audio_speech(args.base_url, args.model))
    ]
    
    results = []
    for test_name, test_func in tests:
        print(f"\n📋 测试: {test_name}")
        result = test_func()
        results.append((test_name, result))
    
    # 输出测试结果
    print("\n" + "=" * 50)
    print("📊 测试结果汇总:")
    for test_name, result in results:
        status = "✅ 通过" if result else "❌ 失败"
        print(f"  {test_name}: {status}")
    
    all_passed = all(result for _, result in results)
    if all_passed:
        print("\n🎉 所有测试通过！Higgs Audio API 运行正常")
    else:
        print("\n⚠️  部分测试失败，请检查服务器状态")

if __name__ == "__main__":
    main()
