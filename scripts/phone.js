// written, collected and adapted from around the internet, take what you want :)
// original sources and related references are credited throughout.


import { fetchJSON, siteURL } from "./site.js";


// phone music | {https://developer.spotify.com/personal/documentation/web-api/}

const phone = document.getElementById("phone");
const phoneStatus = document.getElementById("phone-status");
const phoneEmpty = document.getElementById("phone-empty");
const phoneTrack = document.getElementById("phone-track");
const phoneAlbumLink = document.getElementById("phone-album-link");
const phoneAlbumArt = document.getElementById("phone-album-art");
const phoneSong = document.getElementById("phone-song");
const phoneArtist = document.getElementById("phone-artist");
const phonePlayback = document.getElementById("phone-playback");
const phonePlaySymbol = document.getElementById("phone-play-symbol");
const phoneProgress = document.getElementById("phone-progress");
const phoneElapsed = document.getElementById("phone-elapsed");
const phoneDuration = document.getElementById("phone-duration");

const spotifyWorkerURL = "https://syki-spotify.majorly08.workers.dev";

let currentPhoneSong = null;
let phoneRequestPending = false;
let showPhoneAlbum = false;
let displayedPhoneTrack = null;


// phone time formatting

function formatPhoneTime(milliseconds) {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}


// phone text marquee

function updatePhoneMarquee() {
    [phoneSong, phoneArtist].forEach(element => {
        const text = element?.querySelector(".phone-marquee-text");

        if (!text || !element.clientWidth) return;

        const distance = Math.max(
            0,
            text.scrollWidth - element.clientWidth
        );

        element.style.setProperty(
            "--marquee-distance",
            `${-distance}px`
        );

        element.style.setProperty(
            "--marquee-duration",
            `${Math.max(4, distance / 20)}s`
        );

        element.classList.toggle("marquee", distance > 0);
    });
}

function setPhoneMarquee(element, value) {
    if (
        element.textContent === value &&
        element.querySelector(".phone-marquee-text")
    ) return;

    const text = document.createElement("span");

    text.className = "phone-marquee-text";
    text.textContent = value;

    element.classList.remove("marquee");
    element.replaceChildren(text);
}


// phone album display

function getPhoneAlbumName(song) {
    const candidates = [
        song.album_name,
        song.album_title,
        typeof song.album === "string" ? song.album : song.album?.name
    ];

    return candidates.find(value =>
        typeof value === "string" && value.trim()
    ) || "album unavailable";
}

function updatePhoneTrackText(song) {
    const album = getPhoneAlbumName(song);

    setPhoneMarquee(
        phoneSong,
        showPhoneAlbum ? album : song.song
    );

    setPhoneMarquee(phoneArtist, song.artist);

    if (phoneAlbumLink) {
        phoneAlbumLink.dataset.tooltip = album;

        phoneAlbumLink.setAttribute(
            "aria-pressed",
            String(showPhoneAlbum)
        );
    }

    requestAnimationFrame(updatePhoneMarquee);
}

phoneAlbumLink?.addEventListener("click", event => {
    event.preventDefault();

    if (!currentPhoneSong?.track) return;

    if (
        matchMedia("(min-width: 701px)").matches &&
        !phone.classList.contains("expanded")
    ) return;

    showPhoneAlbum = !showPhoneAlbum;

    updatePhoneTrackText(currentPhoneSong.track);
});


// phone song display

