const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("home is visible before JavaScript and assets use a new cache version", () => {
    const html = read("index.html");
    const css = read("Style.css");
    assert.match(css, /#homeScreen\s*\{\s*display:\s*flex\s*;/);
    assert.match(html, /id="startupNotice"/);
    for (const file of ["Style.css", "supabase-config.js", "leaderboard-api.js", "Script.js"]) {
        assert.ok(html.includes(file + "?v=2"), file + " must have a cache version");
    }
});

test("game starts and remains playable when the leaderboard is unavailable", async () => {
    const html = read("index.html");
    const elements = new Map();
    function element() {
        return {
            style: {}, listeners: {}, children: [], classList: { add() {}, remove() {} },
            addEventListener(name, fn) { this.listeners[name] = fn; },
            replaceChildren() { this.children = []; },
            appendChild(child) { this.children.push(child); },
            pause() {}, play() { return Promise.resolve(); }
        };
    }
    for (const match of html.matchAll(/\bid="([^"]+)"/g)) elements.set(match[1], element());
    const document = {
        getElementById(id) {
            assert.ok(elements.has(id), "Missing HTML element: " + id);
            return elements.get(id);
        },
        createElement: element, addEventListener() {}, visibilityState: "visible"
    };
    const context = {
        document, window: { MathRushLeaderboard: { list: async () => { throw Error("offline"); } } },
        console: { error() {} }, setInterval() {}, clearInterval() {}, setTimeout() {}, navigator: {}
    };
    vm.runInNewContext(read("Script.js"), context);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(elements.get("homeScreen").style.display, "flex");
    assert.equal(elements.get("startupNotice").hidden, true);
    assert.equal(elements.get("btnSolo").disabled, false);
    assert.equal(elements.get("homeLeaderboard30").children[0].textContent, "Leaderboard unavailable. Retrying shortly.");
    elements.get("btnSolo").listeners.click();
    assert.equal(elements.get("soloMenu").style.display, "flex");
});
