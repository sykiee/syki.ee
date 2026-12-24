// written, collected and adapted from around the internet, take what you want :)
// original sources and related references are credited throughout.


// shared website helpers

export const CHICAGO_TZ = "America/Chicago";
export const siteRoot = new URL("../", import.meta.url);

export function siteURL(path) {
    return new URL(path.replace(/^\/(?!\/)/, ""), siteRoot);
}

export async function fetchJSON(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${url}`);
    }

    return response.json();
}

export function formatShortDate(date, { timeZone = CHICAGO_TZ, includeYear = true } = {}) {
    const parsed = new Date(date);

    if (date == null || !Number.isFinite(parsed.getTime())) return "";

    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-US", {
            timeZone,
            month: "short",
            day: "2-digit",
            year: "2-digit"
        }).formatToParts(parsed).map(({ type, value }) => [type, value])
    );

    return includeYear
        ? `${parts.month.toLowerCase()}. ${parts.day}. ${parts.year}`
        : `${parts.month.toLowerCase()}. ${parts.day}`;
}

const chicagoDayFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: CHICAGO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

export function getChicagoDay(date) {
    const parts = Object.fromEntries(
        chicagoDayFormatter.formatToParts(date).map(({ type, value }) => [type, value])
    );

    return `${parts.year}-${parts.month}-${parts.day}`;
}

let metadataRequest;

export function loadMetadata() {
    return metadataRequest ||= fetchJSON(siteURL("json/meta.json"), { cache: "no-cache" })
        .catch(error => {
            console.warn("site metadata unavailable:", error);
            return {};
        });
}


// shared popup focus, scroll lock and escape handling

const modalStack = [];
const inertStates = new Map();
const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function topModal() {
    return modalStack.at(-1);
}

function restoreInert() {
    for (const [element, previous] of inertStates) {
        element.inert = previous;
    }

    inertStates.clear();
}

function syncModalState() {
    const active = topModal();

    document.body.classList.toggle("modal-open", Boolean(active));

    if (!active) return;

    for (let element = active.element; element && element !== document.body; element = element.parentElement) {
        for (const sibling of element.parentElement.children) {
            if (sibling === element) continue;

            inertStates.set(sibling, sibling.inert);
            sibling.inert = true;
        }
    }
}

function focusableElements(element) {
    return [...element.querySelectorAll(selector)].filter(node =>
        !node.closest("[inert], [hidden]") &&
        node.getClientRects().length &&
        getComputedStyle(node).visibility === "visible"
    );
}

function focusModal(modal) {
    if (!modal) return;

    const target = modal.focusTarget || focusableElements(modal.element)[0] || modal.element;

    target.focus({ preventScroll: true });

    if (!modal.element.contains(document.activeElement)) {
        requestAnimationFrame(() => {
            if (topModal() === modal && !modal.element.contains(document.activeElement)) {
                target.focus({ preventScroll: true });
            }
        });
    }
}

export function openModal(element, close, focusTarget, opener = document.activeElement) {
    if (!element || modalStack.some(modal => modal.element === element)) return;

    const active = topModal();

    if (active && !active.element.contains(element)) return;

    restoreInert();

    const modal = { element, close, focusTarget, previousFocus: opener };

    if (!element.hasAttribute("tabindex")) element.tabIndex = -1;

    element.inert = false;
    element.classList.add("open");

    modalStack.push(modal);

    syncModalState();
    focusModal(modal);
}

export function closeModal(element) {
    const modal = topModal();

    if (!modal || modal.element !== element) return;

    restoreInert();
    modalStack.pop();

    element.classList.remove("open");
    element.inert = true;

    syncModalState();

    if (modal.previousFocus?.isConnected && !modal.previousFocus.closest("[inert]")) {
        modal.previousFocus.focus({ preventScroll: true });
    } else if (topModal()) {
        focusModal(topModal());
    }
}

document.addEventListener("keydown", event => {
    const modal = topModal();

    if (!modal) return;

    if (event.key === "Escape") {
        event.preventDefault();
        modal.close();
        return;
    }

    if (event.key !== "Tab") return;

    const items = focusableElements(modal.element);
    const first = items[0];
    const last = items.at(-1);

    if (!first) {
        event.preventDefault();
        focusModal(modal);
    } else if (event.shiftKey && (document.activeElement === first || !items.includes(document.activeElement))) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !items.includes(document.activeElement))) {
        event.preventDefault();
        first.focus();
    }
});

document.addEventListener("focusin", event => {
    const modal = topModal();

    if (modal && !modal.element.contains(event.target)) focusModal(modal);
});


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

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let revealed = false;

    function reveal() {
        if (revealed) return;

        revealed = true;

        loader.classList.add("hidden");
        document.body.classList.add("loaded");

        const finish = () => document.body.classList.add("animations-finished");
        const footer = document.getElementById("footer");

        if (reduceMotion || !footer) {
            finish();
        } else {
            footer.addEventListener("transitionend", finish, { once: true });
            setTimeout(finish, 1800);
        }
    }

    if (reduceMotion) {
        reveal();
        return;
    }

    setTimeout(() => {
        loader.addEventListener("animationend", reveal, { once: true });
        loader.classList.add("hidden");
        setTimeout(reveal, 1300);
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
        const data = await fetchJSON(siteURL("json/status.json"), { cache: "no-cache" });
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
        const data = await fetchJSON(siteURL("json/currently.json"), { cache: "no-cache" });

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
        const result = await fetchJSON(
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

    if (!polaroid || !photo) return;

    try {
        const data = await fetchJSON(
            siteURL("json/polaroid.json"),
            { cache: "no-cache" }
        );

        const images = (
            Array.isArray(data.images)
                ? data.images
                : [data.image]
        ).filter(image =>
            typeof image === "string" && image.trim()
        );

        if (!images.length) return;

        // single photograph

        if (images.length === 1) {
            photo.src = siteURL(images[0]).href;
            return;
        }

        // multiple photographs

        let current = 0;

        polaroid.classList.add("polaroid-stack");
        polaroid.replaceChildren();
        polaroid.tabIndex = 0;
        polaroid.setAttribute("role", "button");

        const cards = images.map(image => {
            const card = document.createElement("div");
            const picture = document.createElement("img");

            card.className = "polaroid-card";

            picture.src = siteURL(image).href;
            picture.alt = "";
            picture.loading = "lazy";
            picture.draggable = false;

            card.appendChild(picture);
            polaroid.appendChild(card);

            return card;
        });

        function updateStack() {
            cards.forEach((card, index) => {
                const position =
                    (index - current + cards.length) % cards.length;

                card.dataset.position = position;
                card.hidden = position > 2;
            });

            polaroid.setAttribute(
                "aria-label",
                `Next photograph, ${current + 1} of ${cards.length}`
            );
        }

        function switchPhoto(direction = 1) {
            current =
                (current + direction + cards.length) % cards.length;

            updateStack();
        }

        polaroid.addEventListener("click", () => {
            switchPhoto();
        });

        polaroid.addEventListener("keydown", event => {
            if (["Enter", " ", "ArrowRight"].includes(event.key)) {
                event.preventDefault();
                switchPhoto();
            }

            if (event.key === "ArrowLeft") {
                event.preventDefault();
                switchPhoto(-1);
            }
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
let mode;

function hideTooltip() {
    clearTimeout(timer);

    tooltip.hidden = true;
    target = null;
    mode = null;
}

function positionTooltip(x, y) {
    const margin = 8;
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;

    tooltip.style.left = `${Math.max(margin, Math.min(x + 10, innerWidth - width - margin))}px`;
    tooltip.style.top = `${Math.max(margin, y + 12 + height > innerHeight ? y - height - 12 : y + 12)}px`;
}

function showTooltip(element, x, y, inputMode) {
    if (target === element && mode === inputMode) return;

    hideTooltip();

    if (!element.dataset.tooltip && element.title) {
        element.dataset.tooltip = element.title;
        element.removeAttribute("title");
    }

    const message = element.dataset.tooltip;

    if (!message) return;

    target = element;
    mode = inputMode;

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

    if (element) showTooltip(element, event.clientX, event.clientY, "pointer");
});

document.addEventListener("pointermove", event => {
    if (mode === "pointer" && !tooltip.hidden) positionTooltip(event.clientX, event.clientY);
});

document.addEventListener("pointerout", event => {
    if (
        mode === "pointer" &&
        target &&
        !(event.relatedTarget instanceof Node && target.contains(event.relatedTarget))
    ) hideTooltip();
});

document.addEventListener("focusin", event => {
    const element = event.target.closest?.("[data-tooltip], [title]");

    if (!element || !element.matches(":focus-visible")) return;

    const rect = element.getBoundingClientRect();

    showTooltip(element, rect.left, rect.bottom, "focus");
});

document.addEventListener("focusout", event => {
    if (
        mode === "focus" &&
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
    openModal(clipboardPopup, closeClipboard, clipboardClose, clipboardButton);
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
    mobileWidgets.forEach(item => {
        item.home = document.createComment(`${item.widget.id} home`);
        item.widget.before(item.home);

        item.button.addEventListener("click", () => {
            if (!mobileLayout.matches) return;

            mobileWidgetPopup.dataset.widget = item.widget.id;

            openModal(
                mobileWidgetPopup,
                closeMobileWidget,
                mobileWidgetClose,
                item.button
            );
        });
    });

    function updateMobileWidgets() {
        if (!mobileLayout.matches) {
            closeMobileWidget();
        }

        mobileWidgets.forEach(item => {
            item.button.hidden = !mobileLayout.matches;

            if (mobileLayout.matches) {
                mobileWidgetPanel.append(item.widget);
            } else {
                item.home.after(item.widget);
            }
        });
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