// written, collected and adapted from around the internet, take what you want :)
// original sources and related references are credited throughout.


// custom tooltips | {https://manos.malihu.gr/style-my-tooltips-jquery-plugin/}

if (typeof jQuery !== "undefined" && jQuery.fn.style_my_tooltips) {
    jQuery(document).ready(function () {
        jQuery("[title]").style_my_tooltips({
            tip_follows_cursor: true,
            tip_delay_time: 100,
            tip_fade_speed: 200,
            attribute: "title"
        });
    });
}


// loading screen

const loader = document.getElementById("loading-screen");
let loaderFinished = false;

function hideLoader() {
    if (loaderFinished) return;

    loaderFinished = true;

    if (!loader) {
        document.body.classList.add("loaded", "animations-finished");
        return;
    }

    setTimeout(() => {
        loader.classList.add("hidden");

        setTimeout(() => {
            document.body.classList.add("loaded");

            setTimeout(() => {
                document.body.classList.add("animations-finished");
            }, 1800);

        }, 800);
    }, 900);
}

if (document.readyState === "complete") {
    hideLoader();
} else {
    window.addEventListener("load", hideLoader, { once: true });
    setTimeout(hideLoader, 6000);
}


// rotate background on refresh

const backgrounds = Array.from({ length: 5 }, (_, index) =>
    new URL(`../images/background-${index + 1}.jpg`, import.meta.url).href
);

let backgroundIndex = 0;

try {
    const lastIndex = Number.parseInt(localStorage.getItem("last_index"), 10);

    if (Number.isFinite(lastIndex)) {
        backgroundIndex = ((lastIndex + 1) % backgrounds.length + backgrounds.length) % backgrounds.length;
    }

    localStorage.setItem("last_index", String(backgroundIndex));

} catch {
    backgroundIndex = Math.floor(Math.random() * backgrounds.length);
}

document.body.style.setProperty("--background-url", `url("${backgrounds[backgroundIndex]}")`);


// status cloud

const statusCloud = document.getElementById("status-cloud");
const statusTime = document.getElementById("status-time");
const statusText = document.getElementById("status-text");

let statusDate = null;


// status timestamp

function updateStatusTime() {
    if (!statusDate) return;

    const seconds = Math.max(0, Math.floor((Date.now() - statusDate.getTime()) / 1000));
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
        statusTime.textContent = `${days} ${days === 1 ? "day" : "days"} ago`;
    } else if (hours > 0) {
        statusTime.textContent = `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    } else if (minutes > 0) {
        statusTime.textContent = `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
    } else {
        statusTime.textContent = "just now";
    }
}


// status marquee | {https://stackoverflow.com/questions/48322031/}

function updateStatusMarquee() {
    const text = statusText?.querySelector(".status-marquee-text");

    if (!text || !statusText.clientWidth) return;

    const distance = Math.max(
        0,
        Math.max(text.offsetWidth, text.scrollWidth) - statusText.clientWidth
    );

    text.style.setProperty("--marquee-distance", `${-distance}px`);
    statusText.classList.toggle("marquee", distance > 0);
}


// load status

