CREATE TABLE IF NOT EXISTS leaderboard (
    id INTEGER PRIMARY KEY,
    player_name TEXT NOT NULL CHECK (length(trim(player_name)) BETWEEN 1 AND 15),
    score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 1000000),
    game_mode INTEGER NOT NULL CHECK (game_mode IN (30, 60)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX IF NOT EXISTS leaderboard_ranking
    ON leaderboard (game_mode, score DESC, created_at ASC, id ASC);
