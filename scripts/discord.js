// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


// lanyard widget + discord presence | {https://github.com/Phineas/lanyard, https://github.com/Melyguy/richpresencedisplay}

const userId = "384860738482733057";
const timeZone = "America/Chicago";

let presence = null;
let lastSnapshot = "";
let isFetchingPresence = false;

const iconCache = new Map();

const discordStatusNames = {
    online: "online",
    idle: "idle",
    dnd: "busy",
    offline: "offline"
};


// html character escaping | {https://stackoverflow.com/questions/6234773/}

const escapeText = str => String(str ?? "").replace(/[&<">]/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;"
}[char]));


// discord profile pictures

function getPfp(user) {
    if (user.avatar) {
        const extension = user.avatar.startsWith("a_") ? "gif" : "png";
        return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}?size=128`;
    }

    const index = Number((BigInt(user.id) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

function getPfpDecoration(user) {
    const asset = user.avatar_decoration_data?.asset;

    return asset
        ? `https://cdn.discordapp.com/avatar-decoration-presets/${encodeURIComponent(asset)}.png?size=160`
        : null;
}


// discord button

const discordButton = document.getElementById("discord-button");
const discordButtonPfp = document.getElementById("discord-button-pfp");
const discordButtonDot = document.getElementById("discord-button-dot");
const discordButtonTime = document.getElementById("discord-button-time");

function updateDiscordButton() {
    if (!discordButtonDot || !discordButtonPfp) return;

    const status = discordStatusNames[presence?.discord_status] || "offline";

    discordButtonDot.className = `discord-button-dot status-${status}`;

    if (presence?.discord_user) {
        const image = getPfp(presence.discord_user);

        if (discordButtonPfp.src !== image) {
            discordButtonPfp.src = image;
        }
    }
}


// discord button clock | {https://stackoverflow.com/questions/8207655/}

const clockFormatter = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone
});

function updateDiscordButtonTime() {
    if (!discordButtonTime) return;

    discordButtonTime.textContent = clockFormatter.format(new Date());
}


// discord card

const discordCard = document.getElementById("discord-card");

function updateDiscordCard() {
    if (!discordCard) return;

    if (!presence?.discord_user) {
        discordCard.innerHTML = `
            <div class="discord-card-empty">
                discord status unavailable
            </div>

            ${getActivityHTML([])}
            ${getSpotifyHTML(null)}
        `;

        return;
    }

    const user = presence.discord_user;
    const decoration = getPfpDecoration(user);
    const status = discordStatusNames[presence.discord_status] || "offline";
    const name = user.global_name || user.username;
    const activities = (presence.activities || []).filter(showActivity);

    discordCard.innerHTML = `
        <div class="discord-card-inner">
            <div class="discord-card-profile">
                <div class="discord-card-pfp">
                    <img src="${escapeText(getPfp(user))}" alt="">

                    ${decoration ? `
                        <img class="discord-card-pfp-decoration"
                            src="${escapeText(decoration)}"
                            alt="">
                    ` : ""}

                    <span class="discord-card-dot status-${status}"></span>
                </div>

                <div class="discord-card-info">
                    <div class="discord-card-name">
                        ${escapeText(name)}
                    </div>

                    <div class="discord-card-username" title="friend me on discord :)">
                        @${escapeText(user.username)}
                    </div>

                    ${getDiscordBadges(user)}

                    <div class="discord-card-status status-${status}">
                        ${escapeText(status)}
                    </div>
                </div>
            </div>

            ${getActivityHTML(activities)}
            ${getSpotifyHTML(presence.spotify)}
        </div>
    `;

    initDiscordTooltips();
    updateActivityTime();
    updateSpotifyProgress();
}


// discord card tooltips | {https://manos.malihu.gr/style-my-tooltips-jquery-plugin/}

function initDiscordTooltips() {
    if (!discordCard || typeof jQuery === "undefined" || !jQuery.fn.style_my_tooltips) {
        return;
    }

    jQuery(discordCard).find("[title]").style_my_tooltips({
        tip_follows_cursor: true,
        tip_delay_time: 100,
        tip_fade_speed: 200,
        attribute: "title"
    });
}


