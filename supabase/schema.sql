-- Run in the SQL Editor of a new Supabase project.
CREATE TABLE IF NOT EXISTS public.leaderboard (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    player_name text NOT NULL CHECK (char_length(btrim(player_name)) BETWEEN 1 AND 15),
    score integer NOT NULL CHECK (score BETWEEN 0 AND 1000000),
    game_mode integer NOT NULL CHECK (game_mode IN (30, 60)),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leaderboard_ranking
    ON public.leaderboard (game_mode, score DESC, created_at ASC, id ASC);

ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leaderboard FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.leaderboard TO anon, authenticated;
DROP POLICY IF EXISTS leaderboard_read ON public.leaderboard;
CREATE POLICY leaderboard_read ON public.leaderboard
    FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.submit_score(
    p_player_name text, p_score integer, p_game_mode integer
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF p_player_name IS NULL OR char_length(btrim(p_player_name)) NOT BETWEEN 1 AND 15
       OR p_player_name ~ '[[:cntrl:]]'
       OR p_score IS NULL OR p_score NOT BETWEEN 0 AND 1000000
       OR p_game_mode IS NULL OR p_game_mode NOT IN (30, 60) THEN
        RAISE EXCEPTION 'Invalid score submission' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.leaderboard (player_name, score, game_mode)
    VALUES (btrim(p_player_name), p_score, p_game_mode);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_score(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_score(text, integer, integer) TO anon, authenticated;