async function loadStatus() {
    try {
        const response = await fetch(
            new URL("../json/status.json", import.meta.url),
            { cache: "no-cache" }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const text = document.createElement("span");

        text.className = "status-marquee-text";
        text.textContent = data.text || "no status yet.";

        statusText.replaceChildren(text);

        requestAnimationFrame(updateStatusMarquee);
        document.fonts?.ready.then(updateStatusMarquee);

        if (typeof ResizeObserver !== "undefined") {
            const textObserver = new ResizeObserver(updateStatusMarquee);
            textObserver.observe(text);
        }

    } catch (error) {
        console.error("status error:", error);

        statusText.classList.remove("marquee");
        statusText.textContent = "couldn't load status.";
    }
}


// status date update | {https://stackoverflow.com/questions/67745637/}

async function loadStatusDate() {
    try {
        const response = await fetch(
            "https://api.github.com/repos/sykiee/sykiee.github.io/commits?path=json/status.json&per_page=1"
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const date = new Date(data[0]?.commit.committer.date);

        if (!Number.isFinite(date.getTime())) {
            throw new Error("invalid status date");
        }

        statusDate = date;

        updateStatusTime();

    } catch (error) {
        console.error("status date error:", error);
        statusTime.textContent = "unknown";
    }
}


// initialize status cloud

if (statusCloud && statusText) {
    loadStatus();

    window.addEventListener("resize", updateStatusMarquee);
    window.addEventListener("load", updateStatusMarquee, { once: true });

    statusCloud.addEventListener("transitionend", updateStatusMarquee);

    if (typeof ResizeObserver !== "undefined") {
        const statusObserver = new ResizeObserver(updateStatusMarquee);
        statusObserver.observe(statusText);
    }
}

if (statusCloud && statusTime) {
    loadStatusDate();

    setInterval(updateStatusTime, 60000);
}


// phone

const phonePopup = document.getElementById("phone-popup");
const phoneButton = document.getElementById("phone-button");
const phoneClose = document.getElementById("phone-close");
const phoneContent = document.getElementById("phone-content");

let playlistsLoaded = false;
let playlistsLoading = false;


// phone controls

function openPhone() {
    if (!phonePopup || phonePopup.classList.contains("open")) return;

    phonePopup.classList.add("open");
    document.body.classList.add("phone-open");

    loadPlaylists();
}

function closePhone() {
    if (!phonePopup?.classList.contains("open")) return;

    phonePopup.classList.remove("open");
    document.body.classList.remove("phone-open");
}


// spotify playlists | {https://developer.spotify.com/documentation/embeds/reference/oembed}

async function createPlaylist(playlist) {
    const link = document.createElement("a");

    link.className = "phone-playlist";
    link.href = playlist.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const info = document.createElement("div");
    info.className = "phone-playlist-info";

    const name = document.createElement("span");
    name.className = "phone-playlist-name";

    try {
        const response = await fetch(
            `https://open.spotify.com/oembed?url=${encodeURIComponent(playlist.url)}`,
            {
                signal: AbortSignal.timeout(10000)
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (data.thumbnail_url) {
            const image = document.createElement("img");

            image.src = data.thumbnail_url;
            image.loading = "lazy";
            image.decoding = "async";

            link.appendChild(image);
        }

        name.textContent = data.title || "spotify playlist";

    } catch (error) {
        console.error("playlist error:", error);

        name.textContent = "open playlist ↗";
    }

    info.appendChild(name);

    if (playlist.description) {
        const description = document.createElement("span");

        description.className = "phone-playlist-description";
        description.textContent = playlist.description;

        info.appendChild(description);
    }

    link.appendChild(info);

    return link;
}


// load playlists | {https://stackoverflow.com/questions/31710768/}

async function loadPlaylists() {
    if (!phoneContent || playlistsLoaded || playlistsLoading) return;

    playlistsLoading = true;
    phoneContent.textContent = "loading playlists...";

    try {
        const response = await fetch(
            new URL("../json/playlists.json", import.meta.url),
            {
                cache: "no-cache",
                signal: AbortSignal.timeout(10000)
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const playlists = await response.json();

        if (!Array.isArray(playlists)) {
            throw new Error("invalid playlist data");
        }

        const validPlaylists = playlists.filter(
            playlist => typeof playlist?.url === "string"
                && playlist.url.trim()
        );

        const items = await Promise.all(
            validPlaylists.map(createPlaylist)
        );

        phoneContent.replaceChildren(...items);

        if (!items.length) {
            phoneContent.textContent = "no playlists yet.";
        }

        playlistsLoaded = true;

    } catch (error) {
        console.error("playlists error:", error);

        phoneContent.textContent =
            "couldn't load playlists. reopen to try again.";

    } finally {
        playlistsLoading = false;
    }
}


// initialize phone

phoneButton?.addEventListener("click", openPhone);
phoneClose?.addEventListener("click", closePhone);

phonePopup?.addEventListener("click", event => {
    if (
        event.target === phonePopup ||
        event.target.id === "phone-layout"
    ) {
        closePhone();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closePhone();
    }
});


// notepad tabs

const notepadTabs = document.querySelectorAll(".notepad-tab");
const notepadContent = document.getElementById("notepad-content");
const notepadUpdates = document.getElementById("notepad-updates");
const notepadCurrently = document.getElementById("notepad-currently");
const notepadButtons = document.getElementById("notepad-buttons");

notepadTabs.forEach(tab => {
    tab.addEventListener("click", () => {
        notepadTabs.forEach(button => {
            button.classList.toggle("active", button === tab);
        });

        if (notepadUpdates) notepadUpdates.hidden = tab.id !== "updates-tab";
        if (notepadCurrently) notepadCurrently.hidden = tab.id !== "currently-tab";
        if (notepadButtons) notepadButtons.hidden = tab.id !== "buttons-tab";

        if (notepadContent) notepadContent.scrollTop = 0;
    });
});


// load currently

async function loadCurrently() {
    if (!notepadCurrently) return;

    try {
        const response = await fetch(
            new URL("../json/currently.json", import.meta.url),
            { cache: "no-cache" }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        const fields = [
            ["playing", "playing"],
            ["watching", "watching"],
            ["reading", "reading"],
            ["working", "working on"]
        ];

        notepadCurrently.replaceChildren();

        fields.forEach(([key, label]) => {
            if (typeof data[key] !== "string" || !data[key].trim()) return;

            const paragraph = document.createElement("p");
            const heading = document.createElement("b");

            heading.textContent = `${label}: `;

            paragraph.append(
                heading,
                document.createTextNode(data[key])
            );

            notepadCurrently.appendChild(paragraph);
        });

        if (!notepadCurrently.children.length) {
            notepadCurrently.textContent = "nothing here yet.";
        }

    } catch (error) {
        console.error("currently error:", error);
        notepadCurrently.textContent = "couldn't load currently.";
    }
}

loadCurrently();


// currently last updated

const currentlyDate = document.getElementById("notepad-currently-date");

async function updateCurrentlyDate() {
    if (!currentlyDate) return;

    try {
        const response = await fetch(
            "https://api.github.com/repos/sykiee/sykiee.github.io/commits?path=json/currently.json&per_page=1"
        );

        if (!response.ok) throw new Error("couldn't fetch date");

        const commits = await response.json();
        const date = new Date(commits[0].commit.committer.date);

        const formatted = date.toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "2-digit",
            timeZone: "America/Chicago"
        }).replace(/,?\s+/g, ". ").toLowerCase();

        currentlyDate.textContent = `last updated: ${formatted}`;

    } catch {
        currentlyDate.textContent = "last updated: unknown";
    }
}

updateCurrentlyDate();


// footer date update | {https://stackoverflow.com/questions/67745637/}

const lastUpdated = document.getElementById("last-updated");

if (lastUpdated) {
    fetch("https://api.github.com/repos/sykiee/sykiee.github.io/commits?per_page=1")
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            return response.json();
        })
        .then(data => {
            const date = new Date(data[0].commit.committer.date)
                .toLocaleDateString("en-US", {
                    month: "short",
                    day: "2-digit",
                    year: "2-digit",
                    timeZone: "America/Chicago"
                })
                .replace(/,?\s+/g, ". ")
                .toLowerCase();

            lastUpdated.textContent = date;
        })
        .catch(() => {
            lastUpdated.textContent = "unknown";
        });
}


// sound effects | {https://stackoverflow.com/questions/71462733/, https://stackoverflow.com/questions/8489710/}

const tapSound = new Audio(
    new URL("../audio/tap.mp3", import.meta.url).href
);

const aquariumSound = new Audio(
    new URL("../audio/fish-swim.ogg", import.meta.url).href
);

const journalSound = new Audio(
    new URL("../audio/book-turn.mp3", import.meta.url).href
);

[tapSound, aquariumSound, journalSound].forEach(sound => {
    sound.preload = "auto";
    sound.volume = 0.25;
});

function playSound(sound) {
    sound.currentTime = 0;

    sound.play().catch(error => {
        console.error("audio playback error:", error);
    });
}

document.addEventListener("click", event => {
    if (event.target.closest("#aquarium-button")) {
        playSound(aquariumSound);
    } else if (event.target.closest("#journal-icon, .journal-entry, #journal-archive-tab, #journal-entry-tab")) {
        playSound(journalSound);
    } else {
        playSound(tapSound);
    }
});


// clipboard popup

const clipboardPopup = document.getElementById("clipboard-popup");
const clipboardClose = document.getElementById("clipboard-close");
const clipboardButton = document.getElementById("clipboard-button");

function openClipboard() {
    if (!clipboardPopup || clipboardPopup.classList.contains("open")) return;

    clipboardPopup.classList.add("open");
    document.body.classList.add("clipboard-open");
}

function closeClipboard() {
    if (!clipboardPopup?.classList.contains("open")) return;

    clipboardPopup.classList.remove("open");
    document.body.classList.remove("clipboard-open");
}

clipboardButton?.addEventListener("click", openClipboard);
clipboardClose?.addEventListener("click", closeClipboard);

clipboardPopup?.addEventListener("click", event => {
    if (event.target === clipboardPopup) {
        closeClipboard();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeClipboard();
    }
});
