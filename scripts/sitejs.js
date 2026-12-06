// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


let blogPosts = [];


// custom tooltips | {https://manos.malihu.gr/style-my-tooltips-jquery-plugin/}

if (typeof jQuery !== "undefined" && jQuery.fn.style_my_tooltips) {
    jQuery(document).ready(function () {
        jQuery("[title]").not("#discord-card [title]").style_my_tooltips({
            tip_follows_cursor: true,
            tip_delay_time: 100,
            tip_fade_speed: 200,
            attribute: "title"
        });
    });
}


// loading screen | {https://stackoverflow.com/questions/1853662/}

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


// rotate background on refresh | {https://stackoverflow.com/questions/55170278/}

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


// blog elements

const blogPage = document.getElementById("blog-page");
const blogButton = document.getElementById("blog-button");


// journal date formatting | {https://stackoverflow.com/questions/15141762/}

const oneDay = 24 * 60 * 60 * 1000;
const timeZone = "America/Chicago";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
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

function getPostDay(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? value
        : getChicagoDay(new Date(value));
}


// blog popup | {https://jasonwatmore.com/post/2023/01/04/vanilla-js-css-modal-popup-dialog-tutorial-with-example}

const notebookImage = new Image();

notebookImage.src = new URL("../images/notepad.png", import.meta.url).href;

let openRequest = 0;


// image preloading | {https://stackoverflow.com/questions/2342132/}

function waitForImage(image) {
    image.loading = "eager";

    if (typeof image.decode === "function") {
        return image.decode().catch(() => { });
    }

    if (image.complete) return Promise.resolve();

    return new Promise(resolve => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
    });
}

async function openBlog() {
    if (blogPage.classList.contains("open")) return;

    const request = ++openRequest;

    blogPage.classList.remove("loaded");
    blogPage.classList.add("open");
    document.body.classList.add("blog-open");

    const images = [...notebookImages.querySelectorAll("img")].slice(0, 4);

    let timeout;

    await Promise.race([
        Promise.all([
            waitForImage(notebookImage),
            ...images.map(waitForImage),
            document.fonts?.ready
        ]),

        new Promise(resolve => {
            timeout = setTimeout(resolve, 4000);
        })
    ]);

    clearTimeout(timeout);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            if (request === openRequest && blogPage.classList.contains("open")) {
                blogPage.classList.add("loaded");
            }
        });
    });
}

function closeBlog() {
    openRequest++;

    closeBlogImage();

    blogPage.classList.remove("open", "loaded");
    document.body.classList.remove("blog-open");
}

blogButton?.addEventListener("click", openBlog);

blogPage?.addEventListener("click", event => {
    if (event.target === blogPage) {
        closeBlog();
    }
});


// blog photo journal | {https://stackoverflow.com/questions/60620498/}

const notebookDate = document.getElementById("notebook-date");
const notebookPosted = document.getElementById("notebook-posted");
const notebookAgo = document.getElementById("notebook-ago");
const notebookImages = document.getElementById("notebook-images");
const notebookText = document.getElementById("notebook-text");
const notebookCounter = document.getElementById("notebook-counter");
const notebookBack = document.getElementById("notebook-back");
const notebookForward = document.getElementById("notebook-forward");

const imageViewer = document.getElementById("notebook-image-viewer");
const expandedImage = document.getElementById("notebook-expanded-image");
const previousImage = document.getElementById("notebook-image-previous");
const nextImage = document.getElementById("notebook-image-next");

let currentPost = 0;
let currentImage = 0;
let imageCloseTimer;

