import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { SMTCMonitor } from '@coooookies/windows-smtc-monitor';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '.env') });

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;

const PLAYBACK_STATUS = {
    CLOSED: 0,
    OPENED: 1,
    CHANGING: 2,
    STOPPED: 3,
    PLAYING: 4,
    PAUSED: 5
};

const monitor = new SMTCMonitor();
let currentSessionAppId = null;

try {
    const initialCurrent = SMTCMonitor.getCurrentMediaSession();
    if (initialCurrent) {
        currentSessionAppId = initialCurrent.sourceAppId;
    }
} catch (e) {
}

monitor.on("current-session-changed", (appId) => {
    currentSessionAppId = appId;
});

monitor.on("session-timeline-changed", (appId) => {
    const session = monitor.sessions.find(s => s.sourceAppId === appId);
    if (session) {
        session.lastUpdatedTime = Date.now();
    }
});

monitor.on("session-playback-changed", (appId) => {
    const session = monitor.sessions.find(s => s.sourceAppId === appId);
    if (session) {
        session.lastUpdatedTime = Date.now();
    }
});

const state = {
    appId: "None",
    title: "",
    artist: "",
    position: 0,
    duration: 0,
    playbackStatus: null,
    lyricsStatus: "None",
    discordStatus: "Idle",
    activeLine: ""
};

function hideCursor() {
    process.stdout.write("\x1B[?25l");
}

function showCursor() {
    process.stdout.write("\x1B[?25h");
}

function clearLineArea() {
    process.stdout.write("\x1B[H\x1B[J");
}

function cleanLyric(text) {
    if (!text) return null;

    text = text.replace(/\r/g, "").trim();

    if (text.includes("/") && text.length > 40) {
        return null;
    }

    if (/[a-z][A-Z][a-z]/.test(text)) {
        return null;
    }

    if (text.length > 80) {
        return null;
    }

    const nonAlphaCount = text.replace(/[a-zA-Z ]/g, "").length;
    if (nonAlphaCount > text.length * 0.4) {
        return null;
    }

    return text;
}

function fixJoinedWords(text) {
    if (!text) return text;
    return text.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function trim(text, maxLen = 70) {
    if (!text) return text;
    return text.slice(0, maxLen);
}

function parseLrc(lrcString) {
    const lyrics = [];
    if (!lrcString) return lyrics;

    const lines = lrcString.split(/\r?\n/);
    for (const line of lines) {
        const match = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)/);
        if (match) {
            const minutes = parseInt(match[1], 10);
            const seconds = parseFloat(match[2]);
            const text = match[3].trim();
            lyrics.push({ time: minutes * 60 + seconds, text });
        }
    }

    return lyrics.sort((a, b) => a.time - b.time);
}

async function updateDiscordStatus(text) {
    if (!DISCORD_TOKEN || DISCORD_TOKEN === "your_discord_token_here") {
        state.discordStatus = "Disabled (Token not set)";
        return;
    }

    const url = "https://discord.com/api/v9/users/@me/settings";
    const headers = {
        "authorization": DISCORD_TOKEN,
        "content-type": "application/json",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    };

    const data = text ? { custom_status: { text } } : { custom_status: null };

    try {
        state.discordStatus = "Updating...";
        const response = await fetch(url, {
            method: "PATCH",
            headers,
            body: JSON.stringify(data),
            signal: AbortSignal.timeout(5000)
        });

        if (response.ok) {
            state.discordStatus = text ? "Updated successfully" : "Cleared";
        } else {
            const responseText = await response.text();
            state.discordStatus = `Error: HTTP ${response.status} - ${responseText}`;
        }
    } catch (e) {
        state.discordStatus = `Network Error: ${e.message}`;
    }
}

