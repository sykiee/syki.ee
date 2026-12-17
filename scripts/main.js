// load tooltips if jquery is available

if (typeof window.jQuery !== "undefined") {
    try {
        await import("./s-m-t.js");
    } catch (error) {
        console.error("tooltips error:", error);
    }
}


// load website features independently

await Promise.all([
    import("./site.js"),
    import("./scrapbook.js")
]);