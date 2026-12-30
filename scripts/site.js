// written, collected and adapted from around the internet, take what you want :)
// original sources and related references are credited throughout.


// shared website helpers

export const chicagoTimezone = "America/Chicago";
export const siteRoot = new URL("../", import.meta.url);

export function siteUrl(path) {
    return new URL(path.replace(/^\/(?!\/)/, ""), siteRoot);
}

export async function fetchJson(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${url}`);
    }

    return response.json();
}

export function formatShortDate(date, options = {}) {
    const parsed = new Date(date);

    if (date == null || !Number.isFinite(parsed.getTime())) return "";

    const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: options.timeZone || chicagoTimezone,
        month: "short",
        day: "2-digit",
        year: "2-digit"
    });

    const parts = {};

    for (const part of formatter.formatToParts(parsed)) {
        parts[part.type] = part.value;
    }

    const shortDate = parts.month.toLowerCase() + ". " + parts.day;

    if (options.includeYear === false) return shortDate;

    return shortDate + ". " + parts.year;
}

const chicagoDayFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: chicagoTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

export function getChicagoDay(date) {
    const parts = {};

    for (const part of chicagoDayFormatter.formatToParts(date)) {
        parts[part.type] = part.value;
    }

    return parts.year + "-" + parts.month + "-" + parts.day;
}

let metadataRequest;

export function loadMetadata() {
    if (!metadataRequest) {
        metadataRequest = fetchJson(siteUrl("json/meta.json"), { cache: "no-cache" })
            .catch(error => {
                console.warn("site metadata unavailable:", error);
                return {};
            });
    }

    return metadataRequest;
}


// popups

const openPopups = [];

function currentPopup() {
    return openPopups[openPopups.length - 1];
}

export function openModal(element, close) {
    if (!element || element.classList.contains("open")) return;

    const popup = currentPopup();

    if (popup && !popup.element.contains(element)) return;

    element.classList.add("open");
    openPopups.push({ element: element, close: close });

    document.body.classList.add("modal-open");
}

export function closeModal(element) {
    const popup = currentPopup();

    if (!popup || popup.element !== element) return;

    element.classList.remove("open");
    openPopups.pop();

    if (openPopups.length === 0) {
        document.body.classList.remove("modal-open");
    }
}

document.addEventListener("keydown", event => {
    const popup = currentPopup();

    if (popup && event.key === "Escape") {
        event.preventDefault();
        popup.close();
    }
});


// loading screen

const loader = document.getElementById("loading-screen");
let loaderFinished = false;

function hideLoader() {
    if (loaderFinished) return;

    loaderFinished = true;

    setTimeout(() => {
        if (loader) loader.classList.add("hidden");

        document.body.classList.add("loaded");

        setTimeout(() => {
            document.body.classList.add("animations-finished");
        }, 1750);

    }, 200);
}

if (document.readyState === "complete") {
    hideLoader();
} else {
    window.addEventListener("load", hideLoader, { once: true });
    setTimeout(hideLoader, 1500);
}


// rotate background on refresh

const backgrounds = [];

for (let i = 1; i <= 5; i++) {
    backgrounds.push(siteUrl("images/background-" + i + ".jpg").href);
}

let backgroundIndex = 0;

try {
    const lastIndex = Number.parseInt(
        localStorage.getItem("syki.background-index") ??
        localStorage.getItem("last_index"),
        10
    );

    if (Number.isFinite(lastIndex)) {
        backgroundIndex = ((lastIndex + 1) % backgrounds.length + backgrounds.length) % backgrounds.length;
    }

    localStorage.setItem("syki.background-index", String(backgroundIndex));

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
        const data = await fetchJson(siteUrl("json/status.json"), { cache: "no-cache" });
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
    const metadata = await loadMetadata();
    const date = metadata.status ? new Date(metadata.status) : null;

    if (date && Number.isFinite(date.getTime())) {
        statusDate = date;
        updateStatusTime();
    } else {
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


// notepad tabs

const notepadTabs = document.querySelectorAll(".notepad-tab");
const notepadContent = document.getElementById("notepad-content");
const notepadUpdates = document.getElementById("notepad-updates");
const notepadCurrently = document.getElementById("currently-content");
const notepadCurrentlySection = document.getElementById("notepad-currently");
const notepadButtons = document.getElementById("notepad-buttons");
const notepadGuestbook = document.getElementById("notepad-guestbook");

for (const tab of notepadTabs) {
    tab.addEventListener("click", () => {
        for (const button of notepadTabs) {
            button.classList.remove("active");
        }

        tab.classList.add("active");

        if (notepadUpdates) notepadUpdates.hidden = tab.id !== "updates-tab";
        if (notepadCurrentlySection) notepadCurrentlySection.hidden = tab.id !== "currently-tab";
        if (notepadButtons) notepadButtons.hidden = tab.id !== "buttons-tab";
        if (notepadGuestbook) notepadGuestbook.hidden = tab.id !== "guestbook-tab";

        if (notepadContent) notepadContent.scrollTop = 0;
    });
}


// load currently

async function loadCurrently() {
    if (!notepadCurrently) return;

    try {
        const data = await fetchJson(siteUrl("json/currently.json"), { cache: "no-cache" });

        const fields = [
            ["playing", "playing"],
            ["watching", "watching"],
            ["reading", "reading"],
            ["working", "working on"]
        ];

        notepadCurrently.replaceChildren();

        for (const field of fields) {
            const key = field[0];
            const label = field[1];

            if (typeof data[key] !== "string" || !data[key].trim()) continue;

            const paragraph = document.createElement("p");
            const heading = document.createElement("b");

            heading.textContent = `${label}: `;

            paragraph.append(
                heading,
                document.createTextNode(data[key])
            );

            notepadCurrently.appendChild(paragraph);
        }

        if (!notepadCurrently.children.length) {
            notepadCurrently.textContent = "nothing here yet.";
        }

    } catch (error) {
        console.error("currently error:", error);
        notepadCurrently.textContent = "couldn't load currently.";
    }
}

// discord presence | {https://github.com/Phineas/lanyard}

async function loadDiscordPresence() {
    if (!notepadCurrently || document.hidden) return;

    let presence = document.getElementById("currently-discord");

    if (!presence) {
        presence = document.createElement("p");
        presence.id = "currently-discord";

        presence.innerHTML = `
            <b>status:</b>
            <span id="currently-discord-status">checking...</span>
        `;

        notepadCurrently.prepend(presence);
    }

    const status = document.getElementById(
        "currently-discord-status"
    );

    try {
        const result = await fetchJson(
            "https://api.lanyard.rest/v1/users/384860738482733057",
            {
                cache: "no-store",
                signal: AbortSignal.timeout(10000)
            }
        );

        if (!result.success || !result.data) {
            throw new Error("presence unavailable");
        }

        const discordStatus = result.data.discord_status;

        const messages = {
            online: "i'm online!",
            idle: "i'm away!",
            dnd: "do not disturb!",
            offline: "i'm offline!"
        };

        status.textContent = messages[discordStatus] || "unknown";
        status.dataset.status = discordStatus;

    } catch {
        status.textContent = "unknown";
        status.dataset.status = "unknown";
    }
}

loadCurrently().then(loadDiscordPresence);

setInterval(loadDiscordPresence, 30000);


// load polaroids

async function loadPolaroid() {
    const polaroid = document.getElementById("polaroid");
    const photo = document.getElementById("polaroid-photo");
    const desktopPolaroid = matchMedia("(min-width: 701px)");

    if (!polaroid || !photo) return;

    try {
        const data = await fetchJson(
            siteUrl("json/polaroid.json"),
            { cache: "no-cache" }
        );

        let images = [];

        if (Array.isArray(data.images)) {
            images = data.images;
        } else {
            images = [data.image];
        }

        images = images.filter(image => typeof image === "string" && image.trim());

        if (!images.length) return;

        if (images.length === 1) {
            photo.src = siteUrl(images[0]).href;
            return;
        }

        let current = 0;
        let expandedCard = null;

        polaroid.classList.add("polaroid-stack");
        polaroid.replaceChildren();

        const cards = [];

        for (const image of images) {
            const card = document.createElement("div");
            const picture = document.createElement("img");

            card.className = "polaroid-card";

            picture.src = siteUrl(image).href;
            picture.loading = "lazy";
            picture.draggable = false;

            card.appendChild(picture);
            polaroid.appendChild(card);

            cards.push(card);
        }

        function updateStack() {
            for (let i = 0; i < cards.length; i++) {
                const position = (i - current + cards.length) % cards.length;

                cards[i].dataset.position = position;
                cards[i].hidden = position > 2;
            }
        }

        function switchPhoto(direction = 1) {
            current =
                (current + direction + cards.length) % cards.length;

            updateStack();
        }

        function closeExpandedPolaroid() {
            if (expandedCard) expandedCard.classList.remove("expanded");

            polaroid.classList.remove("expanded");
            expandedCard = null;
        }

        function expandPolaroid(card) {
            if (expandedCard === card) {
                closeExpandedPolaroid();
                return;
            }

            closeExpandedPolaroid();

            expandedCard = card;

            polaroid.classList.add("expanded");
            card.classList.add("expanded");
        }

        polaroid.addEventListener("click", event => {
            if (desktopPolaroid.matches) {
                const card = event.target.closest(".polaroid-card");

                if (card && !card.hidden) {
                    expandPolaroid(card);
                }

                return;
            }

            switchPhoto();
        });

        document.addEventListener("keydown", event => {
            if (!polaroid.matches(":hover") && !expandedCard) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            if (desktopPolaroid.matches && cards.length <= 3) return;

            event.preventDefault();
            closeExpandedPolaroid();

            if (event.key === "ArrowLeft") {
                switchPhoto(-1);
            } else {
                switchPhoto();
            }
        });

        document.addEventListener("click", event => {
            if (expandedCard && !polaroid.contains(event.target)) {
                closeExpandedPolaroid();
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closeExpandedPolaroid();
            }
        });

        desktopPolaroid.addEventListener("change", () => {
            closeExpandedPolaroid();
            updateStack();
        });

        updateStack();

    } catch (error) {
        console.error("polaroid error:", error);
    }
}

loadPolaroid();


// currently and footer dates

const currentlyDate = document.getElementById("notepad-currently-date");
const lastUpdated = document.getElementById("last-updated");

if (currentlyDate || lastUpdated) {
    loadMetadata().then(metadata => {
        if (currentlyDate) {
            currentlyDate.textContent = `last updated: ${formatShortDate(metadata.currently) || "unknown"}`;
        }

        if (lastUpdated) {
            lastUpdated.textContent = formatShortDate(metadata.site) || "unknown";
        }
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
    const control = event.target.closest?.(
        "button:not(:disabled), a[href]"
    );

    if (!control) return;

    if (event.target.closest("#aquarium-button")) {
        playSound(aquariumSound);
    } else if (event.target.closest(
        "#journal-icon, .journal-entry, #journal-archive-tab, #journal-entry-tab"
    )) {
        playSound(journalSound);
    } else {
        playSound(tapSound);
    }
});


// tooltips | {https://manos.malihu.gr/style-my-tooltips-jquery-plugin/}

const tooltip = document.createElement("div");

tooltip.id = "site-tooltip";
tooltip.hidden = true;

document.body.appendChild(tooltip);

let target;
let timer;

function hideTooltip() {
    clearTimeout(timer);

    tooltip.hidden = true;
    target = null;
}

function positionTooltip(x, y) {
    const margin = 8;
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;

    tooltip.style.left = `${Math.max(margin, Math.min(x + 10, innerWidth - width - margin))}px`;
    tooltip.style.top = `${Math.max(margin, y + 12 + height > innerHeight ? y - height - 12 : y + 12)}px`;
}

function showTooltip(element, x, y) {
    if (target === element) return;

    hideTooltip();

    if (!element.dataset.tooltip && element.title) {
        element.dataset.tooltip = element.title;
        element.removeAttribute("title");
    }

    const message = element.dataset.tooltip;

    if (!message) return;

    target = element;

    timer = setTimeout(() => {
        if (!element.isConnected || target !== element) return;

        tooltip.textContent = message;
        tooltip.hidden = false;

        positionTooltip(x, y);
    }, 100);
}

document.addEventListener("pointerover", event => {
    if (event.pointerType === "touch") return;

    const element = event.target.closest?.("[data-tooltip], [title]");

    if (element) showTooltip(element, event.clientX, event.clientY);
});

document.addEventListener("pointermove", event => {
    if (!tooltip.hidden) positionTooltip(event.clientX, event.clientY);
});

document.addEventListener("pointerout", event => {
    if (
        target &&
        !(event.relatedTarget instanceof Node && target.contains(event.relatedTarget))
    ) hideTooltip();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") hideTooltip();
});

document.addEventListener("pointerdown", hideTooltip);
window.addEventListener("scroll", hideTooltip, true);
window.addEventListener("resize", hideTooltip);


// clipboard popup | {https://jasonwatmore.com/post/2023/01/04/vanilla-js-css-modal-popup-dialog-tutorial-with-example}

const clipboardPopup = document.getElementById("clipboard-popup");
const clipboardClose = document.getElementById("clipboard-close");
const clipboardButton = document.getElementById("clipboard-button");

function openClipboard() {
    openModal(clipboardPopup, closeClipboard);
}

function closeClipboard() {
    closeModal(clipboardPopup);
}

clipboardButton?.addEventListener("click", openClipboard);
clipboardClose?.addEventListener("click", closeClipboard);

clipboardPopup?.addEventListener("click", event => {
    if (event.target === clipboardPopup) closeClipboard();
});


// mobile widget popup

const mobileLayout = matchMedia("(max-width: 700px)");
const mobileWidgetPopup = document.getElementById("mobile-widget-popup");
const mobileWidgetPanel = document.getElementById("mobile-widget-panel");
const mobileWidgetClose = document.getElementById("mobile-widget-close");

const mobileWidgets = [
    {
        widget: document.getElementById("phone"),
        button: document.getElementById("mobile-phone-button")
    },
    {
        widget: document.getElementById("polaroid"),
        button: document.getElementById("mobile-polaroid-button")
    }
];

function closeMobileWidget() {
    closeModal(mobileWidgetPopup);
}

if (
    mobileWidgetPopup &&
    mobileWidgetPanel &&
    mobileWidgetClose &&
    mobileWidgets.every(item => item.widget && item.button)
) {
    for (const item of mobileWidgets) {
        item.home = document.createComment(`${item.widget.id} home`);
        item.widget.before(item.home);

        item.button.addEventListener("click", () => {
            if (!mobileLayout.matches) return;

            mobileWidgetPopup.dataset.widget = item.widget.id;

            openModal(mobileWidgetPopup, closeMobileWidget);
        });
    }

    function updateMobileWidgets() {
        if (!mobileLayout.matches) {
            closeMobileWidget();
        }

        for (const item of mobileWidgets) {
            item.button.hidden = !mobileLayout.matches;

            if (mobileLayout.matches) {
                mobileWidgetPanel.append(item.widget);
            } else {
                item.home.after(item.widget);
            }
        }
    }

    mobileWidgetClose.addEventListener("click", closeMobileWidget);

    mobileWidgetPopup.addEventListener("click", event => {
        if (event.target === mobileWidgetPopup) {
            closeMobileWidget();
        }
    });

    mobileLayout.addEventListener("change", updateMobileWidgets);

    updateMobileWidgets();
}
