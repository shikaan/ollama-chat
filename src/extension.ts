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
				<section id="feed">
					<h3>你好，开发者！👋</h3>
					<p>我是你的本地 AI 编程助手，随时准备回答你的编程问题！💻</p>
					<p>我基于 Ollama 运行，所有对话数据都保留在你的本地，完全私密安全！🔒</p>
					<p>开始我们的编程之旅吧！🚀</p>
				</section>
				
				<form id="chat">
					<textarea placeholder="在这里输入你的问题..." id="prompt" name="prompt"></textarea>
					<div style="display: flex; gap: 8px; margin-top: 8px;">
						<button type="submit">发送</button>
						<button type="button" id="clear-chat">清空聊天</button>
					</div>
					<select id="models" name="model" style="margin-top: 8px;">
						<option> 选择模型 </option>
					</select>
				</form>    

				<script src="${markedUri}"></script>
				<script src="${scriptUri}"></script>
			</body>
			</html>`;
	}
}
