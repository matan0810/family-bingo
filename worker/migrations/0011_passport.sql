-- The look of a person's passport and of a game's stamp, as words of closed lists
-- (shared/passport.ts, shared/game/stamps.ts). Empty: nobody chose, and it goes by the row's id.
ALTER TABLE users ADD COLUMN passport TEXT NOT NULL DEFAULT '';
ALTER TABLE groups ADD COLUMN stamp TEXT NOT NULL DEFAULT '';
ALTER TABLE past_games ADD COLUMN stamp TEXT NOT NULL DEFAULT '';

-- A group whose game has ended and that game's own row show one stamp, so the two get the same.
UPDATE groups SET stamp =
    json_extract('["circle","seal","oval","octagon","hexagon","wide","rect","ticket","post","shield","arch","triangle"]',
      '$[' || (ABS(RANDOM()) % 12) || ']') || ' ' ||
    json_extract('["blue","red","green","purple","orange","teal","black","pink"]',
      '$[' || (ABS(RANDOM()) % 8) || ']') || ' ' ||
    json_extract('["secular","suez","karantina","amatic","frank","fredoka"]',
      '$[' || (ABS(RANDOM()) % 6) || ']') || ' ' ||
    json_extract('["solid","double","dots","dash","thick"]', '$[' || (ABS(RANDOM()) % 5) || ']')
  WHERE status = 'ended';
UPDATE past_games SET stamp = (SELECT stamp FROM groups WHERE id = past_games.group_id)
  WHERE id IN (
    SELECT (SELECT p.id FROM past_games p WHERE p.group_id = g.id ORDER BY p.ended_at DESC, p.id LIMIT 1)
      FROM groups g WHERE g.status = 'ended');
