# Higgs Audio 集成指南

本指南将帮助你设置和使用 Higgs Audio 与 VSCode 插件的集成。

## 概述

Higgs Audio 是一个强大的音频生成模型，支持：
- 文本转语音 (TTS)
- 语音克隆
- 多说话人对话
- 智能语音选择

## 前置要求

### 1. 硬件要求
- NVIDIA GPU (推荐 24GB+ 显存)
- 足够的系统内存 (推荐 32GB+)

### 2. 软件要求
- Docker
- NVIDIA Container Toolkit
- VSCode 插件已安装

## 安装和设置

### 1. 启动 Higgs Audio 服务器

使用提供的脚本启动服务器：

```bash
# 基本启动
python scripts/start-higgs-audio.py

# 自定义端口和 GPU 内存使用率
python scripts/start-higgs-audio.py --port 8001 --gpu-memory 0.9
```

### 2. 测试连接

启动服务器后，测试 API 连接：

```bash
python scripts/test-higgs-audio.py
```

### 3. 配置 VSCode 插件

在 VSCode 设置中配置 Higgs Audio：

1. 打开 VSCode 设置 (`Ctrl+,`)
2. 搜索 "Ollama Chat"
3. 配置以下选项：
   - `ollama-chat.enableLLMStudio`: `true`
   - `ollama-chat.llmStudioUrl`: `http://127.0.0.1:8000`

## 使用方法

### 1. 选择服务

在聊天界面中：
1. 选择 "LLM-Studio" 作为服务
2. 选择可用的模型

### 2. 基本对话

输入文本消息，Higgs Audio 将：
- 生成文本响应
- 同时生成对应的音频

### 3. 音频播放

- 音频会自动流式播放
- 也可以点击 "🔊 播放音频" 按钮重新播放

## 功能特性

### 1. 智能语音
不指定特定声音时，模型会根据文本内容自动选择合适的语音。

### 2. 语音克隆
可以通过上传参考音频来克隆特定声音。

### 3. 多说话人对话
支持生成多说话人的对话音频。

### 4. 流式播放
音频会实时生成和播放，提供更好的用户体验。

## 故障排除

### 1. 服务器启动失败

**问题**: Docker 容器启动失败
**解决方案**:
- 检查 Docker 是否正在运行
- 确认 NVIDIA Container Toolkit 已安装
- 检查 GPU 驱动是否最新

### 2. API 连接失败

**问题**: 无法连接到 Higgs Audio API
**解决方案**:
- 确认服务器正在运行 (`http://localhost:8000`)
- 检查防火墙设置
- 验证端口是否被占用

### 3. 音频播放问题

**问题**: 音频无法播放
**解决方案**:
- 检查浏览器音频权限
- 确认音频上下文已初始化
- 查看浏览器控制台错误信息

### 4. 性能问题

**问题**: 生成速度慢或内存不足
**解决方案**:
- 降低 GPU 内存使用率
- 减少最大模型长度
- 使用更小的模型

## 高级配置

### 1. 自定义模型

```bash
python scripts/start-higgs-audio.py \
  --model "your-custom-model" \
  --audio-tokenizer "your-tokenizer"
```

### 2. 性能优化

```bash
python scripts/start-higgs-audio.py \
  --gpu-memory 0.9 \
  --max-model-len 4096
```

### 3. 多 GPU 支持

```bash
# 使用特定 GPU
CUDA_VISIBLE_DEVICES=0 python scripts/start-higgs-audio.py
```

## API 参考

### 聊天完成 API

```javascript
POST /v1/chat/completions
{
  "model": "higgs-audio-v2-generation-3B-base",
  "messages": [
    {
      "role": "user",
      "content": "Hello, world!"
    }
  ],
  "modalities": ["text", "audio"],
  "temperature": 0.7
}
```

### 音频语音 API

```javascript
POST /v1/audio/speech
{
  "model": "higgs-audio-v2-generation-3B-base",
  "voice": "en_woman",
  "input": "Hello, world!",
  "response_format": "pcm"
}
```

## 支持

如果遇到问题，请：
1. 查看日志文件
2. 检查 GitHub Issues
3. 联系技术支持

## 更新日志

- v1.0.0: 初始集成
- v1.1.0: 添加音频播放功能
- v1.2.0: 支持流式播放