// discord card badges | {https://github.com/Riyoway/discord-badges-assets}

const badgeCDN = "https://cdn.jsdelivr.net/gh/Riyoway/discord-badges-assets@main/assets/profile/";

const discordBadges = [
    { flag: 1 << 0, name: "discord staff", icon: "discord-staff.svg" },
    { flag: 1 << 1, name: "partnered server owner", icon: "partnered-server-owner.svg" },
    { flag: 1 << 2, name: "hypesquad events", icon: "hypesquad-events.svg" },
    { flag: 1 << 3, name: "bug hunter", icon: "bug-hunter-level-1.svg" },
    { flag: 1 << 6, name: "hypesquad bravery", icon: "hypesquad-bravery.svg" },
    { flag: 1 << 7, name: "hypesquad brilliance", icon: "hypesquad-brilliance.svg" },
    { flag: 1 << 8, name: "hypesquad balance", icon: "hypesquad-balance.svg" },
    { flag: 1 << 9, name: "early supporter", icon: "early-supporter.svg" },
    { flag: 1 << 14, name: "gold bug hunter", icon: "bug-hunter-level-2.svg" },
    { flag: 1 << 17, name: "early verified developer", icon: "early-verified-bot-developer.svg" },
    { flag: 1 << 18, name: "moderator programs alumni", icon: "moderator-programs-alumni.svg" }
];

const manualBadges = [
    // { name: "discord nitro", icon: "discord-nitro.svg" },
    // { name: "originally known as", icon: "legacy-username.png" },
    // { name: "completed a quest", icon: "completed-a-quest.png" }
];

function getDiscordBadges(user) {
    const flags = Number(user.public_flags ?? 0);

    const badges = [
        ...discordBadges.filter(badge => flags & badge.flag),
        ...manualBadges
    ];

    if (!badges.length) return "";

    return `
        <div class="discord-card-badges">
            ${badges.map(badge => `
                <img class="discord-card-badge"
                    src="${escapeText(new URL(badge.icon, badgeCDN).href)}"
                    title="${escapeText(badge.name)}"
                    alt="${escapeText(badge.name)}"
                    decoding="async">
            `).join("")}
        </div>
    `;
}


// discord card activity

const activityVerbs = {
    0: "playing",
    1: "streaming",
    3: "watching",
    5: "competing"
};

function showActivity(activity) {
    return activity.type !== 2 && activity.type !== 4;
}

function getActivityImage(activity) {
    const image = activity.assets?.large_image || activity.assets?.small_image;

    if (!image) {
        return activity.application_icon || null;
    }

    if (image.startsWith("mp:external/")) {
        return `https://media.discordapp.net/external/${image.slice(12)}`;
    }

    if (image.startsWith("spotify:")) {
        return `https://i.scdn.co/image/${image.slice(8)}`;
    }

    if (image.startsWith("http")) {
        return image;
    }

    if (activity.application_id) {
        return `https://cdn.discordapp.com/app-assets/${activity.application_id}/${image}.png`;
    }

    return activity.application_icon || null;
}

async function getAppIcon(id) {
    if (!id) return null;
    if (iconCache.has(id)) return iconCache.get(id);

    const request = fetchJSON(`https://discord.com/api/v10/applications/${id}/rpc`)
        .then(app => app.icon
            ? `https://cdn.discordapp.com/app-icons/${app.id}/${app.icon}.png`
            : null
        )
        .catch(error => {
            iconCache.delete(id);
            console.error("application icon error:", error);
            return null;
        });

    iconCache.set(id, request);

    return request;
}

