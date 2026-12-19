// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


// journal popup | {https://jasonwatmore.com/post/2023/01/04/vanilla-js-css-modal-popup-dialog-tutorial-with-example}

const journalPopup = document.getElementById("journal-popup");
const journalButton = document.getElementById("journal-icon");
const journalClose = document.getElementById("journal-close");
const journalMessage = document.getElementById("journal-message");
const journalLeft = document.getElementById("journal-left");
const journalRight = document.getElementById("journal-right");
const journal = document.getElementById("journal");
const journalArchiveTab = document.getElementById("journal-archive-tab");
const journalEntryTab = document.getElementById("journal-entry-tab");

const updateTag = journalButton?.querySelector(".update-tag");
const phoneUpdateTag = document.querySelector("#phone-button .update-tag");
const aquariumUpdateTag = document.querySelector("#aquarium-button .update-tag");

const imageViewer = document.getElementById("journal-image-viewer");
const expandedImage = document.getElementById("journal-expanded-image");
const imageDate = document.getElementById("journal-image-date");
const imageText = document.getElementById("journal-image-text");
const imageClose = document.getElementById("journal-image-close");

const isJournalReady = Boolean(journalPopup && journalButton && journalClose &&
    journal && journalLeft && journalRight && journalArchiveTab &&
    journalEntryTab && journalMessage && imageViewer &&
    expandedImage && imageDate && imageText && imageClose);

const siteRoot = new URL("../", import.meta.url);
let journalEntries = [];
let playlistDates = [];
let aquariumDates = [];

let currentEntryIndex = 0;
let currentImageIndex = 0;
let journalRequest;
let openRequestId = 0;
let imageCloseTimer;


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

    updateTag?.classList.toggle("show", journalEntries.some(entry => isNew(entry.date)));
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


// journal entry dates

const journalMonthFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long"
});

const journalDateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "2-digit",
    year: "2-digit"
});

function getJournalDate(date) {
    return typeof date === "string" && Number.isFinite(Date.parse(date))
        ? new Date(date)
        : null;
}

function formatJournalDate(date, includeYear = true) {
    const parsed = getJournalDate(date);
    if (!parsed) return "";

    const parts = Object.fromEntries(
        journalDateFormatter.formatToParts(parsed).map(({ type, value }) => [type, value])
    );

    return includeYear
        ? `${parts.month.toLowerCase()}. ${parts.day} ${parts.year}`
        : `${parts.month.toLowerCase()}. ${parts.day}`;
}


// journal thumbnails

function getThumbnail(src) {
    const url = new URL(src, siteRoot);

    if (url.origin !== siteRoot.origin ||
        !url.pathname.startsWith("/images/journal/")) {
        return url.href;
    }

    return url.pathname.replace(
        "/images/journal/",
        "/images/journal/thumbnails/"
    ) + ".webp";
}


// load journal entries

function loadJournal() {
    if (journalRequest) return journalRequest;

    journalRequest = fetch(
        new URL("../json/journal.json", import.meta.url),
        { cache: "no-cache" }
    ).then(response => {
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return response.json();

    }).then(posts => {
        if (!Array.isArray(posts)) {
            throw new Error("invalid journal data");
        }

        journalEntries = posts
            .filter(post => post && typeof post === "object" && !Array.isArray(post))
            .map(post => ({
                date: typeof post.date === "string" ? post.date : "",
                text: typeof post.text === "string" ? post.text : "",
                images: (Array.isArray(post.images) ? post.images : [])
                    .map(image => {
                        const src = typeof image === "string" ? image : image?.src;

                        if (typeof src !== "string" || !src.trim()) return null;

                        try {
                            return {
                                src: new URL(src, siteRoot).href,
                                thumbnail: typeof image?.thumbnail === "string" && image.thumbnail
                                    ? new URL(image.thumbnail, siteRoot).href
                                    : getThumbnail(src),
                                caption: typeof image?.caption === "string"
                                    ? image.caption
                                    : ""
                            };
                        } catch {
                            return null;
                        }
                    }).filter(Boolean)
            }))
            .filter(entry => entry.date || entry.text || entry.images.length)
            .sort((a, b) =>
                (getJournalDate(b.date)?.getTime() ?? Number.MIN_SAFE_INTEGER) -
                (getJournalDate(a.date)?.getTime() ?? Number.MIN_SAFE_INTEGER)
            );

        updateNewTag();

        return true;

    }).catch(error => {
        console.error("journal error:", error);

        journalRequest = null;

        return false;
    });

    return journalRequest;
}


// journal archive

function displayJournalArchive() {
    journalLeft.replaceChildren();

    const archiveTitle = document.createElement("h3");

    archiveTitle.className = "journal-archive-title";
    archiveTitle.textContent = "entries";

    journalLeft.appendChild(archiveTitle);

    let currentYear = null;
    let currentMonth = null;

    journalEntries.forEach((entry, index) => {
        const date = getJournalDate(entry.date);
        const year = date ? String(date.getUTCFullYear()) : "undated";
        const month = date ? journalMonthFormatter.format(date).toLowerCase() : "";

        if (year !== currentYear) {
            const heading = document.createElement("h4");

            heading.className = "journal-year";
            heading.textContent = year;

            journalLeft.appendChild(heading);

            currentYear = year;
            currentMonth = null;
        }

        if (month && month !== currentMonth) {
            const heading = document.createElement("h5");

            heading.className = "journal-month";
            heading.textContent = month;

            journalLeft.appendChild(heading);

            currentMonth = month;
        }

        const button = document.createElement("button");

        button.className = "journal-entry";
        button.dataset.index = index;
        button.textContent = date
            ? `.${String(date.getUTCDate()).padStart(2, "0")}`
            : "undated entry";

        journalLeft.appendChild(button);
    });

    journalLeft.scrollTop = 0;
}


