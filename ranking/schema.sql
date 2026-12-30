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
