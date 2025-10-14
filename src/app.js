const LOCAL_OLLAMA = 'http://127.0.0.1:11434';
const HISTORY_LENGTH = 100;
// prevent overdrawing while streaming the content - 增加节流时间减少闪烁
const throttledDrawFeed = throttle(drawFeed, 300);
// 流式更新当前消息内容，避免重绘整个feed
const throttledUpdateStreamingMessage = throttle(updateStreamingMessage, 100); 

const state = {
  model: null,
  models: [],
  messages: [],
  compactMode: false,
  connectionStatus: 'connecting',
  currentStreamingMessage: null
}

const $body = document.body;
let $chat;
let $feed;
let $prompt;
let $submit;
let $models;
let $compactMode;
let $connectionStatus;
let $statusText;

window.addEventListener('DOMContentLoaded', () => {
  $chat = document.getElementById('chat');
  $feed = document.getElementById('feed');
  $prompt = document.getElementById('prompt');
  $submit = $chat.querySelector('[type="submit"]');
  $models = document.getElementById('models');
  $compactMode = document.getElementById('compact-mode');
  $connectionStatus = document.getElementById('connection-status');
  $statusText = document.getElementById('status-text');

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

  // 紧凑模式切换
  $compactMode.addEventListener('change', (e) => {
    state.compactMode = e.target.checked;
    $body.classList.toggle('compact-mode', state.compactMode);
    drawFeed();
  })

  getModels();
  updateConnectionStatus();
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

  if (state.messages.length === 0) {
    return;
  }

  // 按日期分组消息
  const groupedMessages = groupMessagesByDate(state.messages);
  
  for (const [dateKey, messages] of Object.entries(groupedMessages)) {
    // 创建消息组
    const $group = document.createElement('div');
    $group.classList.add('message-group');
    
    // 创建组头部
    const $groupHeader = document.createElement('div');
    $groupHeader.classList.add('message-group-header');
    
    const $groupTitle = document.createElement('span');
    $groupTitle.classList.add('message-group-title');
    $groupTitle.textContent = getDateGroupTitle(dateKey);
    
    const $groupCount = document.createElement('span');
    $groupCount.classList.add('message-group-count');
    $groupCount.textContent = `${messages.length} 条消息`;
    
    $groupHeader.appendChild($groupTitle);
    $groupHeader.appendChild($groupCount);
    $group.appendChild($groupHeader);
    
    // 添加消息到组
    for (const message of messages) {
      const $message = createMessageElement(message);
      $group.appendChild($message);
    }
    
    $feed.appendChild($group);
  }
  
  // 滚动到底部
  scrollToBottom();
}

// 创建消息元素
function createMessageElement(message, isStreaming = false) {
  const $message = document.createElement('div');
  $message.classList.add("message");
  $message.classList.add(message.role == "user" ? "message__user" : "message__assistant");
  
  if (state.compactMode) {
    $message.classList.add('compact');
  }
  
  if (isStreaming) {
    $message.classList.add('streaming');
  }
  
  // 创建头像
  const $avatar = document.createElement('div');
  $avatar.classList.add('message__avatar');
  $avatar.innerHTML = message.role == "user" ? "👤" : "🤖";
  
  // 创建消息气泡容器
  const $bubble = document.createElement('div');
  $bubble.classList.add('message__bubble');
  
  // 创建消息头部（标题和时间戳）
  const $header = document.createElement('div');
  $header.classList.add('message__header');
  
  const $title = document.createElement('span');
  $title.innerHTML = message.role == "user" ? "You" : `Assistant <i>(${message.model || 'Unknown'})</i>`;
  
  const $timestamp = document.createElement('span');
  $timestamp.classList.add('message__timestamp');
  $timestamp.textContent = formatTimestamp(message.timestamp || Date.now());
  
  $header.appendChild($title);
  $header.appendChild($timestamp);
  
  // 创建消息内容
  const $content = document.createElement('div');
  $content.classList.add('message__content');
  $content.innerHTML = marked.parse(message.content, { gfm: false });
  
  // 创建操作按钮
  const $actions = document.createElement('div');
  $actions.classList.add('message-actions');
  
  const $copyBtn = document.createElement('button');
  $copyBtn.classList.add('message-action');
  $copyBtn.title = '复制消息';
  $copyBtn.innerHTML = '📋';
  $copyBtn.onclick = () => copyMessage(message.content);
  
  const $regenerateBtn = document.createElement('button');
  $regenerateBtn.classList.add('message-action');
  $regenerateBtn.title = '重新生成';
  $regenerateBtn.innerHTML = '🔄';
  $regenerateBtn.onclick = () => regenerateMessage(message);
  
  $actions.appendChild($copyBtn);
  $actions.appendChild($regenerateBtn);
  
  // 组装消息
  $bubble.appendChild($header);
  $bubble.appendChild($content);
  $bubble.appendChild($actions);
  $message.appendChild($avatar);
  $message.appendChild($bubble);
  
  return $message;
}

// 格式化时间戳
function formatTimestamp(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;
  
  // 如果是今天
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  
  // 如果是昨天
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return '昨天 ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  
  // 其他情况显示日期
  return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// 滚动到底部
function scrollToBottom() {
  $feed.scrollTop = $feed.scrollHeight;
}

// 更新正在流式输入的消息内容
function updateStreamingMessage() {
  if (!state.currentStreamingMessage) return;
  
  // 找到当前正在流式输入的消息元素
  const $streamingMessage = document.querySelector('.message.streaming');
  if ($streamingMessage) {
    const $content = $streamingMessage.querySelector('.message__content');
    if ($content) {
      // 只更新内容，不重新解析整个消息
      $content.innerHTML = marked.parse(state.currentStreamingMessage.content, { gfm: false });
      scrollToBottom();
    }
  }
}

// 显示打字指示器
function showTypingIndicator() {
  const $message = document.createElement('div');
  $message.classList.add("message", "message__assistant");
  $message.id = 'typing-indicator';
  
  const $avatar = document.createElement('div');
  $avatar.classList.add('message__avatar');
  $avatar.innerHTML = "🤖";
  
  const $bubble = document.createElement('div');
  $bubble.classList.add('message__bubble');
  
  const $header = document.createElement('div');
  $header.classList.add('message__header');
  $header.innerHTML = '<span>Assistant <i>(正在思考...)</i></span>';
  
  const $content = document.createElement('div');
  $content.classList.add('message__content');
  $content.innerHTML = '<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  
  $bubble.appendChild($header);
  $bubble.appendChild($content);
  $message.appendChild($avatar);
  $message.appendChild($bubble);
  $feed.appendChild($message);
  
  scrollToBottom();
}

// 隐藏打字指示器
function hideTypingIndicator() {
  const $indicator = document.getElementById('typing-indicator');
  if ($indicator) {
    $indicator.remove();
  }
}

// 按日期分组消息
function groupMessagesByDate(messages) {
  const groups = {};
  
  for (const message of messages) {
    const date = new Date(message.timestamp || Date.now());
    const dateKey = date.toDateString();
    
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(message);
  }
  
  return groups;
}

// 获取日期组标题
function getDateGroupTitle(dateKey) {
  const date = new Date(dateKey);
  const now = new Date();
  const today = now.toDateString();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toDateString();
  
  if (dateKey === today) {
    return '📅 今天';
  } else if (dateKey === yesterday) {
    return '📅 昨天';
  } else {
    return `📅 ${date.toLocaleDateString()}`;
  }
}

// 复制消息
function copyMessage(content) {
  navigator.clipboard.writeText(content).then(() => {
    // 可以添加复制成功的提示
    console.log('消息已复制到剪贴板');
  }).catch(err => {
    console.error('复制失败:', err);
  });
}

// 重新生成消息
function regenerateMessage(message) {
  if (message.role === 'assistant') {
    // 找到对应的用户消息
    const messageIndex = state.messages.indexOf(message);
    if (messageIndex > 0) {
      const userMessage = state.messages[messageIndex - 1];
      if (userMessage.role === 'user') {
        // 删除当前AI回复
        state.messages.splice(messageIndex, 1);
        // 重新提交用户消息
        $prompt.value = userMessage.content;
        submit();
      }
    }
  }
}

// 切换可折叠区域
function toggleCollapsible(sectionId) {
  const $section = document.getElementById(sectionId);
  $section.classList.toggle('collapsed');
}

// 更新连接状态
function updateConnectionStatus() {
  const statusMap = {
    'connected': { text: '已连接', class: '' },
    'connecting': { text: '连接中...', class: 'connecting' },
    'error': { text: '连接失败', class: 'error' }
  };
  
  const status = statusMap[state.connectionStatus] || statusMap['connecting'];
  $statusText.textContent = status.text;
  $connectionStatus.className = `status-dot ${status.class}`;
}

// 检查连接状态
async function checkConnection() {
  try {
    const response = await fetch(LOCAL_OLLAMA + '/api/tags', { 
      method: 'HEAD',
      timeout: 3000 
    });
    state.connectionStatus = response.ok ? 'connected' : 'error';
  } catch (error) {
    state.connectionStatus = 'error';
  }
  updateConnectionStatus();
}

// Clears the chatbox
function clearPrompt() {
  $prompt.value = '';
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
    content: data.get('prompt'),
    timestamp: Date.now()
  }

  state.messages.push(message);
  if (state.messages.length > HISTORY_LENGTH) {
    state.messages.shift()
  }

  drawFeed();
  clearPrompt();
  setLoading(true);
  
  // 显示打字指示器
  showTypingIndicator();

  try {
    const res = await fetch(LOCAL_OLLAMA + `/api/chat`, {
      method: 'POST',
      body: JSON.stringify({
        model: state.model,
        messages: state.messages,
        stream: true
      })
    })

    const reader = res.body.getReader();
    const responseMessage = { 
      role: 'assistant', 
      content: '', 
      model: state.model,
      timestamp: Date.now()
    }
    state.messages.push(responseMessage)
    state.currentStreamingMessage = responseMessage;

    // 隐藏打字指示器并创建流式消息元素
    hideTypingIndicator();
    
    // 创建流式消息元素
    const $streamingMessage = createMessageElement(responseMessage, true);
    const $lastGroup = $feed.querySelector('.message-group:last-child');
    if ($lastGroup) {
      $lastGroup.appendChild($streamingMessage);
    } else {
      // 如果没有消息组，创建一个新的
      const $group = document.createElement('div');
      $group.classList.add('message-group');
      $group.appendChild($streamingMessage);
      $feed.appendChild($group);
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = JSON.parse(new TextDecoder('utf-8').decode(value));
      responseMessage.content += chunk.message.content;
      // 使用新的流式更新函数，只更新当前消息内容
      throttledUpdateStreamingMessage();
    }
    
    // 流式输入完成，移除streaming标记
    state.currentStreamingMessage = null;
    const $streamingElement = document.querySelector('.message.streaming');
    if ($streamingElement) {
      $streamingElement.classList.remove('streaming');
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

// Retrieves a list of locally isntalled models and updates the state
async function getModels() {
  setLoading(true)
  try {
    const res = await fetch(LOCAL_OLLAMA + `/api/tags`);
    if (res.ok) {
      const body = await res.json();
      state.models = body.models.map(m => m.name);
      state.model = state.model ?? state.models[0];
      state.connectionStatus = 'connected';
      drawModelPicker();
    } else {
      state.connectionStatus = 'error';
    }
  } catch (error) {
    state.connectionStatus = 'error';
    console.error('Failed to fetch models:', error);
  } finally {
    updateConnectionStatus();
    setLoading(false)
  }
}