function getActivityHTML(activities) {
    if (!activities.length) {
        return `
            <div class="discord-card-section">
                <div class="discord-card-label">ACTIVITY</div>

                <div class="discord-card-item">
                    <div class="discord-card-item-info">
                        <div class="discord-card-title">nothing right now</div>
                    </div>
                </div>
            </div>
        `;
    }

    return `
        <div class="discord-card-section">
            <div class="discord-card-label">ACTIVITY</div>

            ${activities.map(activity => {
                const image = getActivityImage(activity);
                const details = [activity.details, activity.state].filter(Boolean).join(" · ");
                const start = Number(activity.timestamps?.start) || 0;
                const verb = activityVerbs[activity.type] || "playing";
                const activityName = activity.name || "unknown activity";

                return `
                    <div class="discord-card-item">
                        <div class="discord-card-image" title="${escapeText(activityName)}">
                            ${image
                                ? `<img src="${escapeText(image)}" alt="">`
                                : `<span>✦</span>`
                            }
                        </div>

                        <div class="discord-card-item-info">
                            <div class="discord-card-title" title="${escapeText(activityName)}">
                                ${escapeText(activityName)}
                            </div>

                            ${details
                                ? `<div class="discord-card-subtitle">${escapeText(details)}</div>`
                                : ""
                            }

                            ${start
                                ? `<div class="discord-card-activity-time" data-start="${start}" data-verb="${verb}"></div>`
                                : ""
                            }
                        </div>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}


// discord card activity timer | {https://stackoverflow.com/questions/21294302/}

function activityTime(ms) {
    const seconds = Math.floor(Math.max(0, ms) / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);

    if (hours) return `${hours}h ${minutes}m`;
    if (minutes) return `${minutes}m`;

    return `${seconds}s`;
}

function updateActivityTime() {
    if (!discordCardIsOpen()) return;

    discordCard.querySelectorAll(".discord-card-activity-time").forEach(timer => {
        const elapsed = Date.now() - Number(timer.dataset.start);

        timer.textContent = `${timer.dataset.verb} for ${activityTime(elapsed)}`;
    });
}


// discord card spotify

function getSpotifyHTML(spotify) {
    if (!spotify) {
        return `
            <div class="discord-card-section">
                <div class="discord-card-label discord-card-spotify-label discord-card-spotify-inactive">
                    <span class="discord-card-spotify-indicator"></span>
                    LISTENING TO
                </div>

                <div class="discord-card-item">
                    <div class="discord-card-item-info">
                        <div class="discord-card-title">nothing right now</div>
                    </div>
                </div>
            </div>
        `;
    }

    const start = Number(spotify.timestamps?.start) || 0;
    const end = Number(spotify.timestamps?.end) || 0;

    const spotifyUrl = spotify.track_id
        ? `https://open.spotify.com/track/${encodeURIComponent(spotify.track_id)}`
        : null;

    const artists = (spotify.artist || "")
        .split(";")
        .map(name => name.trim())
        .filter(Boolean);

    const albumName = (spotify.album || spotify.song || "spotify").toLowerCase();

    return `
        <div class="discord-card-section">
            <div class="discord-card-label discord-card-spotify-label discord-card-spotify-active">
                <span class="discord-card-spotify-indicator"></span>
                LISTENING TO
            </div>

            <div class="discord-card-item discord-card-spotify">
                <div class="discord-card-image discord-card-spotify-art" title="${escapeText(albumName)}">
                    ${spotify.album_art_url
                        ? `<img src="${escapeText(spotify.album_art_url)}" alt="">`
                        : `<span>♪</span>`
                    }
                </div>

                <div class="discord-card-item-info">
                    <div class="discord-card-title">
                        ${spotifyUrl
                            ? `
                                <a class="discord-card-spotify-song-link"
                                    title="${escapeText(spotify.song)}"
                                    href="${escapeText(spotifyUrl)}"
                                    target="_blank"
                                    rel="noopener noreferrer">
                                    ${escapeText(spotify.song)}
                                </a>
                            `
                            : `
                                <span title="${escapeText(spotify.song)}">
                                    ${escapeText(spotify.song)}
                                </span>
                            `
                        }
                    </div>

                    <div class="discord-card-subtitle">
                        ${spotifyUrl
                            ? artists.map(name => `
                                <a class="discord-card-spotify-artist-link"
                                    title="${escapeText(name)}"
                                    href="https://open.spotify.com/search/${encodeURIComponent(name)}"
                                    target="_blank"
                                    rel="noopener noreferrer">${escapeText(name)}</a>
                            `).join(", ")
                            : escapeText(artists.join(", "))
                        }
                    </div>

                    <div class="discord-card-spotify-playing">
                        NOW PLAYING
                    </div>
                </div>
            </div>

            ${start && end && end > start ? `
                <div class="discord-card-spotify-progress" data-start="${start}" data-end="${end}">

                    <div class="discord-card-spotify-progress-track">
                        <div class="discord-card-spotify-progress-fill"></div>
                    </div>

                    <div class="discord-card-spotify-progress-times">
                        <span class="discord-card-spotify-elapsed">0:00</span>
                        <span class="discord-card-spotify-duration">0:00</span>
                    </div>
                </div>
            ` : ""}
        </div>
    `;
}


