// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


// lanyard widget + discord presence | {https://github.com/Phineas/lanyard, https://github.com/Melyguy/richpresencedisplay}


// html character escaping | {https://stackoverflow.com/questions/6234773/}

const escapeText = str => String(str ?? "").replace(/[&<">]/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;"
}[char]));

const userId = "384860738482733057";
const timeZone = "America/Chicago";

const discordCard = document.getElementById("discord-card");
const discordButton = document.getElementById("discord-button");
const avatar = document.getElementById("button-avatar");
const discordDot = document.getElementById("button-dot");
const clock = document.getElementById("button-time");


// custom tooltips | {https://manos.malihu.gr/style-my-tooltips-jquery-plugin/}

const initDiscordTooltips = () => {
    if (
        !discordCard ||
        typeof jQuery === "undefined" ||
        !jQuery.fn.style_my_tooltips
    ) {
        return;
    }

    jQuery(discordCard).find("[title]").style_my_tooltips({
        tip_follows_cursor: true,
        tip_delay_time: 100,
        tip_fade_speed: 200,
        attribute: "title"
    });
};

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

const activityVerbs = {
    0: "playing",
    1: "streaming",
    3: "watching",
    5: "competing"
};

const getAvatar = user => user.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith("a_") ? "gif" : "png"}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(user.id) >> 22n) % 6n)}.png`;

const getAvatarDecoration = user => {
    const asset = user.avatar_decoration_data?.asset;

    return asset
        ? `https://cdn.discordapp.com/avatar-decoration-presets/${encodeURIComponent(asset)}.png?size=160`
        : null;
};


// fetch request handling | {https://stackoverflow.com/questions/46946380/}

const fetchJSON = async (url, timeout = 10000) => {
    const controller = new AbortController();

    const timer = setTimeout(
        () => controller.abort(),
        timeout
    );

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
};

const getAppIcon = async id => {
    if (!id) return null;
    if (iconCache.has(id)) return iconCache.get(id);

    const request = fetchJSON(
        `https://discord.com/api/v10/applications/${id}/rpc`
    )
        .then(app => app.icon
            ? `https://cdn.discordapp.com/app-icons/${app.id}/${app.icon}.png`
            : null
        )
        .catch(error => {
            iconCache.delete(id);

            console.error("Application icon error:", error);

            return null;
        });

    iconCache.set(id, request);

    return request;
};

const getActivityImage = activity => {
    const image = activity.assets?.large_image ||
        activity.assets?.small_image;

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
};


// duration formatting | {https://stackoverflow.com/questions/21294302/}

