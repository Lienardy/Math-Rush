const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { createApp } = require("../server");

async function start(dbPath) {
    const server = createApp({ dbPath });
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    return {
        base: "http://127.0.0.1:" + server.address().port,
        close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    };
}

test("scores are validated, ranked by duration, and persisted", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "math-rush-test-"));
    const dbPath = path.join(dir, "scores.sqlite");
    let app;
    try {
        app = await start(dbPath);
        const submit = body => fetch(app.base + "/api/leaderboard", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        assert.deepEqual(await (await fetch(app.base + "/api/leaderboard?mode=30")).json(), []);
        assert.equal((await submit({ player_name: "Ayu", score: 12, game_mode: 30 })).status, 201);
        assert.equal((await submit({ player_name: "Bima", score: 25, game_mode: 30 })).status, 201);
        assert.equal((await submit({ player_name: "Citra", score: 90, game_mode: 60 })).status, 201);
        assert.equal((await submit({ player_name: "Bad", score: -1, game_mode: 30 })).status, 400);
        assert.equal((await submit({ player_name: "", score: 1, game_mode: 30 })).status, 400);
        assert.equal((await submit({ player_name: "Bad", score: 1, game_mode: 12 })).status, 400);
        assert.equal((await fetch(app.base + "/api/leaderboard?mode=12")).status, 400);
        const rows = await (await fetch(app.base + "/api/leaderboard?mode=30")).json();
        assert.deepEqual(rows.map(row => row.player_name), ["Bima", "Ayu"]);
        assert.equal((await fetch(app.base + "/data/math-rush.sqlite")).status, 404);
        await app.close();
        app = await start(dbPath);
        const persisted = await (await fetch(app.base + "/api/leaderboard?mode=60")).json();
        assert.equal(persisted[0].player_name, "Citra");
        assert.equal((await fetch(app.base + "/")).status, 200);
    } finally {
        if (app) await app.close();
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("question generator produces distinct nonnegative answers", () => {
    const source = fs.readFileSync(path.join(__dirname, "../Script.js"), "utf8");
    const startIndex = source.indexOf("function generateQuestion()");
    const endIndex = source.indexOf("function showQuestion(question)", startIndex);
    const context = {};
    vm.runInNewContext(source.slice(startIndex, endIndex) + "\nthis.generate = generateQuestion;", context);
    for (let i = 0; i < 10000; i++) {
        const question = context.generate();
        assert.equal(new Set(question.choices).size, 3);
        assert.ok(question.choices.includes(question.answer));
        assert.ok(question.choices.every(n => Number.isInteger(n) && n >= 0));
    }
});

test("cloud client builds Supabase REST and RPC URLs without duplicate paths", async () => {
    const calls = [];
    const context = {
        window: { MATH_RUSH_SUPABASE: {
            url: "https://example.supabase.co/rest/v1/", publishableKey: "sb_publishable_test"
        } },
        location: { protocol: "https:", hostname: "example.github.io" },
        URLSearchParams, AbortSignal,
        fetch: async (url, options) => {
            calls.push({ url, options });
            return { ok: true, text: async () => "[]" };
        }
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../leaderboard-api.js"), "utf8"), context);
    await context.window.MathRushLeaderboard.list(30);
    await context.window.MathRushLeaderboard.submit("Ayu", 10, 30);
    assert.match(calls[0].url, /^https:\/\/example\.supabase\.co\/rest\/v1\/leaderboard\?/);
    assert.equal(calls[1].url, "https://example.supabase.co/rest/v1/rpc/submit_score");
    assert.equal(JSON.parse(calls[1].options.body).p_game_mode, 30);
});

test("configured localhost uses Supabase, unconfigured localhost uses SQLite", async () => {
    const source = fs.readFileSync(path.join(__dirname, "../leaderboard-api.js"), "utf8");
    const calls = [];
    const makeClient = config => {
        const context = {
            window: { MATH_RUSH_SUPABASE: config },
            location: { protocol: "http:", hostname: "127.0.0.1" },
            URLSearchParams, AbortSignal,
            fetch: async url => {
                calls.push(url);
                return { ok: true, text: async () => "[]" };
            }
        };
        vm.runInNewContext(source, context);
        return context.window.MathRushLeaderboard;
    };
    await makeClient({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" }).list(60);
    await makeClient({}).list(30);
    assert.match(calls[0], /^https:\/\/example\.supabase\.co\/rest\/v1\/leaderboard\?/);
    assert.equal(calls[1], "/api/leaderboard?mode=30");
});
