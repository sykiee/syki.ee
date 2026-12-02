// collected and adapted from around the internet, take what you want :)
// original authors and related references are credited throughout.


import { blogPosts as posts } from "./blog-posts.js";


// sort journal entries | {https://stackoverflow.com/questions/10123953/}

const blogPosts = [...posts].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

const blogPage = document.getElementById("blog-page");
const blogOpenButton = document.getElementById("blog-open-button");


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

notebookImage.src = new URL(
    "../images/notepad.png",
    import.meta.url
).href;

let openRequest = 0;


// image preloading | {https://stackoverflow.com/questions/2342132/}

function waitForImage(image) {
    image.loading = "eager";

    if (typeof image.decode === "function") {
        return image.decode().catch(() => {});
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

    const images = [...blogImages.querySelectorAll("img")].slice(0, 4);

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
            if (
                request === openRequest &&
                blogPage.classList.contains("open")
            ) {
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

blogOpenButton?.addEventListener("click", openBlog);

blogPage?.addEventListener("click", event => {
    if (event.target === blogPage) {
        closeBlog();
    }
});


// blog photo journal | {https://stackoverflow.com/questions/60620498/}

const blogDate = document.getElementById("blog-date");
const blogPosted = document.getElementById("blog-posted");
const blogAgo = document.getElementById("blog-ago");
const blogImages = document.getElementById("blog-images");
const blogText = document.getElementById("blog-text");
const blogCounter = document.getElementById("blog-counter");
const blogOlder = document.getElementById("blog-previous");
const blogNewer = document.getElementById("blog-next");

const blogImageViewer = document.getElementById("blog-image-viewer");
const blogExpandedImage = document.getElementById("blog-expanded-image");
const previousImage = document.getElementById("blog-image-previous");
const nextImage = document.getElementById("blog-image-next");

let currentPost = 0;
let currentImage = 0;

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

    const today = Date.parse(
        `${getChicagoDay(new Date())}T00:00:00Z`
    );

    const daysAgo = Math.max(
        0,
        Math.floor((today - date.getTime()) / oneDay)
    );

    blogDate.textContent = "[ bruce's journal ]";
    blogPosted.textContent = formattedDate;
    blogAgo.textContent = `(${daysAgo}d ago)`;

    blogImages.replaceChildren();
    blogImages.scrollTop = 0;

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

        blogImages.appendChild(image);
    });

    blogText.textContent = post.text || "";
    blogCounter.textContent = `${currentPost + 1}/${blogPosts.length}`;

    blogOlder.disabled = currentPost === blogPosts.length - 1;
    blogNewer.disabled = currentPost === 0;

    closeBlogImage();
}

function updateExpandedImage() {
    const images = blogPosts[currentPost].images;

    blogExpandedImage.src = images[currentImage];
    blogExpandedImage.alt = `photo ${currentImage + 1} of ${images.length}`;
}

function openBlogImage(index) {
    const images = blogPosts[currentPost].images;

    if (!images.length) return;

    currentImage = index;

    updateExpandedImage();

    const showArrows = images.length > 1;

    previousImage.hidden = !showArrows;
    nextImage.hidden = !showArrows;

    blogImageViewer.classList.add("open");
}

function closeBlogImage() {
    blogImageViewer.classList.remove("open");
    blogExpandedImage.removeAttribute("src");
}

function changeBlogImage(direction) {
    const images = blogPosts[currentPost].images;

    if (images.length < 2) return;

    currentImage = (
        currentImage + direction + images.length
    ) % images.length;

    updateExpandedImage();
}

blogImages.addEventListener("click", event => {
    const image = event.target.closest(".blog-gallery-image");

    if (!image) return;

    openBlogImage(Number(image.dataset.index));
});

blogImages.addEventListener("keydown", event => {
    const image = event.target.closest(".blog-gallery-image");

    if (!image) return;

    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openBlogImage(Number(image.dataset.index));
    }
});

blogExpandedImage.addEventListener("click", closeBlogImage);

blogImageViewer.addEventListener("click", event => {
    if (event.target === blogImageViewer) {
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

blogOlder.addEventListener("click", () => {
    if (currentPost < blogPosts.length - 1) {
        currentPost++;
        updateBlog();
    }
});

blogNewer.addEventListener("click", () => {
    if (currentPost > 0) {
        currentPost--;
        updateBlog();
    }
});

document.addEventListener("keydown", event => {
    if (document.querySelector(".c2")) return;

    if (blogImageViewer.classList.contains("open")) {
        if (event.key === "Escape") {
            closeBlogImage();
        } else if (event.key === "ArrowLeft") {
            changeBlogImage(-1);
        } else if (event.key === "ArrowRight") {
            changeBlogImage(1);
        }

        return;
    }

    if (
        event.key === "Escape" &&
        blogPage.classList.contains("open")
    ) {
        closeBlog();
    }
});

updateBlog();


// new blog notification | {https://stackoverflow.com/questions/19839860/}

const blogNewTag = document.querySelector(".blog-new-tag");

function updateNewTag() {
    if (!blogNewTag || !blogPosts.length) return;

    const value = blogPosts[0].date;
    const now = new Date();
    const age = now.getTime() - Date.parse(value);

    const isNew = /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? value === getChicagoDay(now)
        : age >= 0 && age < oneDay;

    blogNewTag.classList.toggle("show", isNew);
}

updateNewTag();

setInterval(updateNewTag, 60000);