import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
	const provider = new OllamaChatProvider(context.extensionUri);

	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(OllamaChatProvider.viewType, provider));
	console.log('activated');
}

export function deactivate() {}

class OllamaChatProvider implements vscode.WebviewViewProvider {

	public static readonly viewType = 'ollama-chat.chat';

	private view?: vscode.WebviewView;

	constructor(
		private readonly extensionUri: vscode.Uri,
	) { }

	public resolveWebviewView(
		webviewView: vscode.WebviewView,
	) {
		this.view = webviewView;

		webviewView.webview.options = {
			enableScripts: true,
			localResourceRoots: [
				this.extensionUri
			]
		};

		webviewView.webview.html = this.makeHTML(webviewView.webview)
	}

	private makeHTML(webview: vscode.Webview) {
		const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'src', 'app.js'));
		const markedUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'src', 'marked.js'));
		const resetUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'src', 'reset.css'));
		const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'src', 'style.css'));

		return `<!DOCTYPE html>
			<html lang="en">
			<head>
				<meta charset="UTF-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				
				<link href="${resetUri}" rel="stylesheet">
				<link href="${styleUri}" rel="stylesheet">
				<title>Ollama Chat</title>
			</head>
			<body>
				<!-- 头部控制区域 - 极简版本 -->
				<div class="chat-header">
					<div class="header-left">
						<span style="font-weight: 500; font-size: 0.9em;">🤖 Chat</span>
					</div>
					<div class="header-right">
						<div class="status-indicator">
							<div class="status-dot" id="connection-status"></div>
							<span id="status-text">连接中</span>
						</div>
					</div>
				</div>

				<!-- 可折叠的模型选择区域 - 极简版本 -->
				<div class="collapsible-section" id="model-section">
					<div class="collapsible-header" onclick="toggleCollapsible('model-section')">
						<div class="collapsible-title">
							<span>⚙️</span>
							<span>模型</span>
						</div>
						<div class="collapsible-icon">▼</div>
					</div>
					<div class="collapsible-content">
						<div class="collapsible-content-inner">
							<select id="models" name="model">
								<option>选择模型...</option>
							</select>
						</div>
					</div>
				</div>

				<!-- 聊天消息区域 - 极简版本 -->
				<section id="feed">
					<div class="message-group">
						<div class="message-group-header">
							<span class="message-group-title">今天</span>
							<span class="message-group-count">1</span>
						</div>
						<div class="message message__assistant">
							<div class="message__avatar">🤖</div>
							<div class="message__bubble">
								<div class="message__header">
									<span>Assistant</span>
									<span class="message__timestamp">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
								</div>
								<div class="message__content">
									<p>Hello! I'm your privacy-friendly assistant. How can I help you today?</p>
								</div>
								<div class="message-actions">
									<button class="message-action" title="复制" onclick="copyMessage(this)">📋</button>
									<button class="message-action" title="重新生成" onclick="regenerateMessage(this)">🔄</button>
								</div>
							</div>
						</div>
					</div>
				</section>
				
				<!-- 底部输入区域 - 极简版本 -->
				<div class="chat-footer">
					<form id="chat">
						<textarea placeholder="输入消息..." id="prompt" name="prompt"></textarea>
						<button type="submit">发送</button>
					</form>
				</div>

				<script src="${markedUri}"></script>
				<script src="${scriptUri}"></script>
			</body>
			</html>`;
	}
}
