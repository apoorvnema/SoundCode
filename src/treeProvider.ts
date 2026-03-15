import * as vscode from 'vscode';
import { ITheme } from './themeManager';

type TreeItemElement = ThemeItem | CategoryItem | SoundKeyItem;

export class ThemeTreeProvider implements vscode.TreeDataProvider<TreeItemElement> {
    private readonly _onDidChangeTreeData: vscode.EventEmitter<TreeItemElement | undefined | void> = new vscode.EventEmitter<TreeItemElement | undefined | void>();
    readonly onDidChangeTreeData: vscode.Event<TreeItemElement | undefined | void> = this._onDidChangeTreeData.event;

    constructor(private themes: ITheme[]) {}

    refresh(themes: ITheme[]): void {
        this.themes = themes;
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: TreeItemElement): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: TreeItemElement): Promise<TreeItemElement[]> {
        if (!element) {
            return [
                new CategoryItem('Default Themes', vscode.TreeItemCollapsibleState.Expanded),
                new CategoryItem('Custom Themes', vscode.TreeItemCollapsibleState.Expanded)
            ];
        }

        if (element instanceof CategoryItem) {
            const isCustomRequested = element.label === 'Custom Themes';
            return this.themes
                .filter(t => t.isCustom === isCustomRequested)
                .map(t => new ThemeItem(t));
        }

        if (element instanceof ThemeItem && element.theme.isCustom) {
            const keys = [
                'typing', 'enter', 'spacebar', 'tabOpen', 'tabClose', 
                'tabSwitch', 'tabReplace', 'save', 'explorer', 
                'terminalOpen', 'terminalClose', 'success', 'failure', 'error', 'warning'
            ];
            return keys.map(key => new SoundKeyItem(element.theme, key));
        }

        return [];
    }
}

class CategoryItem extends vscode.TreeItem {
    constructor(public readonly label: string, collapsibleState: vscode.TreeItemCollapsibleState) {
        super(label, collapsibleState);
        this.contextValue = 'category';
    }
}

class ThemeItem extends vscode.TreeItem {
    constructor(public readonly theme: ITheme) {
        super(theme.name, theme.isCustom ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
        this.tooltip = `${theme.name} ${theme.isCustom ? '(Custom)' : '(Built-in)'}`;
        this.description = theme.isCustom ? 'Custom' : '';
        this.contextValue = theme.isCustom ? 'customTheme' : 'theme';
        this.iconPath = new vscode.ThemeIcon(theme.isCustom ? 'edit' : 'symbol-color');
        
        if (!theme.isCustom) {
            this.command = {
                command: 'soundcode.selectTheme',
                title: 'Select Theme',
                arguments: [theme.name]
            };
        }
    }
}

class SoundKeyItem extends vscode.TreeItem {
    constructor(public readonly theme: ITheme, public readonly key: string) {
        super(key.charAt(0).toUpperCase() + key.slice(1), vscode.TreeItemCollapsibleState.None);
        const val = theme[key];
        this.description = Array.isArray(val) ? val.join(', ') : (val || 'none');
        this.contextValue = 'soundKey';
        this.iconPath = new vscode.ThemeIcon('music');
        this.command = {
            command: 'soundcode.pickSoundKey',
            title: 'Pick Sound File',
            arguments: [this]
        };
    }
}

export class ActionTreeProvider implements vscode.TreeDataProvider<ActionItem> {
    getTreeItem(element: ActionItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: ActionItem): Thenable<ActionItem[]> {
        return Promise.resolve([
            new ActionItem('Test Current Sound', 'play', 'soundcode.testSound'),
            new ActionItem('Create New Theme', 'add', 'soundcode.createTheme'),
            new ActionItem('Reload Themes', 'refresh', 'soundcode.reloadThemes'),
            new ActionItem('Settings', 'settings-gear', 'workbench.action.openSettings', 'soundcode'),
            new ActionItem('Explore Built-in Themes', 'folder', 'soundcode.openThemeFolder'),
            new ActionItem('Explore Custom Themes', 'folder-opened', 'soundcode.openCustomThemeFolder')
        ]);
    }
}

class ActionItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly icon: string,
        public readonly commandId: string,
        public readonly args?: any
    ) {
        super(label, vscode.TreeItemCollapsibleState.None);
        this.iconPath = new vscode.ThemeIcon(icon);
        this.command = {
            command: commandId,
            title: label,
            arguments: args ? [args] : []
        };
    }
}