async function searchLyrics(songId) {
    try {
        const response = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(songId)}`, {
            signal: AbortSignal.timeout(5000)
        });
        if (!response.ok) return null;
        
        const results = await response.json();
        for (const result of results) {
            if (result.syncedLyrics) {
                return result.syncedLyrics;
            }
        }
    } catch (e) {
    }
    return null;
}

async function getMediaInfo() {
    try {
        const sessions = monitor.sessions || [];
        
        let session = sessions.find(s => s.playback?.playbackStatus === PLAYBACK_STATUS.PLAYING);
        
        if (!session && currentSessionAppId) {
            session = sessions.find(s => s.sourceAppId === currentSessionAppId);
        }
        
        if (!session && sessions.length > 0) {
            session = sessions.find(s => s.playback?.playbackStatus === PLAYBACK_STATUS.PAUSED) || sessions[0];
        }

        if (session) {
            const now = Date.now();
            const elapsedSinceUpdate = (now - session.lastUpdatedTime) / 1000;
            return {
                appId: session.sourceAppId,
                title: session.media.title,
                artist: session.media.artist,
                position: session.timeline.position + elapsedSinceUpdate,
                duration: session.timeline.duration,
                status: session.playback.playbackStatus
            };
        }
    } catch (e) {
    }
    return { status: null };
}

function renderDashboard() {
    clearLineArea();
    
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const ts = `\x1b[90m[${pad(now.getHours())}.${pad(now.getMinutes())}.${pad(now.getSeconds())}]\x1b[0m`;
    const sep = `\x1b[90m==================================================\x1b[0m`;
    
    console.log(sep);
    console.log(`\x1b[1;36m  DISCORD LYRICS SELFBOT STATUS\x1b[0m`);
    console.log(sep);

    if (state.appId !== "None") {
        let positionDisplay = "--:-- / --:--";
        if (state.position || state.duration) {
            const formatTime = (secs) => {
                const m = Math.floor(secs / 60);
                const s = Math.floor(secs % 60);
                return `${pad(m)}:${pad(s)}`;
            };
            positionDisplay = `${formatTime(state.position)} / ${formatTime(state.duration)}`;
        }

        let playbackText = "Unknown";
        let playbackColor = "\x1b[37m";
        if (state.playbackStatus === PLAYBACK_STATUS.PLAYING) {
            playbackText = "Playing";
            playbackColor = "\x1b[1;32m";
        } else if (state.playbackStatus === PLAYBACK_STATUS.PAUSED) {
            playbackText = "Paused";
            playbackColor = "\x1b[1;31m";
        } else if (state.playbackStatus === PLAYBACK_STATUS.STOPPED) {
            playbackText = "Stopped";
            playbackColor = "\x1b[1;31m";
        } else if (state.playbackStatus === PLAYBACK_STATUS.CLOSED) {
            playbackText = "Closed";
            playbackColor = "\x1b[1;31m";
        }

        console.log(`${ts} \x1b[32mTrack      :\x1b[0m ${state.title || "Unknown"}`);
        console.log(`${ts} \x1b[33mArtist     :\x1b[0m ${state.artist || "Unknown"}`);
        console.log(`${ts} \x1b[35mPosition   :\x1b[0m ${positionDisplay} (${playbackColor}${playbackText}\x1b[0m)`);
        
        let lyricLine = "...";
        if (state.playbackStatus === PLAYBACK_STATUS.PAUSED) {
            lyricLine = "\x1b[31m(Paused)\x1b[0m";
        } else if (state.activeLine) {
            lyricLine = `\x1b[1;32m${trim(state.activeLine)}\x1b[0m`;
        }
        console.log(`${ts} \x1b[36mLyrics     :\x1b[0m ${lyricLine}`);
    } else {
        console.log(`${ts} \x1b[33mStatus     :\x1b[0m Searching for active media player...`);
    }
    console.log(sep);
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function mainLoop() {
    let currentSong = null;
    let currentLyrics = [];
    let currentLine = null;
    
    let localPlayPosition = 0;
    let lastPositionCheckTime = Date.now();

    if (!DISCORD_TOKEN || DISCORD_TOKEN === "your_discord_token_here") {
        state.discordStatus = "Disabled (Token not set)";
    }

    await updateDiscordStatus(null);

    console.clear();
    hideCursor();

    try {
        while (true) {
            const info = await getMediaInfo();
            state.playbackStatus = info.status;

            if (info.status === null || info.status === undefined) {
                state.appId = "None";
                state.title = "";
                state.artist = "";
                state.position = 0;
                state.duration = 0;
                state.activeLine = "";
                localPlayPosition = 0;
                await updateDiscordStatus(null);
                renderDashboard();
                await delay(100);
                continue;
            }

            state.appId = info.appId;
            state.title = info.title;
            state.artist = info.artist;
            state.duration = info.duration;

            const now = Date.now();
            const dt = (now - lastPositionCheckTime) / 1000;
            lastPositionCheckTime = now;

            const songId = `${info.title} ${info.artist}`;

            if (songId !== currentSong) {
                currentSong = songId;
                currentLine = null;
                localPlayPosition = info.position || 0;
                state.lyricsStatus = "Searching...";
                renderDashboard();

                const lrc = await searchLyrics(songId);
                currentLyrics = lrc ? parseLrc(lrc) : [];
                
                if (lrc) {
                    state.lyricsStatus = `Loaded (${currentLyrics.length} lines)`;
                } else {
                    state.lyricsStatus = "Not Found";
                }
            }

            if (info.status === PLAYBACK_STATUS.PLAYING) {
                localPlayPosition += dt;
                const systemPos = info.position || 0;
                if (Math.abs(localPlayPosition - systemPos) > 1.5) {
                    localPlayPosition = systemPos;
                }
            } else {
                localPlayPosition = info.position || 0;
            }

            state.position = localPlayPosition;

            if (info.status === PLAYBACK_STATUS.PAUSED) {
                state.activeLine = "(Paused)";
                await updateDiscordStatus(null);
                renderDashboard();
                await delay(100);
                continue;
            }

            if (info.status !== PLAYBACK_STATUS.PLAYING) {
                state.activeLine = "(Stopped)";
                await updateDiscordStatus(null);
                renderDashboard();
                await delay(100);
                continue;
            }

            let active = null;
            for (const item of currentLyrics) {
                if (item.time <= localPlayPosition + 0.2) {
                    active = item.text;
                } else {
                    break;
                }
            }

            active = fixJoinedWords(cleanLyric(active));
            state.activeLine = active;

            if (active !== currentLine) {
                currentLine = active;
                if (currentLine) {
                    updateDiscordStatus(`🎵 ${currentLine}`);
                } else {
                    updateDiscordStatus(null);
                }
            }

            renderDashboard();
            await delay(100);
        }
    } finally {
        showCursor();
        await updateDiscordStatus(null);
    }
}

let isCleaningUp = false;
const cleanup = async () => {
    if (isCleaningUp) return;
    isCleaningUp = true;
    try {
        monitor.destroy();
    } catch (e) {
    }
    showCursor();
    await updateDiscordStatus(null);
    process.exit(0);
};

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);

mainLoop().catch(async (err) => {
    console.error(err);
    await cleanup();
});
