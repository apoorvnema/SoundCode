import * as cp from 'node:child_process';
import * as os from 'node:os';
import * as fs from 'node:fs';
import { Settings } from './settings';

export class SoundManager {
    private isMuted: boolean = false;
    private readonly lastPlayTime: Map<string, number> = new Map();

    private psProcess: cp.ChildProcess | undefined;
    private currentPlayerIndex: number = 0;
    private readonly MAX_PLAYERS: number = 5;

    constructor() {
        this.initPersistentProcess();
    }

    private initPersistentProcess() {
        if (os.platform() !== 'win32') { return; }

        try {
            // Start a persistent PowerShell process with standard input enabled
            this.psProcess = cp.spawn('powershell.exe', [
                '-NoProfile',
                '-NonInteractive',
                '-ExecutionPolicy', 'Bypass',
                '-Command', '-'
            ]);

            if (this.psProcess.stdin) {
                // Initialize a pool of 5 players for polyphony (overlapping sounds)
                let initCmd = 'Add-Type -AssemblyName PresentationCore; ';
                for (let i = 0; i < 5; i++) {
                    initCmd += `$p${i} = New-Object System.Windows.Media.MediaPlayer; `;
                }
                this.psProcess.stdin.write(initCmd + '\n');
            }

            this.currentPlayerIndex = 0;
            this.psProcess.on('exit', () => {
                this.psProcess = undefined;
                // Re-init after a second if it dies
                setTimeout(() => this.initPersistentProcess(), 1000);
            });
        } catch (err) {
            console.error('[SoundCode] Failed to start persistent audio process:', err);
        }
    }

    public toggleMute(): boolean {
        this.isMuted = !this.isMuted;
        return this.isMuted;
    }

    public getMuteState(): boolean {
        return this.isMuted;
    }

    public playSound(soundPath: string | undefined, throttleMs: number = 0) {
        if (!soundPath) { return; }
        if (this.isMuted || !Settings.isEnabled) { return; }

        if (!fs.existsSync(soundPath)) {
            console.error(`[SoundCode] Sound file not found: ${soundPath}`);
            return;
        }

        const now = Date.now();
        const lastTime = this.lastPlayTime.get(soundPath) || 0;
        if (now - lastTime < throttleMs) { return; }
        this.lastPlayTime.set(soundPath, now);

        const platform = os.platform();
        
        if (platform === 'win32') {
            const winPath = soundPath.split('/').join('\\');
            const escapedPath = winPath.split("'").join("''");

            if (this.psProcess?.stdin) {
                // Rotate through the pool of players to allow overlapping sounds
                this.psProcess.stdin.write(`$p${this.currentPlayerIndex}.Open('${escapedPath}'); $p${this.currentPlayerIndex}.Play();\n`);
                this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.MAX_PLAYERS;
            } else {
                // Fallback while process is booting
                const fallback = `powershell.exe -NoProfile -Command "Add-Type -AssemblyName PresentationCore; $p = New-Object System.Windows.Media.MediaPlayer; $p.Open('${escapedPath}'); $p.Play(); Start-Sleep -m 500"`;
                cp.exec(fallback);
            }
        } else if (platform === 'darwin') {
            cp.execFile('afplay', [soundPath]);
        } else {
            const command = `aplay "${soundPath}" || paplay "${soundPath}" || mplayer "${soundPath}"`;
            cp.exec(command);
        }
    }

    public dispose() {
        if (this.psProcess) {
            this.psProcess.kill();
            this.psProcess = undefined;
        }
    }
}
