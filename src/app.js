// 从扩展配置中获取设置
const config = window.extensionConfig || {
  serverUrl: 'http://127.0.0.1:11434',
  defaultModel: '',
  enableLLMStudio: false,
  llmStudioUrl: 'http://127.0.0.1:8000'
};

const HISTORY_LENGTH = 100;
// prevent overdrawing while streaming the content
const throttledDrawFeed = throttle(drawFeed, 120); 

const state = {
  model: config.defaultModel || null,
  models: [],
  messages: [],
  config: config,
  currentService: 'ollama'
}

const $body = document.body;
let $chat;
let $feed;
let $prompt;
let $submit;
let $models;
let $service;

window.addEventListener('DOMContentLoaded', () => {
  $chat = document.getElementById('chat');
  $feed = document.getElementById('feed');
  $prompt = document.getElementById('prompt');
  $submit = $chat.querySelector('[type="submit"]');
  $models = document.getElementById('models');
  $service = document.getElementById('service');
  const $clearButton = document.getElementById('clear-chat');

  // Submit with Ctrl/Cmd+Enter
  $body.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void submit();
    }
  })

  $chat.addEventListener('submit', async (event) => {
    event.preventDefault();
    await submit();
  })

  $models.addEventListener('change', (e) => {
    state.model = e.target.value;
  })

  // 服务选择器事件
  $service.addEventListener('change', (e) => {
    state.currentService = e.target.value;
    updateServiceInfo();
    getModels();
  })

  // 清空聊天功能
  $clearButton.addEventListener('click', () => {
    clearChat();
  })

  // 初始化
  state.currentService = 'ollama';
  updateServiceInfo();
  getModels();
})

// Let a function run at most once every `limit` ms
function throttle(func, limit) {
  let lastFunc;
  let lastRan;
  return function () {
    const context = this;
    const args = arguments;
    if (!lastRan) {
      func.apply(context, args);
      lastRan = Date.now();
    } else {
      clearTimeout(lastFunc);
      lastFunc = setTimeout(function () {
        if ((Date.now() - lastRan) >= limit) {
          // Only execute the function if enough time has passed since it was last run
          func.apply(context, args);
          lastRan = Date.now();
        }
      }, limit - (Date.now() - lastRan));
    }
  };
}

// Draws the chat feed reading from the state
function drawFeed() {
  $feed.innerHTML = '';

  for (const message of state.messages) {
    const $message = document.createElement('div');
    $message.classList.add("message");
    $message.classList.add(message.role == "user" ? "message__user" : "message__assistant")
    const $title = document.createElement('h4');
    $title.innerHTML = message.role == "user" ? "You" : `🤖 Assistant <i>(${message.model})</i>`;
    const $body = document.createElement('p')
    $body.innerHTML = marked.parse(message.content, { gfm: false });
    $message.appendChild($title)
    $message.appendChild($body);
    
    // 如果是 Higgs Audio 响应且有音频数据，添加播放按钮
    if (message.role === 'assistant' && message.audioData && state.currentService === 'llmstudio') {
      const $audioControls = document.createElement('div');
      $audioControls.style.marginTop = '8px';
      
      const $playButton = document.createElement('button');
      $playButton.textContent = '🔊 播放音频';
      $playButton.style.padding = '4px 8px';
      $playButton.style.fontSize = '12px';
      $playButton.style.borderRadius = '4px';
      $playButton.style.border = '1px solid var(--vscode-button-border)';
      $playButton.style.backgroundColor = 'var(--vscode-button-background)';
      $playButton.style.color = 'var(--vscode-button-foreground)';
      $playButton.style.cursor = 'pointer';
      
      $playButton.addEventListener('click', () => {
        playCompleteAudio(message.audioData);
      });
      
      $audioControls.appendChild($playButton);
      $message.appendChild($audioControls);
    }
    
    $feed.appendChild($message)
  }
}

// Clears the chatbox
function clearPrompt() {
  $prompt.value = '';
}

// Clears the entire chat history
function clearChat() {
  if (confirm('确定要清空所有聊天记录吗？')) {
    state.messages = [];
    drawFeed();
    // 重新显示欢迎消息
    $feed.innerHTML = `
      <h3>🤖 AI 编程助手</h3>
      <p>我是你的智能编程伙伴，支持文本对话和音频生成！</p>
      <div id="service-info" style="display: none; background: var(--vscode-input-background); padding: 12px; border-radius: 6px; margin: 8px 0;">
        <h4>🎯 服务说明</h4>
        <div id="ollama-info">
          <p><strong>Ollama:</strong> 本地文本对话，快速响应</p>
        </div>
        <div id="llmstudio-info" style="display: none;">
          <p><strong>Higgs Audio:</strong> 音频生成模型，支持：</p>
          <ul style="margin: 8px 0; padding-left: 20px;">
            <li>🎵 文本转语音 (TTS)</li>
            <li>🎤 语音克隆</li>
            <li>👥 多说话人对话</li>
            <li>🧠 智能语音选择</li>
          </ul>
          <p style="color: var(--vscode-textLink-foreground); font-size: 12px;">
            💡 提示：需要先启动 Higgs Audio 服务器才能使用
          </p>
        </div>
      </div>
    `;
    updateServiceInfo();
  }
}