function displayPhoneSong(song, playing = false, message = "") {
    phoneStatus.textContent = message || (
        song
            ? playing ? "♫ now playing" : "♫ last played"
            : "nothing playing yet"
    );

    if (phonePlaySymbol) {
        phonePlaySymbol.textContent = playing ? "❚❚" : "▶";
    }

    const url = typeof song?.track_id === "string" &&
        /^[a-zA-Z0-9]+$/.test(song.track_id)
        ? `https://open.spotify.com/track/${song.track_id}`
        : null;

    document.querySelectorAll("#phone-controls a").forEach(link => {
        link.href = url || "https://open.spotify.com/";
        link.removeAttribute("aria-disabled");
    });

    const source = document.getElementById("phone-source");

    if (source) {
        source.href = url || "https://open.spotify.com/";
    }

    phoneTrack.hidden = !song;
    phonePlayback.hidden = true;

    if (phoneEmpty) {
        phoneEmpty.hidden = Boolean(song);
    }

    if (!song) {
        displayedPhoneTrack = null;
        showPhoneAlbum = false;

        if (phoneAlbumLink) {
            phoneAlbumLink.dataset.tooltip = "album unavailable";
            phoneAlbumLink.setAttribute("aria-pressed", "false");
        }

        if (phoneEmpty) {
            phoneEmpty.querySelector("p").textContent =
                "waiting for a song...";
        }

        phoneAlbumArt.removeAttribute("src");
        phoneAlbumArt.hidden = true;

        return;
    }

    const trackKey = song.track_id ||
        JSON.stringify([song.song, song.artist]);

    if (trackKey !== displayedPhoneTrack) {
        displayedPhoneTrack = trackKey;
        showPhoneAlbum = false;
    }

    updatePhoneTrackText(song);

    if (
        typeof song.album_art_url === "string" &&
        song.album_art_url.startsWith("https://")
    ) {
        if (phoneAlbumArt.getAttribute("src") !== song.album_art_url) {
            phoneAlbumArt.hidden = false;
            phoneAlbumArt.src = song.album_art_url;
        }
    } else {
        phoneAlbumArt.removeAttribute("src");
        phoneAlbumArt.hidden = true;
    }
}


// phone playback progress

function updatePhoneProgress() {
    if (!currentPhoneSong?.track) return;

    const { track, state, progress_ms, sampled_at } = currentPhoneSong;
    const duration = track.duration_ms;

    if (
        !["playing", "paused"].includes(state) ||
        !Number.isFinite(duration) ||
        duration <= 0
    ) {
        phonePlayback.hidden = true;
        return;
    }

    const extra = state === "playing" && Number.isFinite(sampled_at)
        ? Math.max(0, Date.now() - sampled_at)
        : 0;

    const elapsed = Math.max(
        0,
        Math.min(duration, (Number(progress_ms) || 0) + extra)
    );

    phonePlayback.hidden = false;
    phoneProgress.value = (elapsed / duration) * 100;
    phoneElapsed.textContent = formatPhoneTime(elapsed);
    phoneDuration.textContent = formatPhoneTime(duration);
}


// load phone music

