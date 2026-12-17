// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


// scrapbook popup | {https://jasonwatmore.com/post/2023/01/04/vanilla-js-css-modal-popup-dialog-tutorial-with-example}

const scrapbookPopup = document.getElementById("scrapbook-popup");
const scrapbookButton = document.getElementById("scrapbook-icon");
const scrapbookClose = document.getElementById("scrapbook-close");
const scrapbookMessage = document.getElementById("scrapbook-message");
const scrapbookLeft = document.getElementById("scrapbook-left");
const scrapbookRight = document.getElementById("scrapbook-right");
const scrapbookBack = document.getElementById("scrapbook-back");
const scrapbookForward = document.getElementById("scrapbook-forward");
const scrapbookCounter = document.getElementById("scrapbook-counter");

const updateTag = scrapbookButton?.querySelector(".update-tag");
const phoneUpdateTag = document.querySelector("#phone .update-tag");
const aquariumUpdateTag = document.querySelector("#aquarium-button .update-tag");

const imageViewer = document.getElementById("scrapbook-image-viewer");
const expandedImage = document.getElementById("scrapbook-expanded-image");
const imageDate = document.getElementById("scrapbook-image-date");
const imageText = document.getElementById("scrapbook-image-text");
const imageClose = document.getElementById("scrapbook-image-close");

const isScrapbookReady = Boolean(scrapbookPopup && scrapbookButton && scrapbookClose &&
    scrapbookLeft && scrapbookRight && scrapbookBack &&
    scrapbookForward && scrapbookCounter && scrapbookMessage && imageViewer &&
    expandedImage && imageDate && imageText && imageClose);

const siteRoot = new URL("../", import.meta.url);
const photosPerSpread = 7;

let photos = [];
let playlistDates = [];
let aquariumDates = [];

let currentPageIndex = 0;
let currentImageIndex = 0;
let scrapbookRequest;
let openRequestId = 0;
let pageRenderId = 0;
let imageCloseTimer;
let preloadTimer;


// date formatting | {https://stackoverflow.com/questions/15141762/}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

function getChicagoDay(date) {
    const parts = Object.fromEntries(
        dateFormatter.formatToParts(date).map(({ type, value }) => [type, value])
    );

    return `${parts.year}-${parts.month}-${parts.day}`;
}


// new content notifications | {https://stackoverflow.com/questions/19839860/}

function updateNewTag() {
    const now = new Date();

    function isNew(date) {
        const age = now.getTime() - Date.parse(date);

        return /^\d{4}-\d{2}-\d{2}$/.test(date || "")
            ? date === getChicagoDay(now)
            : age >= 0 && age < 86400000;
    }

    updateTag?.classList.toggle("show", photos.some(photo => isNew(photo.date)));
    phoneUpdateTag?.classList.toggle("show", playlistDates.some(isNew));
    aquariumUpdateTag?.classList.toggle("show", aquariumDates.some(isNew));
}

