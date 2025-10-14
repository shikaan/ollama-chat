#!/usr/bin/env python3
"""
Higgs Audio 服务启动脚本
用于启动 OpenAI 兼容的 API 服务器
"""

import subprocess
import sys
import os
import argparse
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description='启动 Higgs Audio API 服务器')
    parser.add_argument('--port', type=int, default=8000, help='服务器端口 (默认: 8000)')
    parser.add_argument('--gpu-memory', type=float, default=0.8, help='GPU 内存使用率 (默认: 0.8)')
    parser.add_argument('--model', type=str, default="bosonai/higgs-audio-v2-generation-3B-base", help='模型名称')
    parser.add_argument('--audio-tokenizer', type=str, default="bosonai/higgs-audio-v2-tokenizer", help='音频分词器')
    parser.add_argument('--max-model-len', type=int, default=8192, help='最大模型长度')
    
    args = parser.parse_args()
    
    # 检查 Docker 是否可用
    try:
        subprocess.run(['docker', '--version'], check=True, capture_output=True)
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("错误: 未找到 Docker，请先安装 Docker")
        sys.exit(1)
    
    # 构建 Docker 命令
    docker_cmd = [
        'docker', 'run', '--gpus', 'all', '--ipc=host', '--shm-size=20gb', '--network=host',
        'bosonai/higgs-audio-vllm:latest',
        f'--served-model-name={args.model}',
        f'--model={args.model}',
        f'--audio-tokenizer-type={args.audio_tokenizer}',
        '--limit-mm-per-prompt', 'audio=50',
        f'--max-model-len={args.max_model_len}',
        f'--port={args.port}',
        f'--gpu-memory-utilization={args.gpu_memory}',
        '--disable-mm-preprocessor-cache'
    ]
    
    print(f"启动 Higgs Audio 服务器...")
    print(f"端口: {args.port}")
    print(f"模型: {args.model}")
    print(f"GPU 内存使用率: {args.gpu_memory}")
    print(f"命令: {' '.join(docker_cmd)}")
    print("\n按 Ctrl+C 停止服务器")
    
    try:
        subprocess.run(docker_cmd, check=True)
    except KeyboardInterrupt:
        print("\n服务器已停止")
    except subprocess.CalledProcessError as e:
        print(f"启动服务器失败: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