function updateBlog() {
    const post = blogPosts[currentPost];

    if (!post) return;

    const day = getPostDay(post.date);
    const date = new Date(`${day}T00:00:00Z`);

    const formattedDate = date.toLocaleDateString("en-US", {
        month: "2-digit",
        day: "2-digit",
        year: "2-digit",
        timeZone: "UTC"
    });

    const today = Date.parse(`${getChicagoDay(new Date())}T00:00:00Z`);
    const daysAgo = Math.max(0, Math.floor((today - date.getTime()) / oneDay));

    notebookDate.textContent = "[ bruce's journal ]";
    notebookPosted.textContent = formattedDate;
    notebookAgo.textContent = `(${daysAgo}d ago)`;

    notebookImages.replaceChildren();
    notebookImages.scrollTop = 0;

    post.images.forEach((imagePath, index) => {
        const image = document.createElement("img");

        image.src = imagePath;
        image.className = "blog-gallery-image";
        image.alt = `photo ${index + 1} from blog post`;
        image.loading = "lazy";
        image.decoding = "async";
        image.dataset.index = index;
        image.tabIndex = 0;
        image.setAttribute("role", "button");

        notebookImages.appendChild(image);
    });

    notebookText.textContent = post.text || "";
    notebookText.scrollTop = 0;
    notebookCounter.textContent = `${currentPost + 1}/${blogPosts.length}`;

    notebookBack.disabled = currentPost === blogPosts.length - 1;
    notebookForward.disabled = currentPost === 0;

    closeBlogImage();
}


// expanded images

function updateExpandedImage() {
    const images = blogPosts[currentPost].images;

    expandedImage.src = images[currentImage];
    expandedImage.alt = `photo ${currentImage + 1} of ${images.length}`;
}

function openBlogImage(index) {
    const images = blogPosts[currentPost]?.images;

    if (!images?.length) return;

    clearTimeout(imageCloseTimer);

    currentImage = index;
    updateExpandedImage();

    const showArrows = images.length > 1;

    previousImage.hidden = !showArrows;
    nextImage.hidden = !showArrows;

    imageViewer.classList.add("open");
}

function closeBlogImage() {
    if (!imageViewer.classList.contains("open")) return;

    imageViewer.classList.remove("open");

    clearTimeout(imageCloseTimer);

    imageCloseTimer = setTimeout(() => {
        if (!imageViewer.classList.contains("open")) {
            expandedImage.removeAttribute("src");
        }
    }, 250);
}

function changeBlogImage(direction) {
    const images = blogPosts[currentPost].images;

    if (images.length < 2) return;

    currentImage = (currentImage + direction + images.length) % images.length;

    updateExpandedImage();
}

notebookImages.addEventListener("click", event => {
    const image = event.target.closest(".blog-gallery-image");

    if (!image) return;

    openBlogImage(Number(image.dataset.index));
});

notebookImages.addEventListener("keydown", event => {
    const image = event.target.closest(".blog-gallery-image");

    if (!image) return;

    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openBlogImage(Number(image.dataset.index));
    }
});

expandedImage.addEventListener("click", closeBlogImage);

imageViewer.addEventListener("click", event => {
    if (event.target === imageViewer) {
        closeBlogImage();
    }
});

previousImage.addEventListener("click", event => {
    event.stopPropagation();
    changeBlogImage(-1);
});

nextImage.addEventListener("click", event => {
    event.stopPropagation();
    changeBlogImage(1);
});


// notebook navigation

notebookBack.addEventListener("click", () => {
    if (currentPost < blogPosts.length - 1) {
        currentPost++;
        updateBlog();
    }
});

notebookForward.addEventListener("click", () => {
    if (currentPost > 0) {
        currentPost--;
        updateBlog();
    }
});


// keyboard controls

document.addEventListener("keydown", event => {
    if (imageViewer.classList.contains("open")) {
        if (event.key === "Escape") {
            closeBlogImage();
        } else if (event.key === "ArrowLeft") {
            changeBlogImage(-1);
        } else if (event.key === "ArrowRight") {
            changeBlogImage(1);
        }

        return;
    }

    if (event.key === "Escape" && blogPage.classList.contains("open")) {
        closeBlog();
    }
});


