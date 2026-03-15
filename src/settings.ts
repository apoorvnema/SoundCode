import * as vscode from 'vscode';

export class Settings {
    public static get isEnabled(): boolean {
        return vscode.workspace.getConfiguration('soundcode').get('enabled', true);
    }

    public static get activeTheme(): string {
        return vscode.workspace.getConfiguration('soundcode').get('activeTheme', 'Mechanical Default');
    }

    public static get typingMinInterval(): number {
        return vscode.workspace.getConfiguration('soundcode').get('typingMinInterval', 35);
    }

    public static isEventEnabled(eventName: string): boolean {
        const configKey = `enable${eventName.charAt(0).toUpperCase() + eventName.slice(1)}Sound`;
        return vscode.workspace.getConfiguration('soundcode').get(configKey, true);
    }
}
