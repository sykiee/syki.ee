// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


// gallery popup | {https://jasonwatmore.com/post/2023/01/04/vanilla-js-css-modal-popup-dialog-tutorial-with-example}

const galleryPage = document.getElementById("gallery-page");
const galleryButton = document.getElementById("gallery-button");
const galleryClose = document.getElementById("gallery-close");
const galleryMessage = document.getElementById("gallery-message");
const leftPage = document.getElementById("notebook-left");
const rightPage = document.getElementById("notebook-right");
const notebookBack = document.getElementById("notebook-back");
const notebookForward = document.getElementById("notebook-forward");
const notebookCounter = document.getElementById("notebook-counter");
const updateTag = galleryButton.querySelector(".update-tag");

const imageViewer = document.getElementById("notebook-image-viewer");
const expandedImage = document.getElementById("notebook-expanded-image");
const imageDate = document.getElementById("notebook-image-date");
const imageText = document.getElementById("notebook-image-text");
const imageClose = document.getElementById("notebook-image-close");

const photosPerSpread = 7;

let photos = [];
let currentSpread = 0;
let currentImage = 0;
let galleryRequest;
let openRequest = 0;
let renderVersion = 0;
let imageCloseTimer;
let preloadTimer;


// gallery date formatting | {https://stackoverflow.com/questions/15141762/}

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


// new gallery notification | {https://stackoverflow.com/questions/19839860/}

function updateNewTag() {
    if (!updateTag) return;

    const date = photos[0]?.date;
    const now = new Date();
    const age = now.getTime() - Date.parse(date);

    const isNew = /^\d{4}-\d{2}-\d{2}$/.test(date || "")
        ? date === getChicagoDay(now)
        : age >= 0 && age < 86400000;

    updateTag.classList.toggle("show", isNew);
}


// gallery thumbnails

function getThumbnail(src) {
    const url = new URL(src, document.baseURI);

    return url.pathname.replace(
        "/images/gallery/",
        "/images/gallery/thumbnails/"
    ) + ".webp";
}


// load gallery metadata | {https://stackoverflow.com/questions/10123953/}

function loadGallery() {
    if (galleryRequest) return galleryRequest;

    galleryRequest = fetch(
        new URL("../json/gallery-posts.json", import.meta.url),
        { cache: "no-cache" }
    ).then(response => {
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return response.json();

    }).then(posts => {
        if (!Array.isArray(posts)) {
            throw new Error("invalid gallery data");
        }

        photos = posts
            .filter(post => post && Array.isArray(post.images))
            .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
            .flatMap(post => post.images.map(image => {
                const src = typeof image === "string" ? image : image?.src;

                if (typeof src !== "string" || !src) return null;

                return {
                    src,
                    thumbnail: typeof image === "object" && image?.thumbnail
                        || getThumbnail(src),
                    date: post.date || "",
                    caption: typeof image === "object" && image?.caption
                        || post.text || ""
                };
            }).filter(Boolean));

        updateNewTag();

        return true;

    }).catch(error => {
        console.error("gallery error:", error);

        galleryRequest = null;

        return false;
    });

    return galleryRequest;
}


// gallery pages | {https://stackoverflow.com/questions/60620498/}

function renderPage(page, items, startIndex) {
    page.replaceChildren();
    page.dataset.count = items.length;

    return items.map((photo, index) => {
        const button = document.createElement("button");
        const image = document.createElement("img");
        const photoIndex = startIndex + index;

        button.type = "button";
        button.className = "gallery-photo";
        button.dataset.index = photoIndex;

        image.decoding = "async";

        image.addEventListener("error", () => {
            console.warn("thumbnail failed:", photo.thumbnail);
        }, { once: true });

        image.src = photo.thumbnail;

        button.appendChild(image);
        page.appendChild(button);

        return image;
    });
}