async function loadUpdateDates(path) {
    try {
        const response = await fetch(
            new URL(path, import.meta.url),
            { cache: "no-cache" }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const entries = await response.json();

        return Array.isArray(entries)
            ? entries.map(entry => entry?.date).filter(Boolean)
            : [];

    } catch (error) {
        console.error("update notification error:", error);
        return [];
    }
}

async function loadUpdateTags() {
    if (phoneUpdateTag) {
        playlistDates = await loadUpdateDates("../json/playlists.json");
    }

    // enable when aquarium logs are added
    // if (aquariumUpdateTag) {
    //     aquariumDates = await loadUpdateDates("../json/aquarium.json");
    // }

    updateNewTag();
}


// scrapbook thumbnails

function getThumbnail(src) {
    const url = new URL(src, siteRoot);

    return url.pathname.replace(
        "/images/scrapbook/",
        "/images/scrapbook/thumbnails/"
    ) + ".webp";
}


// load scrapbook photos

function loadScrapbook() {
    if (scrapbookRequest) return scrapbookRequest;

    scrapbookRequest = fetch(
        new URL("../json/scrapbook.json", import.meta.url),
        { cache: "no-cache" }
    ).then(response => {
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return response.json();

    }).then(posts => {
        if (!Array.isArray(posts)) {
            throw new Error("invalid scrapbook data");
        }

        photos = posts
            .filter(post => post && Array.isArray(post.images))
            .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
            .flatMap(post => post.images.map(image => {
                const src = typeof image === "string" ? image : image?.src;

                if (typeof src !== "string" || !src) return null;

                return {
                    src: new URL(src, siteRoot).href,
                    thumbnail: typeof image === "object" && image?.thumbnail
                        ? new URL(image.thumbnail, siteRoot).href
                        : getThumbnail(src),
                    date: post.date || "",
                    caption: typeof image === "object" && image?.caption
                        || post.text || ""
                };
            }).filter(Boolean));

        updateNewTag();

        return true;

    }).catch(error => {
        console.error("scrapbook error:", error);

        scrapbookRequest = null;

        return false;
    });

    return scrapbookRequest;
}


// scrapbook pages | {https://stackoverflow.com/questions/60620498/}

function displayPagePhotos(page, items, startIndex) {
    page.replaceChildren();
    page.dataset.count = items.length;

    return items.map((photo, index) => {
        const button = document.createElement("button");
        const image = document.createElement("img");
        const photoIndex = startIndex + index;

        button.className = "scrapbook-photo";
        button.dataset.index = photoIndex;

        image.decoding = "async";

        image.addEventListener("error", () => {
            if (image.src !== photo.src) {
                image.src = photo.src;
            }
        }, { once: true });

        image.src = photo.thumbnail;

        button.appendChild(image);
        page.appendChild(button);

        return image;
    });
}

function displayScrapbookPages() {
    clearTimeout(preloadTimer);

    const version = ++pageRenderId;
    const total = Math.ceil(photos.length / photosPerSpread);
    const start = currentPageIndex * photosPerSpread;
    const spread = photos.slice(start, start + photosPerSpread);
    const leftCapacity = currentPageIndex % 2 === 0 ? 3 : 4;

    const leftCount = spread.length === photosPerSpread
        ? leftCapacity
        : Math.ceil(spread.length / 2);

    const images = [
        ...displayPagePhotos(scrapbookLeft, spread.slice(0, leftCount), start),
        ...displayPagePhotos(scrapbookRight, spread.slice(leftCount), start + leftCount)
    ];

    scrapbookCounter.textContent = total
        ? `${currentPageIndex + 1} / ${total}`
        : "0 / 0";

    scrapbookBack.disabled = currentPageIndex === 0;
    scrapbookForward.disabled = currentPageIndex >= total - 1;

    scrapbookMessage.textContent = total ? "" : "no photos yet.";
    scrapbookMessage.hidden = Boolean(total);

    Promise.allSettled(images.map(image => image.decode?.())).then(() => {
        if (
            version !== pageRenderId ||
            !scrapbookPopup.classList.contains("open")
        ) return;

        preloadTimer = setTimeout(() => preloadNextPages(version), 500);
    });
}


// next scrapbook pages preloading | {https://stackoverflow.com/questions/2342132/}

function preloadNextPages(version) {
    if (
        version !== pageRenderId ||
        !scrapbookPopup.classList.contains("open")
    ) return;

    if (
        navigator.connection?.saveData ||
        /2g/.test(navigator.connection?.effectiveType || "")
    ) return;

    const start = (currentPageIndex + 1) * photosPerSpread;

    photos.slice(start, start + photosPerSpread).forEach(photo => {
        if (new URL(photo.thumbnail, siteRoot).href === photo.src) return;

        const image = new Image();

        image.fetchPriority = "low";
        image.src = photo.thumbnail;
    });
}


// scrapbook navigation

function changeScrapbookPage(direction) {
    const next = currentPageIndex + direction;
    const total = Math.ceil(photos.length / photosPerSpread);

    if (next < 0 || next >= total) return;

    currentPageIndex = next;

    displayScrapbookPages();
}


// scrapbook controls

async function openScrapbook() {
    if (scrapbookPopup.classList.contains("open")) return;

    const request = ++openRequestId;

    scrapbookPopup.classList.add("open");
    document.body.classList.add("scrapbook-open");

    scrapbookPopup.scrollTop = 0;

    scrapbookMessage.hidden = false;
    scrapbookMessage.textContent = "loading photos...";

    const ready = await loadScrapbook();

    if (
        request !== openRequestId ||
        !scrapbookPopup.classList.contains("open")
    ) return;

    if (ready) {
        displayScrapbookPages();
    } else {
        scrapbookMessage.textContent =
            "couldn't load photos. reopen to try again.";
    }
}

function closeScrapbook() {
    if (!scrapbookPopup.classList.contains("open")) return;

    openRequestId++;
    pageRenderId++;

    clearTimeout(preloadTimer);

    closeScrapbookImage();

    scrapbookPopup.classList.remove("open");
    document.body.classList.remove("scrapbook-open");
}


// scrapbook expanded images

function updateExpandedImage() {
    const photo = photos[currentImageIndex];

    if (!photo) return;

    expandedImage.src = photo.src;

    imageDate.textContent = photo.date || "";
    imageText.textContent = photo.caption || "";
}

function openScrapbookImage(index) {
    if (!photos[index]) return;

    clearTimeout(imageCloseTimer);

    currentImageIndex = index;

    updateExpandedImage();

    imageViewer.classList.add("open");
}

function closeScrapbookImage() {
    if (!imageViewer.classList.contains("open")) return;

    imageViewer.classList.remove("open");

    clearTimeout(imageCloseTimer);

    imageCloseTimer = setTimeout(() => {
        if (!imageViewer.classList.contains("open")) {
            expandedImage.removeAttribute("src");
        }
    }, 250);
}


// initialize scrapbook

if (isScrapbookReady) {
    scrapbookButton.addEventListener("click", openScrapbook);
    scrapbookClose.addEventListener("click", closeScrapbook);

    scrapbookBack.addEventListener("click", () => {
        changeScrapbookPage(-1);
    });

    scrapbookForward.addEventListener("click", () => {
        changeScrapbookPage(1);
    });

    [scrapbookLeft, scrapbookRight].forEach(page => {
        page.addEventListener("click", event => {
            const button = event.target.closest(".scrapbook-photo");

            if (!button) return;

            openScrapbookImage(Number(button.dataset.index));
        });
    });

    imageClose.addEventListener("click", closeScrapbookImage);

    imageViewer.addEventListener("click", event => {
        if (event.target === imageViewer) closeScrapbookImage();
    });

    scrapbookPopup.addEventListener("click", event => {
        if (
            event.target === scrapbookPopup ||
            event.target.id === "scrapbook-layout"
        ) {
            closeScrapbook();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;

        if (imageViewer.classList.contains("open")) {
            closeScrapbookImage();
        } else {
            closeScrapbook();
        }
    });
}


// initialize scrapbook metadata only

if (isScrapbookReady || updateTag) {
    loadScrapbook();
}


// initialize new content notifications

if (updateTag || phoneUpdateTag || aquariumUpdateTag) {
    loadUpdateTags();
    setInterval(updateNewTag, 60000);
}