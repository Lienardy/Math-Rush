// Local SQLite API on localhost, or Supabase for a static deployment.
(() => {
    const config = window.MATH_RUSH_SUPABASE || {};
    const base = String(config.url || "").trim()
        .replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
    const key = String(config.publishableKey || "").trim();
    const local = !base && !key && location.protocol.startsWith("http") &&
        ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) throw new Error(`Leaderboard request failed (${response.status})`);
        const body = await response.text();
        return body ? JSON.parse(body) : null;
    }

    function cloudHeaders() {
        if (!base || !key || !base.startsWith("https://")) {
            throw new Error("Configure a Supabase project or start the local server.");
        }
        const headers = { apikey: key, "Content-Type": "application/json" };
        if (key.split(".").length === 3) headers.Authorization = "Bearer " + key;
        return headers;
    }

    window.MathRushLeaderboard = {
        async list(mode) {
            if (![30, 60].includes(mode)) throw new Error("Invalid game mode");
            if (local) return request(`/api/leaderboard?mode=${mode}`);
            const headers = cloudHeaders();
            const query = new URLSearchParams({
                select: "player_name,score,game_mode,created_at",
                game_mode: `eq.${mode}`,
                order: "score.desc,created_at.asc,id.asc",
                limit: "10"
            });
            return request(`${base}/rest/v1/leaderboard?${query}`, { headers });
        },
        async submit(name, score, mode) {
            const body = JSON.stringify({
                player_name: name, score, game_mode: mode
            });
            if (local) {
                return request("/api/leaderboard", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body
                });
            }
            const headers = cloudHeaders();
            return request(`${base}/rest/v1/rpc/submit_score`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                    p_player_name: name, p_score: score, p_game_mode: mode
                })
            });
        }
    };
})();