// 更新服务信息显示
function updateServiceInfo() {
  const serviceInfo = document.getElementById('service-info');
  const ollamaInfo = document.getElementById('ollama-info');
  const llmstudioInfo = document.getElementById('llmstudio-info');
  
  if (serviceInfo) {
    serviceInfo.style.display = 'block';
    
    if (state.currentService === 'ollama') {
      if (ollamaInfo) ollamaInfo.style.display = 'block';
      if (llmstudioInfo) llmstudioInfo.style.display = 'none';
    } else if (state.currentService === 'llmstudio') {
      if (ollamaInfo) ollamaInfo.style.display = 'none';
      if (llmstudioInfo) llmstudioInfo.style.display = 'block';
      
      // 检查 Higgs Audio 服务状态
      checkHiggsAudioStatus();
    }
  }
}

// 检查 Higgs Audio 服务状态
async function checkHiggsAudioStatus() {
  try {
    const response = await fetch(state.config.llmStudioUrl + '/v1/models', {
      method: 'GET',
      timeout: 3000
    });
    
    if (response.ok) {
      updateServiceStatus('llmstudio', 'connected', '✅ 服务已连接');
    } else {
      updateServiceStatus('llmstudio', 'error', '❌ 服务连接失败');
    }
  } catch (error) {
    updateServiceStatus('llmstudio', 'error', '❌ 服务未启动');
  }
}

// 更新服务状态显示
function updateServiceStatus(service, status, message) {
  const serviceInfo = document.getElementById('service-info');
  if (!serviceInfo) return;
  
  // 移除现有的状态指示器
  const existingStatus = serviceInfo.querySelector('.service-status');
  if (existingStatus) {
    existingStatus.remove();
  }
  
  // 添加新的状态指示器
  const statusDiv = document.createElement('div');
  statusDiv.className = 'service-status';
  statusDiv.style.cssText = `
    margin-top: 8px;
    padding: 6px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
    ${status === 'connected' ? 
      'background: var(--vscode-testing-iconPassed); color: var(--vscode-editor-foreground);' :
      'background: var(--vscode-testing-iconFailed); color: var(--vscode-editor-foreground);'
    }
  `;
  statusDiv.textContent = message;
  
  serviceInfo.appendChild(statusDiv);
}

// Starts/stops the loading state
function setLoading(value = true) {
  if (value) {
    $prompt.setAttribute('disabled', true)
    $prompt.value = 'Loading...'
    $submit.setAttribute('disabled', true)
  } else {
    $prompt.removeAttribute('disabled')
    $submit.removeAttribute('disabled')
    $prompt.value = ''
    $prompt.focus();
  }
}

// Calls local Ollama and submits the message currently in the chatbox
async function submit() {
  const data = new FormData($chat);

  const message = {
    role: "user",
    content: data.get('prompt')
  }

  state.messages.push(message);
  if (state.messages.length > HISTORY_LENGTH) {
    state.messages.shift()
  }

  drawFeed();
  clearPrompt();
  setLoading(true);

  try {
    const apiUrl = getApiUrl();
    const requestBody = getRequestBody();
    
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    })

    const reader = res.body.getReader();
    const responseMessage = { role: 'assistant', content: '', model: state.model }
    state.messages.push(responseMessage)

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = JSON.parse(new TextDecoder('utf-8').decode(value));
      
      if (state.currentService === 'llmstudio') {
        // Higgs Audio 响应处理
        if (chunk.choices && chunk.choices[0] && chunk.choices[0].delta) {
          const delta = chunk.choices[0].delta;
          if (delta.content) {
            responseMessage.content += delta.content;
          }
          if (delta.audio && delta.audio.data) {
            // 处理音频数据
            handleAudioChunk(delta.audio.data);
          }
        }
      } else {
        // Ollama 响应处理
        responseMessage.content += chunk.message.content;
      }
      
      throttledDrawFeed();
    }
  } finally {
    setLoading(false);
  }
}

// Draws the model picker with models from the state
function drawModelPicker() {
  $models.innerHTML = '';

  for (const model of state.models) {
    const $opt = document.createElement('option');
    $opt.innerText = model;
    $opt.value = model;
    $models.appendChild($opt);
  }
}

// 获取 API URL
function getApiUrl() {
  if (state.currentService === 'ollama') {
    return state.config.serverUrl + `/api/chat`;
  } else if (state.currentService === 'llmstudio') {
    return state.config.llmStudioUrl + `/v1/chat/completions`;
  }
  return state.config.serverUrl + `/api/chat`;
}