async function loadPhoneSong() {
    if (phoneRequestPending || document.hidden) return;

    phoneRequestPending = true;

    try {
        if (spotifyWorkerURL.includes("YOUR-WORKER")) {
            currentPhoneSong = null;
            displayPhoneSong(null, false, "spotify not connected yet");
            return;
        }

        const response = await fetch(
            spotifyWorkerURL.replace(/\/$/, "") + "/now-playing",
            {
                cache: "no-store",
                signal: AbortSignal.timeout(20000)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            currentPhoneSong = null;

            displayPhoneSong(
                null,
                false,
                result.state === "disabled"
                    ? "music display is off"
                    : "music unavailable"
            );

            if (phoneEmpty) {
                phoneEmpty.querySelector("p").textContent =
                    "spotify is not available right now.";
            }

            return;
        }

        if (
            ["playing", "paused", "last-played"].includes(result.state) &&
            typeof result.track?.song === "string" &&
            typeof result.track?.artist === "string"
        ) {
            currentPhoneSong = result;

            const playing = result.state === "playing";

            const message = playing
                ? "♫ now playing"
                : result.state === "paused"
                    ? "♫ paused"
                    : "♫ last played";

            displayPhoneSong(result.track, playing, message);
            updatePhoneProgress();

        } else {
            currentPhoneSong = null;
            displayPhoneSong(null, false, "nothing playing");
        }

    } catch {
        currentPhoneSong = null;
        displayPhoneSong(null, false, "music unavailable");

        if (phoneEmpty) {
            phoneEmpty.querySelector("p").textContent =
                "couldn't connect to spotify.";
        }

    } finally {
        phoneRequestPending = false;
    }
}


// spotify attribution

function addSpotifyAttribution() {
    const controls = document.getElementById("phone-controls");

    if (!controls || document.getElementById("phone-source")) return;

    const link = document.createElement("a");

    link.id = "phone-source";
    link.className = "phone-spotify-source";
    link.href = "https://open.spotify.com/";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Spotify";

    const image = document.createElement("img");

    image.alt = "Spotify";

    image.addEventListener("load", () => {
        link.replaceChildren(image);
    }, { once: true });

    image.src = siteURL("images/spotify-icon2.png");

    controls.insertAdjacentElement("afterend", link);


    // playlist attribution

    const playlists = document.getElementById("phone-playlists");

    if (playlists) {
        const playlistSource = document.createElement("a");

        playlistSource.className = "phone-spotify-source";
        playlistSource.href = "https://open.spotify.com/";
        playlistSource.target = "_blank";
        playlistSource.rel = "noopener noreferrer";
        playlistSource.textContent = "Spotify";

        const playlistIcon = document.createElement("img");

        playlistIcon.alt = "Spotify";

        playlistIcon.addEventListener("load", () => {
            playlistSource.replaceChildren(playlistIcon);
        }, { once: true });

        playlistIcon.src = siteURL("images/spotify-icon2.png");

        const backButton = playlists.querySelector("#phone-show-player");

        if (backButton) {
            backButton.insertAdjacentElement("afterend", playlistSource);
        } else {
            playlists.prepend(playlistSource);
        }
    }
}


// initialize phone music

if (
    phone &&
    phoneStatus &&
    phoneTrack &&
    phoneAlbumArt &&
    phoneSong &&
    phoneArtist &&
    phonePlayback &&
    phoneProgress &&
    phoneElapsed &&
    phoneDuration
) {
    phoneAlbumArt.addEventListener("error", () => {
        phoneAlbumArt.hidden = true;
    });

    try {
        localStorage.removeItem("last-song-384860738482733057");
    } catch { }

    addSpotifyAttribution();

    loadPhoneSong();

    setInterval(loadPhoneSong, 30000);
    setInterval(updatePhoneProgress, 1000);

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            updatePhoneProgress();
            loadPhoneSong();
        }
    });

    window.addEventListener("resize", updatePhoneMarquee);

    if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(updatePhoneMarquee);

        [phoneTrack, phoneSong, phoneArtist].forEach(element => {
            observer.observe(element);
        });
    }

    document.fonts?.ready.then(updatePhoneMarquee);
}


// phone playlists

const phoneContent = document.getElementById("phone-content");
const phoneNowPlaying = document.getElementById("phone-now-playing");
const phonePlaylists = document.getElementById("phone-playlists");
const phonePlaylistList = document.getElementById("phone-playlist-list");
const phoneShowPlaylists = document.getElementById("phone-show-playlists");
const phoneShowPlayer = document.getElementById("phone-show-player");

let playlistsLoaded = false;
let playlistsLoading = false;


// spotify playlists | {https://developer.spotify.com/documentation/embeds/reference/oembed}

function createPlaylist(playlist) {
    const link = document.createElement("a");
    const info = document.createElement("div");
    const name = document.createElement("span");

    link.className = "phone-playlist";
    link.href = playlist.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    info.className = "phone-playlist-info";
    name.className = "phone-playlist-name";
    name.textContent = playlist.title || "spotify playlist ↗";

    info.appendChild(name);

    if (playlist.description) {
        const description = document.createElement("span");

        description.className = "phone-playlist-description";
        description.textContent = playlist.description;

        info.appendChild(description);
    }

    link.appendChild(info);

    fetchPlaylistDetails(playlist, link, name);

    return link;
}

