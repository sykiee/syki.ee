// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


import { fetchJson, siteUrl, siteRoot, getChicagoDay, formatShortDate, openModal, closeModal } from "./site.js";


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

const imageViewer = document.getElementById("journal-image-viewer");
const expandedImage = document.getElementById("journal-expanded-image");
const imageDate = document.getElementById("journal-image-date");
const imageText = document.getElementById("journal-image-text");
const imageClose = document.getElementById("journal-image-close");

const isJournalReady = Boolean(journalPopup && journalButton && journalClose &&
    journal && journalLeft && journalRight && journalArchiveTab &&
    journalEntryTab && journalMessage && imageViewer &&
    expandedImage && imageDate && imageText && imageClose);

let journalEntries = [];

let currentEntryIndex = 0;
let currentImageIndex = 0;
let journalRequest;
let openRequestId = 0;
let imageCloseTimer;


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
}


// journal entry dates

const journalMonthFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long"
});

function getJournalDate(date) {
    return typeof date === "string" && Number.isFinite(Date.parse(date))
        ? new Date(date)
        : null;
}

function formatJournalDate(date, includeYear = true) {
    const parsed = getJournalDate(date);

    return parsed
        ? formatShortDate(parsed, { timeZone: "UTC", includeYear }).replace(/(\d{2})\. (\d{2})$/, "$1 $2")
        : "";
}


// journal thumbnails

function getThumbnail(src) {
    const url = siteUrl(src);
    const folder = new URL("images/journal/", siteRoot);

    if (url.origin !== folder.origin || !url.pathname.startsWith(folder.pathname)) {
        return url.href;
    }

    return new URL(`thumbnails/${url.pathname.slice(folder.pathname.length)}.webp`, folder).href;
}


// load journal entries

function loadJournal() {
    if (journalRequest) return journalRequest;

    journalRequest = fetchJson(siteUrl("json/journal.json"), { cache: "no-cache" }).then(posts => {
        if (!Array.isArray(posts)) {
            throw new Error("invalid journal data");
        }

        journalEntries = [];

        for (const post of posts) {
            if (!post || typeof post !== "object" || Array.isArray(post)) continue;

            const entry = {
                date: typeof post.date === "string" ? post.date : "",
                text: typeof post.text === "string" ? post.text : "",
                images: []
            };

            if (Array.isArray(post.images)) {
                for (const image of post.images) {
                    const src = typeof image === "string" ? image : image?.src;

                    if (typeof src !== "string" || !src.trim()) continue;

                    try {
                        let thumbnail;

                        if (typeof image?.thumbnail === "string" && image.thumbnail) {
                            thumbnail = siteUrl(image.thumbnail).href;
                        } else {
                            thumbnail = getThumbnail(src);
                        }

                        entry.images.push({
                            src: siteUrl(src).href,
                            thumbnail: thumbnail,
                            caption: typeof image?.caption === "string" ? image.caption : ""
                        });
                    } catch {
                        // skip invalid photos
                    }
                }
            }

            if (entry.date || entry.text || entry.images.length) {
                journalEntries.push(entry);
            }
        }

        journalEntries.sort((a, b) => {
            const aDate = getJournalDate(a.date);
            const bDate = getJournalDate(b.date);
            const aTime = aDate ? aDate.getTime() : Number.MIN_SAFE_INTEGER;
            const bTime = bDate ? bDate.getTime() : Number.MIN_SAFE_INTEGER;

            return bTime - aTime;
        });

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

    for (let index = 0; index < journalEntries.length; index++) {
        const entry = journalEntries[index];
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
    }

    journalLeft.scrollTop = 0;
}


// journal photos

function displayJournalPhotos(entry) {
    const photos = document.createElement("div");

    photos.className = "journal-photos";
    photos.dataset.count = entry.images.length;

    for (let index = 0; index < entry.images.length; index++) {
        const photo = entry.images[index];
        const button = document.createElement("button");
        const image = document.createElement("img");

        button.className = "journal-photo";
        button.dataset.index = index;

        const seed = (currentEntryIndex + 1) * 31 + (index + 1) * 37;

        button.style.setProperty("--rotation", `${seed % 17 - 8}deg`);
        button.style.setProperty("--offset-x", `${seed % 7 - 3}px`);
        button.style.setProperty("--offset-y", `${seed % 9 - 4}px`);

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
    }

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

    openModal(journalPopup, closeJournal);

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
    closeModal(journalPopup);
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

    openModal(imageViewer, closeJournalImage);
}

function closeJournalImage() {
    if (!imageViewer.classList.contains("open")) return;

    closeModal(imageViewer);

    clearTimeout(imageCloseTimer);

    imageCloseTimer = setTimeout(() => {
        if (!imageViewer.classList.contains("open")) {
            expandedImage.removeAttribute("src");
        }
    }, 250);
}


// initialize journal

if (!isJournalReady) console.warn("journal markup is incomplete; journal controls disabled");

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

        if (!button) return;

        displayJournalEntry(Number(button.dataset.index));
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
}


// initialize journal metadata only

if (isJournalReady || updateTag) {
    loadJournal();
}


// initialize new content notifications

if (updateTag) {
    updateNewTag();

    setInterval(updateNewTag, 60000);
}
