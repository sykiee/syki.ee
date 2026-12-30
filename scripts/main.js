const scripts = [
    "./site.js",
    "./journal.js",
    "./phone.js"
];

for (const path of scripts) {
    import(path).catch(error => console.error(`couldn't load ${path}:`, error));
}