// new blog notification | {https://stackoverflow.com/questions/19839860/}

const updateTag = document.querySelector(".update-tag");

function updateNewTag() {
    if (!updateTag || !blogPosts.length) return;

    const value = blogPosts[0].date;
    const now = new Date();
    const age = now.getTime() - Date.parse(value);

    const isNew = /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? value === getChicagoDay(now)
        : age >= 0 && age < oneDay;

    updateTag.classList.toggle("show", isNew);
}


// load journal posts | {https://stackoverflow.com/questions/10123953/}

async function loadBlogPosts() {
    notebookBack.disabled = true;
    notebookForward.disabled = true;
    notebookText.textContent = "loading journal posts...";

    try {
        const response = await fetch(
            new URL("../json/blog-posts.json", import.meta.url),
            { cache: "no-cache" }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const posts = await response.json();

        if (!Array.isArray(posts)) {
            throw new Error("blog-posts.json must contain an array");
        }

        blogPosts = posts.map(post => ({
            ...post,
            images: Array.isArray(post.images) ? post.images : []
        })).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

        currentPost = 0;

        if (!blogPosts.length) {
            notebookText.textContent = "no journal posts yet.";
            notebookCounter.textContent = "0/0";
            return;
        }

        updateBlog();
        updateNewTag();

    } catch (error) {
        console.error("journal error:", error);
        notebookText.textContent = "couldn't load journal posts.";
    }
}

loadBlogPosts();
setInterval(updateNewTag, 60000);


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


// spotify playlists | {https://developer.spotify.com/documentation/embeds/reference/oembed}

const phoneContent = document.getElementById("phone-content");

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
            `https://open.spotify.com/oembed?url=${encodeURIComponent(playlist.url)}`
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


// load playlists

async function loadPlaylists() {
    phoneContent.textContent = "loading playlists...";

    try {
        const response = await fetch(
            new URL("../json/playlists.json", import.meta.url),
            { cache: "no-cache" }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const playlists = await response.json();

        const items = await Promise.all(
            playlists.map(createPlaylist)
        );

        phoneContent.replaceChildren(...items);

        if (!items.length) {
            phoneContent.textContent = "no playlists yet.";
        }

    } catch (error) {
        console.error("playlists error:", error);
        phoneContent.textContent = "couldn't load playlists.";
    }
}

if (phoneContent) {
    loadPlaylists();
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
    } else if (event.target.closest("#blog-button")) {
        playSound(journalSound);
    } else {
        playSound(tapSound);
    }
});


// credits popup

const creditsPage = document.getElementById("credits-page");
const creditsButton = document.getElementById("credits-button");
const creditsClipboard = document.getElementById("credits-clipboard");

function openCredits() {
    if (!creditsPage || creditsPage.classList.contains("open")) return;

    creditsPage.inert = false;
    creditsPage.classList.add("open");
    document.body.classList.add("credits-open");

    creditsClipboard?.focus({ preventScroll: true });
}

function closeCredits() {
    if (!creditsPage?.classList.contains("open")) return;

    creditsPage.classList.remove("open");
    document.body.classList.remove("credits-open");

    creditsButton?.focus({ preventScroll: true });
    creditsPage.inert = true;
}

creditsButton?.addEventListener("click", openCredits);

creditsPage?.addEventListener("click", event => {
    if (event.target === creditsPage) {
        closeCredits();
    }
});

document.addEventListener("keydown", event => {
    if (!creditsPage?.classList.contains("open")) return;

    if (event.key === "Escape") {
        closeCredits();
    }

    if (event.key === "Tab") {
        const links = [...creditsPage.querySelectorAll("a[href], button:not(:disabled)")];
        const first = links[0];
        const last = links[links.length - 1];

        if (!first) {
            event.preventDefault();
            return;
        }

        if (event.shiftKey && (
            document.activeElement === first ||
            document.activeElement === creditsClipboard
        )) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
});