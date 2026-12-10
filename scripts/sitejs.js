// written, collected and adapted from around the internet, take what you want :)
// original sources and related references are credited throughout.


import "./gallery.js";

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


// status

const status = document.getElementById("status");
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
    const text = statusText.querySelector(".status-marquee-text");

    if (!text) return;

    const distance = Math.max(0, text.scrollWidth - statusText.clientWidth);

    statusText.classList.toggle("marquee", distance > 0);

    text.style.setProperty("--marquee-distance", `-${distance}px`);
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

    } catch (error) {
        console.error("status error:", error);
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

if (status && statusTime && statusText) {
    loadStatus();
    loadStatusDate();

    setInterval(updateStatusTime, 60000);

    window.addEventListener("resize", updateStatusMarquee);
}



// spotify phone

const spotifyPhone = document.getElementById("spotify-phone");
const phoneToggle = document.getElementById("phone-toggle");
const phoneInner = document.getElementById("phone-inner");
const phoneContent = document.getElementById("phone-content");
const phoneBackdrop = document.getElementById("phone-backdrop");
const mobilePhoneToggle = document.getElementById("mobile-phone-toggle");

let playlistsLoaded = false;
let playlistsLoading = false;


// spotify phone controls

function openPhone() {
    if (spotifyPhone.classList.contains("open")) return;

    spotifyPhone.classList.add("open");
    phoneInner.inert = false;

    phoneToggle.title = "close music";
    phoneToggle.setAttribute("aria-expanded", "true");

    loadPlaylists();
}

function closePhone() {
    if (!spotifyPhone.classList.contains("open")) return;

    spotifyPhone.classList.remove("open");
    phoneInner.inert = true;

    phoneToggle.title = "my music";
    phoneToggle.setAttribute("aria-expanded", "false");
}

function togglePhone() {
    if (spotifyPhone.classList.contains("open")) {
        closePhone();
    } else {
        openPhone();
    }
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
            image.alt = "";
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


// initialize spotify phone

if (spotifyPhone && phoneToggle && phoneInner) {
    phoneToggle.addEventListener("click", togglePhone);
    mobilePhoneToggle?.addEventListener("click", openPhone);
    phoneBackdrop?.addEventListener("click", closePhone);

    phoneInner.inert = true;

    document.addEventListener("click", event => {
        if (!spotifyPhone.classList.contains("open")) return;

        if (!event.target.closest("#spotify-phone, #mobile-phone-toggle")) {
            closePhone();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closePhone();
        }
    });
}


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
                .replace(",", ".")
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

const gallerySound = new Audio(
    new URL("../audio/book-turn.mp3", import.meta.url).href
);

[tapSound, aquariumSound, gallerySound].forEach(sound => {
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
    } else if (event.target.closest("#gallery-button, #notebook-back, #notebook-forward")) {
        playSound(gallerySound);
    } else {
        playSound(tapSound);
    }
});


// credits popup

const creditsPage = document.getElementById("credits-page");
const creditsClose = document.getElementById("credits-close");
const creditsButton = document.getElementById("credits-button");

function openCredits() {
    if (!creditsPage || creditsPage.classList.contains("open")) return;

    creditsPage.inert = false;
    creditsPage.classList.add("open");
    document.body.classList.add("credits-open");
}

function closeCredits() {
    if (!creditsPage?.classList.contains("open")) return;

    creditsPage.classList.remove("open");
    document.body.classList.remove("credits-open");

    creditsPage.inert = true;
}

creditsButton?.addEventListener("click", openCredits);
creditsClose?.addEventListener("click", closeCredits);