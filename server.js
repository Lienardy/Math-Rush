const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

function createApp({ dbPath = path.join(__dirname, "data", "math-rush.sqlite") } = {}) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
    const list = db.prepare(`
        SELECT player_name, score, game_mode, created_at FROM leaderboard
        WHERE game_mode = ? ORDER BY score DESC, created_at ASC, id ASC LIMIT 10
    `);
    const insert = db.prepare(`
        INSERT INTO leaderboard (player_name, score, game_mode) VALUES (?, ?, ?)
    `);
    const attempts = new Map();
    const files = new Map([
        ["/", ["index.html", "text/html; charset=utf-8"]],
        ["/index.html", ["index.html", "text/html; charset=utf-8"]],
        ["/Style.css", ["Style.css", "text/css; charset=utf-8"]],
        ["/Script.js", ["Script.js", "text/javascript; charset=utf-8"]],
        ["/leaderboard-api.js", ["leaderboard-api.js", "text/javascript; charset=utf-8"]],
        ["/supabase-config.js", ["supabase-config.js", "text/javascript; charset=utf-8"]],
        ["/Music/bg-music.mp3", ["Music/bg-music.mp3", "audio/mpeg"]]
    ]);
    function json(res, status, data) {
        res.writeHead(status, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        });
        res.end(JSON.stringify(data));
    }
    function readBody(req) {
        return new Promise((resolve, reject) => {
            let body = "";
            let size = 0;
            req.setEncoding("utf8");
            req.on("data", chunk => {
                size += Buffer.byteLength(chunk);
                if (size > 4096) {
                    reject(Object.assign(new Error("Request too large"), { status: 413 }));
                } else {
                    body += chunk;
                }
            });
            req.on("end", () => {
                try { resolve(JSON.parse(body)); }
                catch { reject(Object.assign(new Error("Invalid JSON"), { status: 400 })); }
            });
            req.on("error", reject);
        });
    }
    const server = http.createServer(async (req, res) => {
        try {
            const url = new URL(req.url, "http://localhost");
            if (url.pathname === "/api/leaderboard" && req.method === "GET") {
                const mode = Number(url.searchParams.get("mode"));
                if (![30, 60].includes(mode)) return json(res, 400, { error: "Invalid mode" });
                return json(res, 200, list.all(mode));
            }
            if (url.pathname === "/api/leaderboard" && req.method === "POST") {
                if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) {
                    return json(res, 415, { error: "JSON required" });
                }
                const ip = req.socket.remoteAddress || "unknown";
                const now = Date.now();
                const entry = attempts.get(ip);
                if (entry && now - entry.since < 60000 && entry.count >= 30) {
                    return json(res, 429, { error: "Too many submissions" });
                }
                const body = await readBody(req);
                const name = typeof body?.player_name === "string" ? body.player_name.trim() : "";
                if (!name || Array.from(name).length > 15 || /[\u0000-\u001f\u007f]/.test(name) ||
                    !Number.isSafeInteger(body?.score) || body.score < 0 || body.score > 1000000 ||
                    ![30, 60].includes(body?.game_mode)) {
                    return json(res, 400, { error: "Invalid score" });
                }
                attempts.set(ip, entry && now - entry.since < 60000
                    ? { since: entry.since, count: entry.count + 1 } : { since: now, count: 1 });
                insert.run(name, body.score, body.game_mode);
                return json(res, 201, { saved: true });
            }
            const file = files.get(url.pathname);
            if (!file || !["GET", "HEAD"].includes(req.method)) {
                return json(res, 404, { error: "Not found" });
            }
            const filename = path.join(__dirname, file[0]);
            if (!fs.existsSync(filename)) return json(res, 404, { error: "Not found" });
            res.writeHead(200, { "Content-Type": file[1], "X-Content-Type-Options": "nosniff" });
            if (req.method === "HEAD") return res.end();
            fs.createReadStream(filename).on("error", () => res.destroy()).pipe(res);
        } catch (error) {
            if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : "Server error" });
            else res.destroy();
        }
    });
    server.on("close", () => db.close());
    return server;
}

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    const server = createApp();
    server.listen(port, "127.0.0.1", () => {
        console.log(`Math Rush is running at http://127.0.0.1:${port}`);
    });
}

module.exports = { createApp };