function renderSpread() {
    clearTimeout(preloadTimer);

    const version = ++renderVersion;
    const total = Math.ceil(photos.length / photosPerSpread);
    const start = currentSpread * photosPerSpread;
    const spread = photos.slice(start, start + photosPerSpread);
    const leftCapacity = currentSpread % 2 === 0 ? 3 : 4;

    const leftCount = spread.length === photosPerSpread
        ? leftCapacity
        : Math.ceil(spread.length / 2);

    const images = [
        ...renderPage(leftPage, spread.slice(0, leftCount), start),
        ...renderPage(rightPage, spread.slice(leftCount), start + leftCount)
    ];

    notebookCounter.textContent = total
        ? `${currentSpread + 1} / ${total}`
        : "0 / 0";

    notebookBack.disabled = currentSpread === 0;
    notebookForward.disabled = currentSpread >= total - 1;

    galleryMessage.textContent = total ? "" : "no photos yet.";
    galleryMessage.hidden = Boolean(total);

    // don't delay the popup while photos decode

    Promise.allSettled(images.map(image => image.decode?.())).then(() => {
        if (
            version !== renderVersion ||
            !galleryPage.classList.contains("open")
        ) return;

        preloadTimer = setTimeout(() => preloadNextSpread(version), 500);
    });
}


// next spread preloading | {https://stackoverflow.com/questions/2342132/}

function preloadNextSpread(version) {
    if (
        version !== renderVersion ||
        !galleryPage.classList.contains("open")
    ) return;

    if (
        navigator.connection?.saveData ||
        /2g/.test(navigator.connection?.effectiveType || "")
    ) return;

    const start = (currentSpread + 1) * photosPerSpread;

    photos.slice(start, start + photosPerSpread).forEach(photo => {
        // only preload thumbnails, not original photographs

        if (photo.thumbnail === photo.src) return;

        const image = new Image();

        image.fetchPriority = "low";
        image.src = photo.thumbnail;
    });
}


// notebook navigation

function changeSpread(direction) {
    const next = currentSpread + direction;
    const total = Math.ceil(photos.length / photosPerSpread);

    if (next < 0 || next >= total) return;

    currentSpread = next;

    renderSpread();
}


// gallery controls

async function openGallery() {
    if (galleryPage.classList.contains("open")) return;

    const request = ++openRequest;

    galleryPage.inert = false;
    galleryPage.classList.add("open");
    document.body.classList.add("gallery-open");

    galleryPage.scrollTop = 0;

    galleryMessage.hidden = false;
    galleryMessage.textContent = "loading photos...";

    const ready = await loadGallery();

    if (
        request !== openRequest ||
        !galleryPage.classList.contains("open")
    ) return;

    if (ready) {
        renderSpread();
    } else {
        galleryMessage.textContent = "couldn't load photos. reopen to try again.";
    }
}

function closeGallery() {
    openRequest++;
    renderVersion++;

    clearTimeout(preloadTimer);

    closeGalleryImage();

    galleryPage.classList.remove("open");
    document.body.classList.remove("gallery-open");

    galleryPage.inert = true;
}

galleryButton.addEventListener("click", openGallery);

galleryClose.addEventListener("click", closeGallery);

notebookBack.addEventListener("click", () => {
    changeSpread(-1);
});

notebookForward.addEventListener("click", () => {
    changeSpread(1);
});


// expanded images

function updateExpandedImage() {
    const photo = photos[currentImage];

    if (!photo) return;

    expandedImage.src = photo.src;

    imageDate.textContent = photo.date || "";
    imageText.textContent = photo.caption || "";
}

function openGalleryImage(index) {
    if (!photos[index]) return;

    clearTimeout(imageCloseTimer);

    currentImage = index;

    updateExpandedImage();

    imageViewer.inert = false;
    imageViewer.classList.add("open");
}

function closeGalleryImage() {
    if (!imageViewer.classList.contains("open")) return;

    imageViewer.classList.remove("open");
    imageViewer.inert = true;

    clearTimeout(imageCloseTimer);

    imageCloseTimer = setTimeout(() => {
        if (!imageViewer.classList.contains("open")) {
            expandedImage.removeAttribute("src");
        }
    }, 250);
}

[leftPage, rightPage].forEach(page => {
    page.addEventListener("click", event => {
        const button = event.target.closest(".gallery-photo");

        if (!button) return;

        openGalleryImage(Number(button.dataset.index));
    });
});

imageClose.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();

    closeGalleryImage();
});


// initialize metadata only

loadGallery();

setInterval(updateNewTag, 60000);