// discord card spotify progress

function songTime(ms) {
    const seconds = Math.floor(Math.max(0, ms) / 1000);
    const minutes = Math.floor(seconds / 60);

    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function updateSpotifyProgress() {
    if (!discordCardIsOpen()) return;

    const progress = discordCard.querySelector(".discord-card-spotify-progress");

    if (!progress) return;

    const start = Number(progress.dataset.start);
    const end = Number(progress.dataset.end);

    if (!start || end <= start) return;

    const duration = end - start;
    const elapsed = Math.max(0, Math.min(Date.now() - start, duration));

    progress.querySelector(".discord-card-spotify-progress-fill").style.width =
        `${elapsed / duration * 100}%`;

    progress.querySelector(".discord-card-spotify-elapsed").textContent = songTime(elapsed);
    progress.querySelector(".discord-card-spotify-duration").textContent = songTime(duration);
}


// discord card controls | {https://stackoverflow.com/questions/152975/}

function discordCardIsOpen() {
    return discordCard?.classList.contains("open");
}

function toggleDiscordCard(open) {
    if (!discordCard || !discordButton) return;

    discordCard.classList.toggle("open", open);
    discordButton.setAttribute("aria-expanded", String(open));

    if (open) {
        updateActivityTime();
        updateSpotifyProgress();
    }
}

if (discordButton && discordCard) {
    discordButton.setAttribute("aria-controls", "discord-card");
    discordButton.setAttribute("aria-expanded", "false");

    discordButton.addEventListener("click", () => {
        toggleDiscordCard(!discordCardIsOpen());
    });

    document.addEventListener("click", event => {
        if (!event.target.closest("#discord-widget")) {
            toggleDiscordCard(false);
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            toggleDiscordCard(false);
        }
    });
}


// fetch request handling | {https://stackoverflow.com/questions/46946380/}

async function fetchJSON(url, timeout = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
        const response = await fetch(url, {
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return await response.json();
    } finally {
        clearTimeout(timer);
    }
}


// lanyard presence requests

async function getPresence() {
    if (document.hidden || isFetchingPresence) return;

    isFetchingPresence = true;

    try {
        const data = await fetchJSON(`https://api.lanyard.rest/v1/users/${userId}`);

        if (!data.success || !data.data?.discord_user) {
            throw new Error("lanyard returned an unsuccessful response");
        }

        const nextPresence = data.data;

        await Promise.all(
            (nextPresence.activities || []).filter(showActivity).map(async activity => {
                if (!getActivityImage(activity) && activity.application_id) {
                    activity.application_icon = await getAppIcon(activity.application_id);
                }
            })
        );

        const newSnapshot = JSON.stringify([
            nextPresence.discord_status,
            nextPresence.discord_user,
            nextPresence.activities,
            nextPresence.spotify
        ]);

        presence = nextPresence;

        if (newSnapshot !== lastSnapshot) {
            updateDiscordButton();
            updateDiscordCard();

            lastSnapshot = newSnapshot;
        }
    } catch (error) {
        console.error("discord presence error:", error);

        if (!presence) {
            lastSnapshot = "";

            updateDiscordButton();
            updateDiscordCard();
        }
    } finally {
        isFetchingPresence = false;
    }
}


// initialize discord widget

function updateDisplay() {
    if (document.hidden) return;

    updateDiscordButtonTime();
    updateActivityTime();
    updateSpotifyProgress();
}

updateDisplay();
getPresence();

setInterval(updateDisplay, 1000);
setInterval(getPresence, 30000);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        updateDisplay();
        getPresence();
    }
});