const songTime = ms => {
    const seconds = Math.floor(Math.max(0, ms) / 1000);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const activityTime = ms => {
    const seconds = Math.floor(Math.max(0, ms) / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);

    return hours
        ? `${hours}h ${minutes}m`
        : minutes
            ? `${minutes}m`
            : `${seconds}s`;
};

const showActivity = activity => {
    return activity.type !== 2 && activity.type !== 4;
};


// discord button

const updateButton = () => {
    if (!discordDot || !avatar) return;

    const status = discordStatusNames[
        presence?.discord_status
    ] || "offline";

    discordDot.className = `presence-dot status-${status}`;

    if (presence?.discord_user) {
        const image = getAvatar(presence.discord_user);

        if (avatar.src !== image) {
            avatar.src = image;
        }
    }
};


// discord profile badges | {https://github.com/Riyoway/discord-badges-assets}

const badgeCDN = "https://cdn.jsdelivr.net/gh/Riyoway/discord-badges-assets@main/assets/profile/";

const discordBadges = [
    {
        flag: 1 << 0,
        name: "discord staff",
        icon: "discord-staff.svg"
    },
    {
        flag: 1 << 1,
        name: "partnered server owner",
        icon: "partnered-server-owner.svg"
    },
    {
        flag: 1 << 2,
        name: "hypesquad events",
        icon: "hypesquad-events.svg"
    },
    {
        flag: 1 << 3,
        name: "bug hunter",
        icon: "bug-hunter-level-1.svg"
    },
    {
        flag: 1 << 6,
        name: "hypesquad bravery",
        icon: "hypesquad-bravery.svg"
    },
    {
        flag: 1 << 7,
        name: "hypesquad brilliance",
        icon: "hypesquad-brilliance.svg"
    },
    {
        flag: 1 << 8,
        name: "hypesquad balance",
        icon: "hypesquad-balance.svg"
    },
    {
        flag: 1 << 9,
        name: "early supporter",
        icon: "early-supporter.svg"
    },
    {
        flag: 1 << 14,
        name: "gold bug hunter",
        icon: "bug-hunter-level-2.svg"
    },
    {
        flag: 1 << 17,
        name: "early verified developer",
        icon: "early-verified-bot-developer.svg"
    },
    {
        flag: 1 << 18,
        name: "moderator programs alumni",
        icon: "moderator-programs-alumni.svg"
    }
];


// manually configured badges

const manualBadges = [
    // {
    //     name: "discord nitro",
    //     icon: "discord-nitro.svg"
    // },
    // {
    //     name: "originally known as",
    //     icon: "legacy-username.png"
    // },
    // {
    //     name: "completed a quest",
    //     icon: "completed-a-quest.png"
    // }
];

const badgesHTML = user => {
    const flags = Number(user.public_flags ?? 0);

    const badges = [
        ...discordBadges.filter(badge => flags & badge.flag),
        ...manualBadges
    ];

    if (!badges.length) return "";

    return `
        <div class="presence-badges">
            ${badges.map(badge => `
                <img class="presence-badge"
                    src="${escapeText(new URL(badge.icon, badgeCDN).href)}"
                    title="${escapeText(badge.name)}"
                    alt="${escapeText(badge.name)}"
                    decoding="async">
            `).join("")}
        </div>
    `;
};


// activity

const activityHTML = activities => {
    if (!activities.length) {
        return `
            <div class="presence-section">
                <div class="presence-section-label">ACTIVITY</div>

                <div class="presence-item">
                    <div class="presence-item-info">
                        <div class="presence-item-title">
                            nothing right now
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    return `
        <div class="presence-section">
            <div class="presence-section-label">ACTIVITY</div>

            ${activities.map(activity => {
                const image = getActivityImage(activity);

                const details = [
                    activity.details,
                    activity.state
                ].filter(Boolean).join(" · ");

                const start = Number(activity.timestamps?.start) || 0;

                const verb = activityVerbs[
                    activity.type
                ] || "playing";

                const activityName = activity.name || "Unknown activity";

                return `
                    <div class="presence-item">
                        <div class="presence-item-image" title="${escapeText(activityName)}">
                            ${image
                                ? `<img src="${escapeText(image)}" alt="">`
                                : `<span>🎮</span>`
                            }
                        </div>

                        <div class="presence-item-info">
                            <div class="presence-item-title" title="${escapeText(activityName)}">
                                ${escapeText(activityName)}
                            </div>

                            ${details
                                ? `<div class="presence-item-subtitle">${escapeText(details)}</div>`
                                : ""
                            }

                            ${start
                                ? `<div class="activity-duration" data-start="${start}" data-verb="${verb}"></div>`
                                : ""
                            }
                        </div>
                    </div>
                `;
            }).join("")}
        </div>
    `;
};


// spotify

const spotifyHTML = spotify => {
    if (!spotify) {
        return `
            <div class="presence-section">
                <div class="presence-section-label spotify-label spotify-inactive">
                    <span class="spotify-indicator"></span>
                    LISTENING TO
                </div>

                <div class="presence-item">
                    <div class="presence-item-info">
                        <div class="presence-item-title">
                            nothing right now
                        </div>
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

    const albumName = (
        spotify.album ||
        spotify.song ||
        "spotify"
    ).toLowerCase();

    return `
        <div class="presence-section">
            <div class="presence-section-label spotify-label spotify-active">
                <span class="spotify-indicator"></span>
                LISTENING TO
            </div>

            <div class="presence-item spotify-item">
                <div class="presence-item-image spotify-art" title="${escapeText(albumName)}">
                    ${spotify.album_art_url
                        ? `<img src="${escapeText(spotify.album_art_url)}" alt="">`
                        : `<span>🎵</span>`
                    }
                </div>

                <div class="presence-item-info">
                    <div class="presence-item-title">
                        ${spotifyUrl
                            ? `
                                <a class="spotify-song-link"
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

                    <div class="presence-item-subtitle">
                        ${spotifyUrl
                            ? artists.map(name => `
                                <a class="spotify-artist-link"
                                    title="${escapeText(name)}"
                                    href="https://open.spotify.com/search/${encodeURIComponent(name)}"
                                    target="_blank"
                                    rel="noopener noreferrer">${escapeText(name)}</a>
                            `).join(", ")
                            : escapeText(artists.join(", "))
                        }
                    </div>

                    <div class="spotify-now-playing">
                        NOW PLAYING
                    </div>
                </div>
            </div>

            ${start && end && end > start ? `
                <div class="spotify-progress"
                    data-start="${start}"
                    data-end="${end}">

                    <div class="spotify-progress-track">
                        <div class="spotify-progress-fill"></div>
                    </div>

                    <div class="spotify-progress-times">
                        <span class="spotify-elapsed">0:00</span>
                        <span class="spotify-duration">0:00</span>
                    </div>
                </div>
            ` : ""}
        </div>
    `;
};


// activity timers and spotify progress

const cardIsOpen = () => {
    return discordCard?.classList.contains("open");
};

const updateTimers = () => {
    if (!cardIsOpen()) return;

    discordCard.querySelectorAll(".activity-duration")
        .forEach(timer => {
            const elapsed = Date.now() - Number(timer.dataset.start);

            timer.textContent = `${timer.dataset.verb} for ${activityTime(elapsed)}`;
        });
};

const updateProgress = () => {
    if (!cardIsOpen()) return;

    const progress = discordCard.querySelector(".spotify-progress");

    if (!progress) return;

    const start = Number(progress.dataset.start);
    const end = Number(progress.dataset.end);

    if (!start || end <= start) return;

    const duration = end - start;

    const elapsed = Math.max(
        0,
        Math.min(Date.now() - start, duration)
    );

    progress.querySelector(".spotify-progress-fill").style.width =
        `${elapsed / duration * 100}%`;

    progress.querySelector(".spotify-elapsed").textContent =
        songTime(elapsed);

    progress.querySelector(".spotify-duration").textContent =
        songTime(duration);
};


// discord card

const updateCard = () => {
    if (!discordCard) return;

    if (!presence?.discord_user) {
        discordCard.innerHTML = `
            <div class="presence-empty">
                discord status unavailable
            </div>

            ${activityHTML([])}
            ${spotifyHTML(null)}
        `;

        return;
    }

    const user = presence.discord_user;
    const decoration = getAvatarDecoration(user);

    const status = discordStatusNames[
        presence.discord_status
    ] || "offline";

    const name = user.global_name || user.username;

    const activities = (
        presence.activities || []
    ).filter(showActivity);

    discordCard.innerHTML = `
        <div class="presence-compact">
            <div class="presence-profile">
                <div class="presence-profile-avatar">
                    <img src="${escapeText(getAvatar(user))}" alt="">

                    ${decoration ? `
                        <img class="presence-avatar-decoration"
                            src="${escapeText(decoration)}"
                            alt="">
                    ` : ""}

                    <span class="presence-dot status-${status}"></span>
                </div>

                <div class="presence-profile-info">
                    <div class="presence-name">
                        ${escapeText(name)}
                    </div>

                    <div class="presence-tag" title="friend me on discord :)">
                        @${escapeText(user.username)}
                    </div>

                    ${badgesHTML(user)}

                    <div class="presence-status status-text-${status}">
                        ${escapeText(status)}
                    </div>
                </div>
            </div>

            ${activityHTML(activities)}
            ${spotifyHTML(presence.spotify)}
        </div>
    `;

    initDiscordTooltips();
    updateTimers();
    updateProgress();
};


// local time | {https://stackoverflow.com/questions/8207655/}

const clockFormatter = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone
});

const updateClock = () => {
    if (!clock) return;

    clock.textContent = clockFormatter.format(new Date());
};


// discord presence requests

const getPresence = async () => {
    if (document.hidden || isFetchingPresence) return;

    isFetchingPresence = true;

    try {
        const data = await fetchJSON(
            `https://api.lanyard.rest/v1/users/${userId}`
        );

        if (!data.success || !data.data?.discord_user) {
            throw new Error(
                "Lanyard returned an unsuccessful response"
            );
        }

        const nextPresence = data.data;

        await Promise.all(
            (nextPresence.activities || [])
                .filter(showActivity)
                .map(async activity => {
                    if (
                        !getActivityImage(activity) &&
                        activity.application_id
                    ) {
                        activity.application_icon =
                            await getAppIcon(activity.application_id);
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
            updateButton();
            updateCard();

            lastSnapshot = newSnapshot;
        }
    } catch (error) {
        console.error("Discord presence error:", error);

        if (!presence) {
            lastSnapshot = "";

            updateButton();
            updateCard();
        }
    } finally {
        isFetchingPresence = false;
    }
};


// discord card controls | {https://stackoverflow.com/questions/152975/}

const toggleCard = open => {
    if (!discordCard || !discordButton) return;

    discordCard.classList.toggle("open", open);

    discordButton.setAttribute(
        "aria-expanded",
        String(open)
    );

    if (open) {
        updateTimers();
        updateProgress();
    }
};

if (discordButton && discordCard) {
    discordButton.setAttribute("aria-controls", "discord-card");
    discordButton.setAttribute("aria-expanded", "false");

    discordButton.addEventListener("click", () => {
        toggleCard(!cardIsOpen());
    });

    document.addEventListener("click", event => {
        if (event.target.closest(".c2")) return;

        if (!event.target.closest("#discord-presence")) {
            toggleCard(false);
        }
    });

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            !document.querySelector(".c2")
        ) {
            toggleCard(false);
        }
    });
}


// initialize discord widget

const updateDisplay = () => {
    if (document.hidden) return;

    updateClock();
    updateTimers();
    updateProgress();
};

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