// 获取请求体
function getRequestBody() {
  if (state.currentService === 'ollama') {
    return {
      model: state.model,
      messages: state.messages,
      stream: true
    };
  } else if (state.currentService === 'llmstudio') {
    // Higgs Audio 使用 OpenAI 兼容的 API
    return {
      model: state.model,
      messages: state.messages,
      stream: true,
      modalities: ["text", "audio"],
      temperature: 0.7,
      top_p: 0.95,
      extra_body: { top_k: 50 },
      stop: ["<|eot_id|>", "<|end_of_text|>", "<|audio_eos|>"]
    };
  }
  return {
    model: state.model,
    messages: state.messages,
    stream: true
  };
}

// Retrieves a list of locally isntalled models and updates the state
async function getModels() {
  setLoading(true)
  
  let apiUrl;
  if (state.currentService === 'ollama') {
    apiUrl = state.config.serverUrl + `/api/tags`;
  } else if (state.currentService === 'llmstudio') {
    apiUrl = state.config.llmStudioUrl + `/v1/models`;
  } else {
    apiUrl = state.config.serverUrl + `/api/tags`;
  }
  
  try {
    const res = await fetch(apiUrl);
    const body = await res.json();
    
    if (state.currentService === 'ollama') {
      state.models = body.models.map(m => m.name);
    } else if (state.currentService === 'llmstudio') {
      state.models = body.data.map(m => m.id);
    }
    
    state.model = state.model ?? state.models[0];
    drawModelPicker();
  } catch (error) {
    console.error('获取模型列表失败:', error);
    state.models = [];
  }
  
  setLoading(false)
}

// 音频处理相关变量
let audioBuffer = [];
let audioContext = null;
let audioSource = null;

// 初始化音频上下文
function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

// 处理音频数据块
function handleAudioChunk(audioDataBase64) {
  try {
    // 解码 base64 音频数据
    const audioData = atob(audioDataBase64);
    const audioArray = new Uint8Array(audioData.length);
    for (let i = 0; i < audioData.length; i++) {
      audioArray[i] = audioData.charCodeAt(i);
    }
    
    // 将音频数据添加到缓冲区
    audioBuffer.push(audioArray);
    
    // 如果缓冲区足够大，播放音频
    if (audioBuffer.length >= 5) { // 每5个块播放一次
      playAudioBuffer();
    }
  } catch (error) {
    console.error('处理音频数据失败:', error);
  }
}

// 播放音频缓冲区
function playAudioBuffer() {
  if (audioBuffer.length === 0) return;
  
  try {
    const context = initAudioContext();
    
    // 合并所有音频数据
    const totalLength = audioBuffer.reduce((sum, chunk) => sum + chunk.length, 0);
    const combinedBuffer = new Uint8Array(totalLength);
    let offset = 0;
    
    for (const chunk of audioBuffer) {
      combinedBuffer.set(chunk, offset);
      offset += chunk.length;
    }
    
    // 清空缓冲区
    audioBuffer = [];
    
    // 将 PCM 数据转换为 AudioBuffer
    const audioBufferObj = context.createBuffer(1, combinedBuffer.length / 2, 24000); // 24kHz 采样率
    const channelData = audioBufferObj.getChannelData(0);
    
    // 将 16-bit PCM 数据转换为浮点数
    for (let i = 0; i < combinedBuffer.length; i += 2) {
      const sample = (combinedBuffer[i] | (combinedBuffer[i + 1] << 8));
      channelData[i / 2] = sample < 32768 ? sample / 32768 : (sample - 65536) / 32768;
    }
    
    // 播放音频
    const source = context.createBufferSource();
    source.buffer = audioBufferObj;
    source.connect(context.destination);
    source.start();
    
  } catch (error) {
    console.error('播放音频失败:', error);
  }
}

// 播放完整的音频响应
function playCompleteAudio(audioDataBase64) {
  try {
    const context = initAudioContext();
    
    // 解码 base64 音频数据
    const audioData = atob(audioDataBase64);
    const audioArray = new Uint8Array(audioData.length);
    for (let i = 0; i < audioData.length; i++) {
      audioArray[i] = audioData.charCodeAt(i);
    }
    
    // 将 PCM 数据转换为 AudioBuffer
    const audioBufferObj = context.createBuffer(1, audioArray.length / 2, 24000);
    const channelData = audioBufferObj.getChannelData(0);
    
    // 将 16-bit PCM 数据转换为浮点数
    for (let i = 0; i < audioArray.length; i += 2) {
      const sample = (audioArray[i] | (audioArray[i + 1] << 8));
      channelData[i / 2] = sample < 32768 ? sample / 32768 : (sample - 65536) / 32768;
    }
    
    // 播放音频
    const source = context.createBufferSource();
    source.buffer = audioBufferObj;
    source.connect(context.destination);
    source.start();
    
  } catch (error) {
    console.error('播放完整音频失败:', error);
  }
}
