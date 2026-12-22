CREATE TABLE IF NOT EXISTS body_note_revisions (
	id           INTEGER PRIMARY KEY AUTOINCREMENT,
	at           TEXT NOT NULL,
	note_id      TEXT NOT NULL,
	area         TEXT NOT NULL,
	source       TEXT NOT NULL,
	kind         TEXT NOT NULL,
	status       TEXT,
	prev_status  TEXT,
	trigger      TEXT,
	prev_trigger TEXT,
	helps        TEXT,
	prev_helps   TEXT,
	area_prev    TEXT
);

CREATE INDEX IF NOT EXISTS body_note_revisions_note_id ON body_note_revisions (note_id, id DESC);