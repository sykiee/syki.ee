// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


// custom tooltips | {https://manos.malihu.gr/style-my-tooltips-jquery-plugin/}

(function ($) {
    $(document).ready(function () {
        $("[title]").not("#discord-card [title]").style_my_tooltips({
            tip_follows_cursor: true,
            tip_delay_time: 100,
            tip_fade_speed: 200,
            attribute: "title"
        });
    });
})(jQuery);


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
    new URL(
        `../images/background-${index + 1}.jpg`,
        import.meta.url
    ).href
);

let backgroundIndex = 0;

try {
    const lastIndex = Number.parseInt(
        localStorage.getItem("last_index"),
        10
    );

    if (Number.isFinite(lastIndex)) {
        backgroundIndex = (
            (lastIndex + 1) % backgrounds.length +
            backgrounds.length
        ) % backgrounds.length;
    }

    localStorage.setItem(
        "last_index",
        String(backgroundIndex)
    );
} catch {
    backgroundIndex = Math.floor(
        Math.random() * backgrounds.length
    );
}

document.body.style.setProperty(
    "--background-url",
    `url("${backgrounds[backgroundIndex]}")`
);


// external link confirmation | {https://github.com/darkylmnx/CustomConfirm}

function confirmExternalLink(url) {
    if (document.querySelector(".c2")) return;

    const destination = new URL(url, window.location.href);

    if (!["http:", "https:"].includes(destination.protocol)) return;

    window.CustomConfirm({
        title: "leaving sykiee.me",
        body: "are you sure you want to visit:",
        btn_yes: "yes",
        btn_no: "no",
        has_overlay: true
    }, confirmed => {
        if (confirmed) {
            window.open(
                destination.href,
                "_blank",
                "noopener,noreferrer"
            );
        }
    });

    const body = document.querySelector(".c2 .c2_body");

    if (!body) return;

    const message = document.createElement("div");
    message.textContent = "are you sure you want to visit:";

    const link = document.createElement("strong");
    link.textContent = destination.href;

    body.replaceChildren(message, link);
}

// external link event delegation | {https://stackoverflow.com/questions/203198/}

document.addEventListener("click", event => {
    const link = event.target.closest?.("a[href]");

    if (!link || event.defaultPrevented) return;

    const url = new URL(link.href, window.location.href);

    if (
        !["http:", "https:"].includes(url.protocol) ||
        url.origin === window.location.origin
    ) {
        return;
    }

    event.preventDefault();

    confirmExternalLink(url.href);
});


// status.cafe widget | {https://status.cafe/current-status}

const statusCafe = document.getElementById("statuscafe");
const statusCafeInner = document.getElementById("statuscafe-inner");
const statusCafeTime = document.getElementById("statuscafe-time");

const statusCafeUrl = "https://status.cafe/users/grasscanons";

// status cafe marquee | {https://stackoverflow.com/questions/48322031/}

function updateStatusCafeMarquee() {
    const text = statusCafeInner?.querySelector(
        ".statuscafe-marquee-text"
    );

    if (!text) return;

    statusCafeInner.classList.toggle(
        "marquee",
        text.scrollWidth > statusCafeInner.clientWidth
    );
}

if (statusCafeInner && statusCafeTime) {
    fetch(`${statusCafeUrl}/status.json`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            return response.json();
        })
        .then(data => {
            statusCafeTime.textContent = data.timeAgo;

            const text = document.createElement("span");

            text.className = "statuscafe-marquee-text";
            text.textContent = data.content || "no status yet.";

            statusCafeInner.replaceChildren(text);

            requestAnimationFrame(updateStatusCafeMarquee);

            document.fonts?.ready.then(updateStatusCafeMarquee);
        })
        .catch(() => {
            statusCafeInner.textContent = "couldn't load status.";
        });
}

window.addEventListener("resize", updateStatusCafeMarquee);

if (statusCafe) {
    statusCafe.setAttribute("role", "link");
    statusCafe.tabIndex = 0;

    statusCafe.addEventListener("click", () => {
        confirmExternalLink(statusCafeUrl);
    });

    statusCafe.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            confirmExternalLink(statusCafeUrl);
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


// global click sound | {https://stackoverflow.com/questions/71462733/}

const tapSound = new Audio(
    new URL("../audio/tap.mp3", import.meta.url).href
);

tapSound.preload = "auto";
tapSound.volume = 0.25;

document.addEventListener("click", event => {
    if (event.target.closest("#aquarium-open-button, #blog-open-button")) {
        return;
    }

    tapSound.currentTime = 0;

    tapSound.play().catch(error => {
        console.error("audio playback error:", error);
    });
});


// button sound effects | {https://stackoverflow.com/questions/8489710/}

const aquariumSound = new Audio(
    new URL("../audio/fish-swim.ogg", import.meta.url).href
);

const journalSound = new Audio(
    new URL("../audio/book-turn.mp3", import.meta.url).href
);

aquariumSound.preload = "auto";
aquariumSound.volume = 0.25;

journalSound.preload = "auto";
journalSound.volume = 0.25;

function playSound(sound) {
    sound.currentTime = 0;

    sound.play().catch(error => {
        console.error("audio playback error:", error);
    });
}

document.getElementById("aquarium-open-button")?.addEventListener("click", () => {
    playSound(aquariumSound);
});

document.getElementById("blog-open-button")?.addEventListener("click", () => {
    playSound(journalSound);
});