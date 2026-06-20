<p align="center">
  <img src="./assets/selfbot.png" width="350" alt="Discord Lyrics Selfbot Status Logo" />
</p>

<div align="center">

# Discord Lyrics Selfbot Status

A modern, real-time Discord selfbot daemon that automatically updates your Discord custom status line-by-line with the synchronized lyrics of the music playing on your Windows system (such as Spotify, YouTube, Chrome, iTunes, etc.). Built with Node.js, Windows Media APIs (SMTC), and the LRCLIB database.

</div>

> [!NOTE]
> This is a SelfBot daemon. It runs locally on your Windows machine and automates your Discord status based on what you are listening to.

> [!WARNING]
> This is a SelfBot. Use at your own risk and be aware of Discord's Terms of Service. I'm not responsible if your account gets flagged or banned.

> [!IMPORTANT]
> Never share your Discord User Token with anyone. It gives complete control over your account.

---

## Demo

![Terminal Dashboard](./assets/image.png)

---

## Features
- [x] Connects to Windows System Media Transport Controls (SMTC) to detect playing tracks in real-time
- [x] Fetches synced lyrics (LRC format) dynamically from the open LRCLIB database
- [x] Implements local clock interpolation (dead reckoning) for high-accuracy lyric synchronization
- [x] Automatic custom status updates on Discord with a prefix musical note (`🎵`)
- [x] Auto-resets and clears status on pause, stop, or player closure
- [x] Interactive terminal dashboard displaying token status, active player, track info, real-time progress, active lyric line, and API statuses with ANSI color styling
- [x] Zero external codebase comments for a clean workspace

---

## Prerequisites & Requirements

- Windows 10 or 11 (required for Windows Media SMTC APIs)
- Node.js (v18 or newer recommended)
- npm, yarn, or bun
- Discord User Token (placed in `.env`)
- An active music player supporting Windows media controls (e.g., Spotify desktop, Chrome/YouTube, Apple Music, VLC)

---

## Installation & Running

1. Clone the repository
```bash
git clone https://github.com/88JC/Discord-Lyrics-Selfbot-Status.git
cd Discord-Lyrics-Selfbot-Status
```

2. Install dependencies
```bash
npm install
```

3. Rename `.env.example` to `.env` and configure your token:
```env
DISCORD_TOKEN=your_discord_token_here
```

4. Run the selfbot daemon
```bash
npm start
```

---

## How to Get Your Discord Token

1. Open Discord in your web browser (desktop site).
2. Press `F12` or `Ctrl+Shift+I` to open Developer Tools.
3. Navigate to the **Console** tab.
4. Paste this code and press `Enter`:

```javascript
window.webpackChunkdiscord_app.push([[Symbol()],{},o=>{for(let e of Object.values(o.c))try{if(!e.exports||e.exports===window)continue;e.exports?.getToken&&(token=e.exports.getToken());for(let o in e.exports)e.exports?.[o]?.getToken&&"IntlMessagesProxy"!==e.exports[o][Symbol.toStringTag]&&(token=e.exports[o].getToken())}catch{}}]),window.webpackChunkdiscord_app.pop(),token;
```

5. Copy the outputted token string (make sure to keep this token secret and never share it!).

---

## Contributing

Contributions are welcome! Feel free to open an issue or submit a pull request if you want to suggest improvements.

## License

This project is open-sourced under the MIT License - see the [LICENSE](LICENSE) file for details.