// journal photos

function displayJournalPhotos(entry) {
    const photos = document.createElement("div");

    photos.className = "journal-photos";
    photos.dataset.count = entry.images.length;

    entry.images.forEach((photo, index) => {
        const button = document.createElement("button");
        const image = document.createElement("img");

        button.className = "journal-photo";
        button.dataset.index = index;

        button.style.setProperty("--rotation", `${Math.floor(Math.random() * 17) - 8}deg`);
        button.style.setProperty("--offset-x", `${Math.floor(Math.random() * 7) - 3}px`);
        button.style.setProperty("--offset-y", `${Math.floor(Math.random() * 9) - 4}px`);

        image.decoding = "async";
        image.loading = "lazy";

        image.addEventListener("error", () => {
            if (image.src !== photo.src) {
                image.src = photo.src;
            }
        }, { once: true });

        image.src = photo.thumbnail;

        button.appendChild(image);
        photos.appendChild(button);
    });

    journalRight.appendChild(photos);
}


// journal entries

function displayJournalEntry(index) {
    const entry = journalEntries[index];
    if (!entry) return;

    currentEntryIndex = index;
    journalRight.replaceChildren();

    const heading = document.createElement("h3");

    heading.className = "journal-post-title";
    heading.textContent = formatJournalDate(entry.date, false) || "undated entry";

    journalRight.appendChild(heading);

    if (entry.text) {
        const text = document.createElement("p");

        text.className = "journal-post-text";
        text.textContent = entry.text;

        journalRight.appendChild(text);
    }

    if (entry.images.length) {
        displayJournalPhotos(entry);
    }

    journalLeft.querySelectorAll(".journal-entry").forEach(button => {
        button.classList.toggle("active", Number(button.dataset.index) === index);
    });

    journalEntryTab.disabled = false;

    showJournalPage(true);
    journalRight.scrollTop = 0;
}


// journal navigation

function showJournalPage(showEntry) {
    journal.classList.toggle("show-entry", showEntry);
    journalArchiveTab.classList.toggle("active", !showEntry);
    journalEntryTab.classList.toggle("active", showEntry);
}


// journal controls

async function openJournal() {
    if (journalPopup.classList.contains("open")) return;

    const request = ++openRequestId;

    journalPopup.classList.add("open");
    document.body.classList.add("journal-open");

    journalPopup.scrollTop = 0;

    journalMessage.hidden = false;
    journalMessage.textContent = "loading entries...";
    journalEntryTab.disabled = true;

    journalLeft.replaceChildren();
    journalRight.replaceChildren();

    showJournalPage(false);

    const ready = await loadJournal();

    if (
        request !== openRequestId ||
        !journalPopup.classList.contains("open")
    ) return;

    if (!ready) {
        journalMessage.textContent =
            "couldn't load entries. reopen to try again.";
        return;
    }

    if (!journalEntries.length) {
        journalMessage.textContent = "no entries yet.";
        return;
    }

    journalMessage.hidden = true;
    displayJournalArchive();
    displayJournalEntry(0);
    showJournalPage(false);
}

function closeJournal() {
    if (!journalPopup.classList.contains("open")) return;

    openRequestId++;
    closeJournalImage();

    journalPopup.classList.remove("open");
    document.body.classList.remove("journal-open");
}


// journal expanded images

function updateExpandedImage() {
    const entry = journalEntries[currentEntryIndex];
    const photo = entry?.images[currentImageIndex];

    if (!photo) return;

    expandedImage.src = photo.src;

    imageDate.textContent = formatJournalDate(entry.date);
    imageText.textContent = photo.caption || entry.text;
}

function openJournalImage(index) {
    if (!journalEntries[currentEntryIndex]?.images[index]) return;

    clearTimeout(imageCloseTimer);

    currentImageIndex = index;

    updateExpandedImage();

    imageViewer.classList.add("open");
}

function closeJournalImage() {
    if (!imageViewer.classList.contains("open")) return;

    imageViewer.classList.remove("open");

    clearTimeout(imageCloseTimer);

    imageCloseTimer = setTimeout(() => {
        if (!imageViewer.classList.contains("open")) {
            expandedImage.removeAttribute("src");
        }
    }, 250);
}


// initialize journal

if (isJournalReady) {
    journalButton.addEventListener("click", openJournal);
    journalClose.addEventListener("click", closeJournal);

    journalArchiveTab.addEventListener("click", () => {
        showJournalPage(false);
    });

    journalEntryTab.addEventListener("click", () => {
        showJournalPage(true);
    });

    journalLeft.addEventListener("click", event => {
        const button = event.target.closest(".journal-entry");

        if (button) displayJournalEntry(Number(button.dataset.index));
    });

    journalRight.addEventListener("click", event => {
        const button = event.target.closest(".journal-photo");

        if (button) openJournalImage(Number(button.dataset.index));
    });

    imageClose.addEventListener("click", closeJournalImage);

    imageViewer.addEventListener("click", event => {
        if (event.target === imageViewer) closeJournalImage();
    });

    journalPopup.addEventListener("click", event => {
        if (
            event.target === journalPopup ||
            event.target.id === "journal-layout"
        ) {
            closeJournal();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;

        if (imageViewer.classList.contains("open")) {
            closeJournalImage();
        } else {
            closeJournal();
        }
    });
}


// initialize journal metadata only

if (isJournalReady || updateTag) {
    loadJournal();
}


// initialize new content notifications

if (updateTag || phoneUpdateTag || aquariumUpdateTag) {
    loadUpdateTags();
    setInterval(updateNewTag, 60000);
}