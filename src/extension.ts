import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as cp from 'node:child_process';
import { ThemeManager } from './themeManager';
import { SoundManager } from './soundManager';
import { EventListeners } from './eventListeners';
import { Settings } from './settings';
import { ThemeTreeProvider, ActionTreeProvider } from './treeProvider';

let soundManager: SoundManager;
let themeManager: ThemeManager;
let eventListeners: EventListeners;
let themeTreeProvider: ThemeTreeProvider;
let statusBarItem: vscode.StatusBarItem;

export async function activate(context: vscode.ExtensionContext) {
    console.log('[SoundCode] Activating...');

    themeManager = new ThemeManager(context.extensionPath);
    await themeManager.loadThemes();

    soundManager = new SoundManager();
    eventListeners = new EventListeners(themeManager, soundManager);
    eventListeners.activate();

    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'soundcode.toggleMute';
    context.subscriptions.push(statusBarItem);
    updateStatusBar();
    statusBarItem.show();

    // Register Tree Views
    themeTreeProvider = new ThemeTreeProvider(themeManager.getAllThemes());
    vscode.window.registerTreeDataProvider('soundcode-themes', themeTreeProvider);
    vscode.window.registerTreeDataProvider('soundcode-actions', new ActionTreeProvider());

    const subscriptions: vscode.Disposable[] = [
        // COMMAND: Toggle Mute
        vscode.commands.registerCommand('soundcode.toggleMute', () => {
            const isMuted = soundManager.toggleMute();
            updateStatusBar();
            vscode.window.showInformationMessage(`SoundCode is now ${isMuted ? 'Muted' : 'Unmuted'}`);
        }),

        // COMMAND: Select Theme
        vscode.commands.registerCommand('soundcode.selectTheme', async (themeName: string) => {
            if (!themeName) {
                themeName = await vscode.window.showQuickPick(themeManager.getAvailableThemes(), { placeHolder: 'Select a sound theme' }) || '';
            }
            if (themeName) {
                await vscode.workspace.getConfiguration('soundcode').update('activeTheme', themeName, vscode.ConfigurationTarget.Global);
                vscode.window.showInformationMessage(`Active theme set to: ${themeName}`);
                themeTreeProvider.refresh(themeManager.getAllThemes());
            }
        }),

        // COMMAND: Create New Theme
        vscode.commands.registerCommand('soundcode.createTheme', async () => {
            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (!workspaceFolders) {
                vscode.window.showErrorMessage('Please open a workspace folder to create a custom theme.');
                return;
            }

            const themeName = await vscode.window.showInputBox({ prompt: 'Enter custom theme name' });
            if (!themeName) return;

            const themeFolder = path.join(workspaceFolders[0].uri.fsPath, '.vscode', 'soundcode', 'themes', themeName.toLowerCase().replace(/\s+/g, '-'));
            
            if (fs.existsSync(themeFolder)) {
                vscode.window.showErrorMessage('Theme folder already exists!');
                return;
            }

            fs.mkdirSync(themeFolder, { recursive: true });
            const template = {
                name: themeName,
                typing: ["keyboard1.wav"],
                enter: "enter.wav",
                spacebar: "spacebar.wav",
                tabOpen: "opentab.wav"
            };
            fs.writeFileSync(path.join(themeFolder, 'theme.json'), JSON.stringify(template, null, 2));
            
            vscode.window.showInformationMessage(`Theme "${themeName}" created!`, 'Open Folder').then(sel => {
                if (sel === 'Open Folder') {
                    vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(themeFolder));
                }
            });
            
            await themeManager.loadThemes();
            themeTreeProvider.refresh(themeManager.getAllThemes());
        }),

        // COMMAND: Open Built-in Theme Folder
        vscode.commands.registerCommand('soundcode.openThemeFolder', () => {
            const themesPath = path.join(context.extensionPath, 'sounds', 'themes');
            vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(themesPath));
        }),

        // COMMAND: Open Custom Theme Folder
        vscode.commands.registerCommand('soundcode.openCustomThemeFolder', () => {
            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (!workspaceFolders || workspaceFolders.length === 0) {
                vscode.window.showErrorMessage('No workspace open to find custom themes.');
                return;
            }
            const customPath = path.join(workspaceFolders[0].uri.fsPath, '.vscode', 'soundcode', 'themes');
            if (!fs.existsSync(customPath)) {
                fs.mkdirSync(customPath, { recursive: true });
            }
            vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(customPath));
        }),

        // COMMAND: Reload Themes
        vscode.commands.registerCommand('soundcode.reloadThemes', async () => {
            await themeManager.loadThemes();
            themeTreeProvider.refresh(themeManager.getAllThemes());
            vscode.window.showInformationMessage('SoundCode themes reloaded!');
        }),

        // COMMAND: Test Sound
        vscode.commands.registerCommand('soundcode.testSound', () => {
            const theme = Settings.activeTheme;
            const soundPath = themeManager.getSoundPath(theme, 'typing');
            soundManager.playSound(soundPath);
        }),

        // COMMAND: Diagnostic Beep
        vscode.commands.registerCommand('soundcode.diagnosticBeep', () => {
            vscode.window.showInformationMessage('Running Audio Diagnosis...');
            const systemBeepArgs = ['-NoProfile', '-Command', '[console]::beep(440,300)'];
            cp.execFile('powershell.exe', systemBeepArgs, (err: Error | null) => {
                if (err) {
                    console.error('[SoundCode] System beep failed:', err);
                }
            });

            const theme = Settings.activeTheme;
            const soundPath = themeManager.getSoundPath(theme, 'typing');
            if (soundPath) {
                soundManager.playSound(soundPath);
            }
        }),

        // COMMAND: Edit Theme
        vscode.commands.registerCommand('soundcode.editTheme', (item: any) => {
            const theme = item?.theme || themeManager.getTheme(Settings.activeTheme);
            if (theme) {
                if (!theme.isCustom) {
                    vscode.window.showWarningMessage('Built-in themes cannot be edited. Create a custom theme first.');
                    return;
                }
                const { ThemeEditorPanel } = require('./themeEditor');
                ThemeEditorPanel.createOrShow(context.extensionUri, themeManager, theme);
            }
        }),

        // COMMAND: Pick Sound Key (Integrated Menu)
        vscode.commands.registerCommand('soundcode.pickSoundKey', async (item: any) => {
            if (!item || !item.theme || !item.key) return;
            const theme = item.theme;
            const key = item.key;

            const isTyping = key === 'typing';
            const fileUris = await vscode.window.showOpenDialog({
                canSelectMany: isTyping,
                openLabel: `Select sound for ${key}`,
                filters: { 'Audio': ['wav', 'mp3'] },
                defaultUri: theme.folderPath ? vscode.Uri.file(theme.folderPath) : undefined
            });

            if (fileUris && fileUris.length > 0) {
                const fileNames: string[] = [];
                for (const uri of fileUris) {
                    const fileName = path.basename(uri.fsPath);
                    const destPath = path.join(theme.folderPath, fileName);
                    fs.copyFileSync(uri.fsPath, destPath);
                    fileNames.push(fileName);
                }

                // Update theme object
                if (isTyping) {
                    const existing = Array.isArray(theme[key]) ? theme[key] : (theme[key] ? [theme[key]] : []);
                    const merged = [...new Set([...existing, ...fileNames])];
                    theme[key] = merged;
                } else {
                    theme[key] = fileNames[0];
                }

                await themeManager.saveTheme(theme);
                await themeManager.loadThemes(); // Reload to get fresh data
                themeTreeProvider.refresh(themeManager.getAllThemes());
                vscode.window.showInformationMessage(`Updated ${key} for theme "${theme.name}"`);
            }
        }),

        // COMMAND: Delete Theme
        vscode.commands.registerCommand('soundcode.deleteTheme', async (item: any) => {
            const theme = item?.theme;
            if (!theme || !theme.isCustom) return;

            const confirm = await vscode.window.showWarningMessage(
                `Are you sure you want to delete the theme "${theme.name}" and all its sound files?`,
                { modal: true },
                'Delete'
            );

            if (confirm === 'Delete') {
                const success = await themeManager.deleteTheme(theme.name);
                if (success) {
                    vscode.window.showInformationMessage(`Theme "${theme.name}" deleted.`);
                    themeTreeProvider.refresh(themeManager.getAllThemes());
                } else {
                    vscode.window.showErrorMessage(`Failed to delete theme "${theme.name}".`);
                }
            }
        })
    ];

    context.subscriptions.push(...subscriptions);
    context.subscriptions.push({ dispose: () => {
        eventListeners.deactivate();
        soundManager.dispose();
    }});
}

function updateStatusBar() {
    const isMuted = soundManager.getMuteState();
    statusBarItem.text = isMuted ? '$(mute) SoundCode OFF' : '$(unmute) SoundCode ON';
    statusBarItem.tooltip = isMuted ? 'Click to Unmute' : 'Click to Mute';
}

export function deactivate() {
    if (eventListeners) {
        eventListeners.deactivate();
    }
}
