import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { ThemeManager, ITheme } from './themeManager';

export class ThemeEditorPanel {
    public static currentPanel: ThemeEditorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private readonly _disposables: vscode.Disposable[] = [];

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        private readonly themeManager: ThemeManager,
        private theme: ITheme
    ) {
        this._panel = panel;
        this._extensionUri = extensionUri;

        this._update();
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'save': {
                        const updatedTheme = message.theme;
                        const success = await this.themeManager.saveTheme(updatedTheme);
                        if (success) {
                            vscode.window.showInformationMessage(`Theme "${updatedTheme.name}" saved!`);
                            // Re-load themes to ensure internal state is updated
                            await this.themeManager.loadThemes();
                            // If this was the active theme, the sound paths are now fresh
                            this.theme = this.themeManager.getTheme(updatedTheme.name) || updatedTheme;
                            // Update the tree view to reflect new mappings
                            vscode.commands.executeCommand('soundcode.reloadThemes');
                        } else {
                            vscode.window.showErrorMessage('Failed to save theme.');
                        }
                        return;
                    }
                    case 'pickFile': {
                        if (!this.theme.folderPath) {
                            vscode.window.showErrorMessage('Error: Theme folder path is missing.');
                            return;
                        }

                        const canSelectMany = message.key === 'typing';
                        const fileUris = await vscode.window.showOpenDialog({
                            canSelectMany: canSelectMany,
                            openLabel: 'Select Sound file(s)',
                            filters: { 'Audio': ['wav', 'mp3'] },
                            defaultUri: vscode.Uri.file(this.theme.folderPath)
                        });

                        if (fileUris && fileUris.length > 0) {
                            const fileNames: string[] = [];
                            for (const uri of fileUris) {
                                try {
                                    const fileName = path.basename(uri.fsPath);
                                    const destPath = path.join(this.theme.folderPath, fileName);
                                    
                                    fs.copyFileSync(uri.fsPath, destPath);
                                    fileNames.push(fileName);
                                } catch (err) {
                                    console.error('[SoundCode] File copy error:', err);
                                    vscode.window.showErrorMessage(`Failed to copy file: ${path.basename(uri.fsPath)}`);
                                }
                            }

                            if (fileNames.length > 0) {
                                this._panel.webview.postMessage({ 
                                    command: 'filePicked', 
                                    key: message.key, 
                                    fileNames: fileNames
                                });
                            }
                        }
                        return;
                    }
                }
            },
            null,
            this._disposables
        );
    }

    public static createOrShow(extensionUri: vscode.Uri, themeManager: ThemeManager, theme: ITheme) {
        const column = vscode.window.activeTextEditor ? vscode.window.activeTextEditor.viewColumn : undefined;

        if (ThemeEditorPanel.currentPanel) {
            ThemeEditorPanel.currentPanel._panel.reveal(column);
            ThemeEditorPanel.currentPanel._update(theme);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'themeEditor',
            `Edit Theme: ${theme.name}`,
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [extensionUri]
            }
        );

        ThemeEditorPanel.currentPanel = new ThemeEditorPanel(panel, extensionUri, themeManager, theme);
    }

    private _update(theme?: ITheme) {
        if (theme) this.theme = theme;
        this._panel.webview.html = this._getHtmlForWebview();
    }

    public dispose() {
        ThemeEditorPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) x.dispose();
        }
    }

    private _getHtmlForWebview() {
        const themeJson = JSON.stringify(this.theme);
        const keys = [
            'typing', 'enter', 'spacebar', 'tabOpen', 'tabClose', 
            'tabSwitch', 'tabReplace', 'save', 'explorer', 
            'terminalOpen', 'terminalClose', 'success', 'failure', 'error', 'warning'
        ];

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Theme Editor</title>
    <style>
        body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 20px; }
        .row { display: flex; align-items: center; margin-bottom: 15px; background: var(--vscode-editor-background); padding: 10px; border-radius: 4px; border: 1px solid var(--vscode-widget-border); }
        .label { flex: 1; font-weight: bold; text-transform: capitalize; }
        .value { flex: 2; display: flex; gap: 10px; align-items: center; }
        input[type="text"] { flex: 1; padding: 5px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); }
        button { cursor: pointer; padding: 6px 12px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; border-radius: 2px; }
        button:hover { background: var(--vscode-button-hoverBackground); }
        .save-btn { margin-top: 30px; width: 100%; font-size: 1.1em; background: var(--vscode-statusBarItem-remoteBackground); }
        h2 { border-bottom: 1px solid var(--vscode-widget-border); padding-bottom: 10px; }
        .tip { font-style: italic; color: var(--vscode-descriptionForeground); margin-bottom: 20px; }
    </style>
</head>
<body>
    <h2>Editing Custom Theme: ${this.theme.name}</h2>
    <p class="tip">Note: Typing can be a comma-separated list for randomized sounds.</p>
    
    <div id="form">
        ${keys.map(key => {
            const val = this.theme[key] || '';
            const displayVal = Array.isArray(val) ? val.join(', ') : val;
            return `
            <div class="row">
                <div class="label">${key}</div>
                <div class="value">
                    <input type="text" id="input-${key}" value="${displayVal}" placeholder="filename.wav">
                    <button onclick="pickFile('${key}')">Browse</button>
                </div>
            </div>`;
        }).join('')}
    </div>

    <button class="save-btn" onclick="save()">Save Theme</button>

    <script>
        const vscode = acquireVsCodeApi();
        let theme = ${themeJson};

        function pickFile(key) {
            vscode.postMessage({ command: 'pickFile', key });
        }

        function save() {
            const updatedTheme = { ...theme };
            ${keys.map(key => `
            const rawVal = document.getElementById('input-${key}').value;
            if (rawVal.includes(',')) {
                updatedTheme['${key}'] = rawVal.split(',').map(s => s.trim()).filter(s => s);
            } else {
                updatedTheme['${key}'] = rawVal.trim();
            }
            `).join('')}
            // Ensure folderPath is definitely preserved
            updatedTheme.folderPath = theme.folderPath;
            updatedTheme.isCustom = theme.isCustom;
            
            vscode.postMessage({ command: 'save', theme: updatedTheme });
        }

        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'filePicked') {
                const input = document.getElementById('input-' + message.key);
                if (message.key === 'typing') {
                    const existing = input.value.split(',').map(s => s.trim()).filter(s => s);
                    const newFiles = message.fileNames.filter(f => !existing.includes(f));
                    if (newFiles.length > 0) {
                        input.value = [...existing, ...newFiles].join(', ');
                    }
                } else {
                    input.value = message.fileNames[0];
                }
            }
        });
    </script>
</body>
</html>`;
    }
}
