// load website features independently

const modules = [
    "./site.js",
    "./journal.js",
    "./phone.js"
];

for (const path of modules) {
    import(path).catch(error => console.error(`couldn't load ${path}:`, error));
}