async function fetchPlaylistDetails(playlist, link, name) {
    try {
        const data = await fetchJSON(
            `https://open.spotify.com/oembed?url=${encodeURIComponent(playlist.url)}`,
            { signal: AbortSignal.timeout(10000) }
        );

        if (data.thumbnail_url?.startsWith("https://")) {
            const image = document.createElement("img");

            image.loading = "lazy";
            image.decoding = "async";
            image.addEventListener("error", () => image.remove());
            image.src = data.thumbnail_url;

            link.prepend(image);
        }

        name.textContent = data.title || name.textContent;

    } catch (error) {
        console.warn("playlist details unavailable:", error);
    }
}


// load playlists | {https://stackoverflow.com/questions/31710768/}

async function loadPlaylists() {
    if (!phonePlaylistList || playlistsLoaded || playlistsLoading) return;

    playlistsLoading = true;
    phonePlaylistList.textContent = "loading playlists...";

    try {
        const playlists = await fetchJSON(
            siteURL("json/playlists.json"),
            {
                cache: "no-cache",
                signal: AbortSignal.timeout(10000)
            }
        );

        if (!Array.isArray(playlists)) {
            throw new Error("invalid playlist data");
        }

        const items = playlists
            .filter(playlist =>
                typeof playlist?.url === "string" &&
                /^https:\/\/open\.spotify\.com\/playlist\/[a-zA-Z0-9]+(?:[?#].*)?$/.test(playlist.url)
            )
            .map(createPlaylist);

        phonePlaylistList.replaceChildren(...items);

        if (!items.length) {
            phonePlaylistList.textContent = "no playlists yet.";
        }

        playlistsLoaded = true;

    } catch (error) {
        console.error("playlists error:", error);

        phonePlaylistList.textContent = "couldn't load playlists.";

        const retry = document.createElement("button");

        retry.id = "phone-playlist-retry";
        retry.type = "button";
        retry.textContent = "try again";
        retry.addEventListener("click", loadPlaylists);

        phonePlaylistList.appendChild(retry);

    } finally {
        playlistsLoading = false;
    }
}


// scroll between music and playlists

if (phoneContent && phoneNowPlaying && phonePlaylists && phonePlaylistList) {
    phoneShowPlaylists?.addEventListener("click", () => {
        phoneContent.scrollTo({
            top: phoneNowPlaying.offsetHeight,
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth"
        });

        loadPlaylists();
    });

    phoneShowPlayer?.addEventListener("click", () => {
        phoneContent.scrollTo({
            top: 0,
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth"
        });
    });

    function maybeLoadPlaylists() {
        const visible =
            phoneContent.scrollTop +
            phoneContent.clientHeight -
            phoneNowPlaying.offsetHeight;

        if (visible > 12 && phoneContent.scrollTop > 0) {
            loadPlaylists();
            phoneContent.removeEventListener("scroll", maybeLoadPlaylists);
        }
    }

    phoneContent.addEventListener(
        "scroll",
        maybeLoadPlaylists,
        { passive: true }
    );
}


// expand and collapse desktop phone

const desktopPhone = matchMedia("(min-width: 701px)");

function closeCompactPhone() {
    if (!phone?.classList.contains("expanded")) return;

    phone.classList.remove("expanded");

    if (phoneContent) {
        phoneContent.scrollTop = 0;
    }
}

phone?.addEventListener("click", event => {
    if (!desktopPhone.matches || phone.classList.contains("expanded")) return;

    event.preventDefault();

    phone.classList.add("expanded");

    requestAnimationFrame(updatePhoneMarquee);
});

document.addEventListener("click", event => {
    if (!desktopPhone.matches || !phone) return;

    if (!phone.contains(event.target)) {
        closeCompactPhone();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && desktopPhone.matches) {
        closeCompactPhone();
    }
});

desktopPhone.addEventListener("change", closeCompactPhone);