import * as vscode from 'vscode';
import { Settings } from './settings';
import { ThemeManager } from './themeManager';
import { SoundManager } from './soundManager';

export class EventListeners {
    private readonly disposables: vscode.Disposable[] = [];
    private lastTabActionTime: number = 0;

    constructor(
        private readonly themeManager: ThemeManager,
        private readonly soundManager: SoundManager
    ) {}

    public activate() {
        this.registerTypingListener();
        this.registerTabListeners();
        this.registerFileListeners();
        this.registerDiagnosticListeners();
        this.registerTerminalListeners();
        this.registerGitListeners();
        this.registerExplorerListeners();
    }

    private play(soundKey: string, throttleMs: number = 0) {
        if (!Settings.isEventEnabled(this.mapConfigKey(soundKey))) {
            return;
        }
        const activeTheme = Settings.activeTheme;
        const soundPath = this.themeManager.getSoundPath(activeTheme, soundKey);
        this.soundManager.playSound(soundPath, throttleMs);
    }

    private mapConfigKey(soundKey: string): string {
        switch (soundKey) {
            case 'typing': 
            case 'spacebar':
            case 'enter': return 'typing';
            case 'tabOpen': 
            case 'tabClose':
            case 'tabSwitch': 
            case 'tabReplace': return 'tab' + soundKey.slice(3);
            case 'save': return 'fileSave';
            case 'error':
            case 'warning': return 'diagnostics';
            case 'terminalOpen': return 'terminal';
            case 'explorer': return 'explorer';
            default: return soundKey;
        }
    }

    private registerTypingListener() {
        this.disposables.push(
            vscode.workspace.onDidChangeTextDocument((e) => {
                if (e.contentChanges.length > 0) {
                    const lastChange = e.contentChanges[0].text;
                    
                    if (lastChange === '\n' || lastChange === '\r\n') {
                        this.play('enter', Settings.typingMinInterval);
                    } else if (lastChange === ' ') {
                        this.play('spacebar', Settings.typingMinInterval);
                    } else {
                        this.play('typing', Settings.typingMinInterval);
                    }
                }
            })
        );
    }

    private registerTabListeners() {
        this.disposables.push(
            vscode.window.tabGroups.onDidChangeTabs((e) => {
                const now = Date.now();
                if (e.opened.length > 0 && e.closed.length > 0) {
                    this.play('tabReplace', 100);
                    this.lastTabActionTime = now;
                } else if (e.opened.length > 0) {
                    this.play('tabOpen', 100);
                    this.lastTabActionTime = now;
                } else if (e.closed.length > 0) {
                    this.play('tabClose', 100);
                    this.lastTabActionTime = now;
                }
            }),
            vscode.window.onDidChangeActiveTextEditor((editor) => {
                if (!editor) { return; }
                
                // If a tab was just opened/closed/replaced, skip the switch sound
                const now = Date.now();
                if (now - this.lastTabActionTime < 150) {
                    return;
                }

                this.play('tabSwitch', 100);
            })
        );
    }

    private registerFileListeners() {
        this.disposables.push(
            vscode.workspace.onDidSaveTextDocument(() => this.play('save')),
            vscode.workspace.onDidCreateFiles(() => this.play('success')),
            vscode.workspace.onDidDeleteFiles(() => this.play('failure'))
        );
    }

    private registerDiagnosticListeners() {
        this.disposables.push(
            vscode.languages.onDidChangeDiagnostics((e) => {
                for (const uri of e.uris) {
                    const diagnostics = vscode.languages.getDiagnostics(uri);
                    if (diagnostics.some(d => d.severity === vscode.DiagnosticSeverity.Error)) {
                        this.play('error', 2000); // Higher throttle for diagnostics
                        break;
                    } else if (diagnostics.some(d => d.severity === vscode.DiagnosticSeverity.Warning)) {
                        this.play('warning', 2000);
                        break;
                    }
                }
            })
        );
    }

    private registerTerminalListeners() {
        this.disposables.push(
            vscode.window.onDidOpenTerminal(() => {
                console.log('[SoundCode] Terminal opened');
                this.play('terminalOpen');
            }),
            vscode.window.onDidCloseTerminal(() => {
                console.log('[SoundCode] Terminal closed');
                this.play('terminalClose');
            }),
            vscode.window.onDidChangeActiveTerminal((t) => {
                if (t) {
                    console.log('[SoundCode] Terminal focused');
                    this.play('terminalOpen'); // Focus counts as opening for sound purposes
                }
            }),
            vscode.window.onDidEndTerminalShellExecution((e) => {
                const command = e.execution.commandLine.value.trim();
                if (command === '') {
                    return; // Ignore empty commands (pressing Enter on blank line)
                }

                if (e.exitCode === 0) {
                    this.play('success');
                } else if (e.exitCode !== undefined) {
                    this.play('failure');
                }
            })
        );
    }

    private registerGitListeners() {
        // VS Code doesn't have a direct "git commit" event readily available in public API
        // But we can detect SCM changes
        const scm = vscode.extensions.getExtension('vscode.git');
        if (scm) {
            this.disposables.push(
                vscode.workspace.onDidChangeConfiguration((e) => {
                    if (e.affectsConfiguration('git')) {
                        // Indirectly trigger on git config changes if needed
                    }
                })
            );
        }
    }

    private registerExplorerListeners() {
        // We handle file interactions via the more precise TabGroups API now
    }

    public deactivate() {
        this.disposables.forEach(d => d.dispose());
    }
}
