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

	// 获取配置
	private getConfig() {
		const config = vscode.workspace.getConfiguration('ollama-chat');
		return {
			serverUrl: config.get<string>('serverUrl') || 'http://127.0.0.1:11434',
			defaultModel: config.get<string>('defaultModel') || '',
			enableLLMStudio: config.get<boolean>('enableLLMStudio') || false,
			llmStudioUrl: config.get<string>('llmStudioUrl') || 'http://127.0.0.1:8000'
		};
	}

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
		
		// 获取配置并传递给前端
		const config = this.getConfig();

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
				<section id="feed">
					<h3>你好，开发者！👋</h3>
					<p>我是你的本地 AI 编程助手，随时准备回答你的编程问题！💻</p>
					<p>我支持 Ollama 和 Higgs Audio，所有对话数据都保留在你的本地，完全私密安全！🔒</p>
					<p>开始我们的编程之旅吧！🚀</p>
				</section>
				
				<form id="chat">
					<textarea placeholder="在这里输入你的问题..." id="prompt" name="prompt"></textarea>
					<div style="display: flex; gap: 8px; margin-top: 8px;">
						<button type="submit">发送</button>
						<button type="button" id="clear-chat">清空聊天</button>
					</div>
					<div style="margin-top: 8px;">
						<select id="service" name="service" style="margin-right: 8px;">
							<option value="ollama">Ollama</option>
							<option value="llmstudio">LLM-Studio</option>
						</select>
						<select id="models" name="model">
							<option> 选择模型 </option>
						</select>
					</div>
				</form>    

				<script>
					// 将配置传递给前端
					window.extensionConfig = ${JSON.stringify(config)};
				</script>
				<script src="${markedUri}"></script>
				<script src="${scriptUri}"></script>
			</body>
			</html>`;
	}
}
