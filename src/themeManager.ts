import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';

export interface ITheme {
    name: string;
    typing: string[];
    tabOpen?: string;
    tabClose?: string;
    tabSwitch?: string;
    tabReplace?: string;
    save?: string;
    success?: string;
    failure?: string;
    error?: string;
    warning?: string;
    explorer?: string;
    terminalOpen?: string;
    terminalClose?: string;
    isCustom?: boolean;
    folderPath?: string;
    [key: string]: any;
}

export class ThemeManager {
    private readonly themes: Map<string, ITheme> = new Map();
    private readonly themePaths: Map<string, string> = new Map();

    constructor(private readonly extensionPath: string) {}

    public async loadThemes() {
        this.themes.clear();
        this.themePaths.clear();

        // 1. Load built-in themes
        const builtInPath = path.join(this.extensionPath, 'sounds', 'themes');
        await this.scanDirectory(builtInPath, false);

        // 2. Load custom themes from workspaces
        if (vscode.workspace.workspaceFolders) {
            for (const folder of vscode.workspace.workspaceFolders) {
                const customPath = path.join(folder.uri.fsPath, '.vscode', 'soundcode', 'themes');
                await this.scanDirectory(customPath, true);
            }
        }
    }

    private async scanDirectory(directory: string, isCustom: boolean) {
        if (!fs.existsSync(directory)) {
            return;
        }

        const entries = fs.readdirSync(directory, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.isDirectory()) {
                const themeFolderPath = path.join(directory, entry.name);
                const configPath = path.join(themeFolderPath, 'theme.json');
                
                if (fs.existsSync(configPath)) {
                    try {
                        const config: ITheme = JSON.parse(fs.readFileSync(configPath, 'utf8'));
                        config.isCustom = isCustom;
                        config.folderPath = themeFolderPath;
                        this.themes.set(config.name, config);
                        this.themePaths.set(config.name, themeFolderPath);
                    } catch (err) {
                        console.error(`Failed to load theme at ${configPath}:`, err);
                    }
                }
            }
        }
    }

    public getTheme(name: string): ITheme | undefined {
        return this.themes.get(name);
    }

    public getSoundPath(themeName: string, soundKey: string): string | undefined {
        const theme = this.themes.get(themeName);
        const folder = this.themePaths.get(themeName);
        
        if (!theme || !folder || !theme[soundKey]) {
            return undefined;
        }

        const soundFile = theme[soundKey];
        if (Array.isArray(soundFile)) {
            // Randomly select if it's an array (for typing)
            const randomFile = soundFile[Math.floor(Math.random() * soundFile.length)];
            return path.join(folder, randomFile);
        }

        return path.join(folder, soundFile);
    }

    public getAvailableThemes(): string[] {
        return Array.from(this.themes.keys());
    }

    public getAllThemes(): ITheme[] {
        return Array.from(this.themes.values());
    }

    public async saveTheme(theme: ITheme): Promise<boolean> {
        if (!theme.folderPath) return false;
        
        const configPath = path.join(theme.folderPath, 'theme.json');
        try {
            // Remove helper properties before saving
            const toSave = { ...theme };
            delete (toSave as any).isCustom;
            delete (toSave as any).folderPath;
            
            fs.writeFileSync(configPath, JSON.stringify(toSave, null, 2));
            return true;
        } catch (err) {
            console.error(`Failed to save theme at ${configPath}:`, err);
            return false;
        }
    }
    public async deleteTheme(themeName: string): Promise<boolean> {
        const theme = this.themes.get(themeName);
        if (!theme || !theme.folderPath || !theme.isCustom) {
            return false;
        }

        try {
            fs.rmSync(theme.folderPath, { recursive: true, force: true });
            this.themes.delete(themeName);
            this.themePaths.delete(themeName);
            return true;
        } catch (err) {
            console.error(`Failed to delete theme "${themeName}":`, err);
            return false;
        }
    }
}
