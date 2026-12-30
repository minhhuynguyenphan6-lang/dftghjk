CREATE TABLE IF NOT EXISTS players (
 uid TEXT PRIMARY KEY, name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES players(uid), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS matches (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES players(uid), started INTEGER NOT NULL,
 finished INTEGER, tips INTEGER, balls INTEGER, park INTEGER,
 points INTEGER GENERATED ALWAYS AS (20*tips+2*balls+5*park) STORED
);
CREATE INDEX IF NOT EXISTS by_user ON matches(uid,started);
CREATE UNIQUE INDEX IF NOT EXISTS active ON matches(uid) WHERE finished IS NULL;
CREATE VIEW IF NOT EXISTS standings AS
WITH scores AS (
 SELECT uid,MAX(points) AS best,COUNT(*) AS games FROM matches WHERE finished IS NOT NULL GROUP BY uid
)
SELECT uid,name,best,games,RANK() OVER(ORDER BY best DESC) AS place
FROM scores JOIN players USING(uid);
CREATE TABLE IF NOT EXISTS ratings(
 uid TEXT PRIMARY KEY REFERENCES players(uid), elo INTEGER NOT NULL DEFAULT 1000,
 games INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, draws INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS duels(
 id TEXT PRIMARY KEY, red TEXT NOT NULL, blue TEXT NOT NULL, kind TEXT NOT NULL,
 redScore INTEGER, blueScore INTEGER, delta INTEGER, ended INTEGER, reason TEXT
);
CREATE VIEW IF NOT EXISTS elo_board AS
 SELECT uid,name,elo,games,wins,draws,RANK() OVER(ORDER BY elo DESC) AS place
 FROM ratings JOIN players USING(uid) WHERE games>0;
CREATE TABLE IF NOT EXISTS field_scores(
 id TEXT PRIMARY KEY REFERENCES matches(id), garden INTEGER NOT NULL, flower INTEGER NOT NULL, bottom INTEGER NOT NULL
);
CREATE VIEW IF NOT EXISTS standings_v2 AS
WITH scores AS (
 SELECT uid, MAX(points+COALESCE(garden+flower+bottom,0)) AS best,COUNT(*) AS games
 FROM matches LEFT JOIN field_scores USING(id) WHERE finished IS NOT NULL GROUP BY uid
)
SELECT uid,name,best,games,RANK() OVER(ORDER BY best DESC) AS place FROM scores JOIN players USING(uid);
CREATE TABLE IF NOT EXISTS duel_rules(
 id TEXT PRIMARY KEY REFERENCES duels(id), redFoulPoints INTEGER, blueFoulPoints INTEGER,
 baseDelta INTEGER, marginDelta INTEGER, foulDelta INTEGER
);
CREATE TABLE IF NOT EXISTS remembered(
 cookie TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES players(uid),
 access TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL, origin TEXT NOT NULL
);
