// written, collected and adapted from around the internet, take what you want :)
// original sources and related references are credited throughout.


import { fetchJSON, siteURL } from "./site.js";


// phone music | {https://github.com/Phineas/lanyard}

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

const phoneDiscordId = "384860738482733057";
const phoneStorageKey = `last-song-${phoneDiscordId}`;

let lastPhoneSong = null;
let currentPhoneSong = null;
let phoneRequestPending = false;


// phone song cache

function readLastPhoneSong() {
    try {
        const song = JSON.parse(localStorage.getItem(phoneStorageKey));

        return song && typeof song.song === "string"
            && typeof song.artist === "string"
            ? song
            : null;

    } catch {
        return null;
    }
}

function saveLastPhoneSong(song) {
    lastPhoneSong = {
        track_id: song.track_id,
        song: song.song,
        artist: song.artist,
        album_art_url: song.album_art_url
    };

    try {
        localStorage.setItem(phoneStorageKey, JSON.stringify(lastPhoneSong));
    } catch {
    }
}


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

    const url = typeof song?.track_id === "string" && /^[a-zA-Z0-9]+$/.test(song.track_id)
        ? `https://open.spotify.com/track/${song.track_id}`
        : null;

    [phoneAlbumLink, phonePlaySymbol].forEach(link => {
        if (!link) return;

        if (url) {
            link.href = url;
            link.removeAttribute("aria-disabled");
        } else {
            link.removeAttribute("href");
            link.setAttribute("aria-disabled", "true");
        }
    });

    phoneTrack.hidden = !song;
    phonePlayback.hidden = true;

    if (phoneEmpty) {
        phoneEmpty.hidden = Boolean(song);
    }

    if (!song) {
        if (phoneEmpty) {
            phoneEmpty.querySelector("p").textContent = "waiting for a song...";
        }

        phoneAlbumArt.removeAttribute("src");
        phoneAlbumArt.hidden = true;

        return;
    }

    setPhoneMarquee(phoneSong, song.song);
    setPhoneMarquee(phoneArtist, song.artist);

    requestAnimationFrame(updatePhoneMarquee);

    if (typeof song.album_art_url === "string" && song.album_art_url.startsWith("https://")) {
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
    if (!currentPhoneSong) return;

    const start = currentPhoneSong.timestamps?.start;
    const end = currentPhoneSong.timestamps?.end;

    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        phonePlayback.hidden = true;
        return;
    }

    const now = Date.now();

    if (now >= end) {
        currentPhoneSong = null;
        displayPhoneSong(lastPhoneSong);
        return;
    }

    const duration = end - start;
    const elapsed = Math.max(0, now - start);

    phonePlayback.hidden = false;
    phoneProgress.value = Math.min(100, (elapsed / duration) * 100);
    phoneElapsed.textContent = formatPhoneTime(elapsed);
    phoneDuration.textContent = formatPhoneTime(duration);
}


// load phone music

async function loadPhoneSong() {
    if (phoneRequestPending || document.hidden) return;

    phoneRequestPending = true;

    try {
        const response = await fetch(
            `https://api.lanyard.rest/v1/users/${phoneDiscordId}`,
            {
                cache: "no-store",
                signal: AbortSignal.timeout(10000)
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success || !result.data) {
            const detail = result.error?.message || result.error?.code || "invalid lanyard data";

            throw new Error(`Lanyard HTTP ${response.status}: ${detail}`);
        }

        const spotify = result.data.spotify;

        if (
            result.data.listening_to_spotify &&
            typeof spotify?.song === "string" &&
            typeof spotify?.artist === "string"
        ) {
            currentPhoneSong = spotify;

            saveLastPhoneSong(spotify);
            displayPhoneSong(spotify, true);
            updatePhoneProgress();

        } else {
            currentPhoneSong = null;

            displayPhoneSong(lastPhoneSong);
        }

    } catch (error) {
        console.error("phone music error:", error);

        currentPhoneSong = null;

        displayPhoneSong(
            lastPhoneSong,
            false,
            lastPhoneSong ? "♫ last detected" : "music unavailable"
        );

        if (phoneEmpty && !lastPhoneSong) {
            phoneEmpty.querySelector("p").textContent = "couldn't connect to music.";
        }

    } finally {
        phoneRequestPending = false;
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

    lastPhoneSong = readLastPhoneSong();

    if (lastPhoneSong) {
        displayPhoneSong(lastPhoneSong);
    }

    loadPhoneSong();

    setInterval(loadPhoneSong, 15000);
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

        [phoneTrack, phoneSong, phoneArtist].forEach(element => observer.observe(element));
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
        const playlists = await fetchJSON(siteURL("json/playlists.json"), {
            cache: "no-cache",
            signal: AbortSignal.timeout(10000)
        });

        if (!Array.isArray(playlists)) throw new Error("invalid playlist data");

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
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
        });

        loadPlaylists();
    });

    phoneShowPlayer?.addEventListener("click", () => {
        phoneContent.scrollTo({
            top: 0,
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
        });
    });

    function maybeLoadPlaylists() {
        const visible = phoneContent.scrollTop + phoneContent.clientHeight - phoneNowPlaying.offsetHeight;

        if (visible > 12 && phoneContent.scrollTop > 0) {
            loadPlaylists();
            phoneContent.removeEventListener("scroll", maybeLoadPlaylists);
        }
    }

    phoneContent.addEventListener("scroll", maybeLoadPlaylists, { passive: true });
}