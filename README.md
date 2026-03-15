# SoundCode

**SoundCode** adds configurable sound effects to your VS Code actions, creating a rich, interactive coding environment similar to the OperaGX browser experience.

## Features

- 🔊 **Rich Sound Events**: Sounds for typing, switching tabs, saving files, terminal actions, and more.
- 🎨 **Sound Themes**: Toggle between built-in themes or create your own.
- 🛠️ **Project Themes**: Store themes in your project (`.vscode/soundcode/themes/`) to share with your team.
- 🚀 **Performance Optimized**: Lightweight sound playback with intelligent throttling.
- 🔇 **Quick Toggle**: Mute/Unmute directly from the status bar.

## Supported Events

- **Typing**: Randomised mechanical or sci-fi clicks.
- **Tabs**: Open, close, and switch.
- **Files**: Create, delete, and save.
- **Diagnostics**: Alerts for errors and warnings.
- **Terminal**: Open and close sounds.
- **Explorer**: Sounds when switching sidebar views.

## Built-in Themes

- **Mechanical Keyboard**: Classic clack and click sounds.
- **Retro Computer**: Early hardware 8-bit vibes.
- **Cyberpunk**: High-tech synth and glitch effects.
- **Minimal Clicks**: Discrete, non-distracting feedback.

## Custom Themes

To create a custom theme:
1. Run command `SoundCode: Create New Sound Theme`.
2. Enter your theme name.
3. Place your `.wav` files into the generated folder inside `.vscode/soundcode/themes/`.
4. Update `theme.json` to map your files to events.

## Settings

Customize your experience in VS Code Settings under `soundcode`:
- `soundcode.enabled`: Toggle all sounds.
- `soundcode.activeTheme`: Select your theme.
- `soundcode.enableTypingSound`: Toggle typing audio.
- ...and more for every individual event.

## Installation & Usage

1. Open the Repository in VS Code.
2. Press `F5` to run the extension in development mode.
3. Open a file and start typing!

## Development

### Requirements
- Node.js (v16+)
- VS Code (v1.74+)

### Build
```bash
npm install
npm run compile
```

---

### Support local development
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-Donate-yellow.svg)](https://www.buymeacoffee.com/)
[![GitHub Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-Support-pink.svg)](https://github.com/sponsors/)

## License

[MIT License](LICENSE)
