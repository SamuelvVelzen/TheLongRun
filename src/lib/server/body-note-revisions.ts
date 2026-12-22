import {
	MAX_REVISIONS_PER_NOTE,
	type BodyNoteRevision,
	type BodyNoteRevisionInsert
} from '$lib/body-notes-history';
import { getSql } from './db.server';

function toStr(v: unknown): string {
	return v === null || v === undefined ? '' : String(v);
}

function toNum(v: unknown): number {
	const n = Number(v);
	return Number.isFinite(n) ? n : 0;
}

function rowToRevision(row: Record<string, unknown>): BodyNoteRevision {
	return {
		id: toNum(row.id),
		at: toStr(row.at),
		note_id: toStr(row.note_id),
		area: toStr(row.area),
		source: toStr(row.source) as BodyNoteRevision['source'],
		kind: toStr(row.kind) as BodyNoteRevision['kind'],
		status: row.status != null ? toStr(row.status) : null,
		prev_status: row.prev_status != null ? toStr(row.prev_status) : null,
		trigger: row.trigger != null ? toStr(row.trigger) : null,
		prev_trigger: row.prev_trigger != null ? toStr(row.prev_trigger) : null,
		helps: row.helps != null ? toStr(row.helps) : null,
		prev_helps: row.prev_helps != null ? toStr(row.prev_helps) : null,
		area_prev: row.area_prev != null ? toStr(row.area_prev) : null
	};
}

async function prunePerNote(noteIds: string[]): Promise<void> {
	if (!noteIds.length) return;
	const sql = getSql();
	const unique = [...new Set(noteIds)];
	for (const noteId of unique) {
		await sql`
			DELETE FROM body_note_revisions
			WHERE note_id = ${noteId}
			AND id NOT IN (
				SELECT id FROM body_note_revisions
				WHERE note_id = ${noteId}
				ORDER BY id DESC
				LIMIT ${MAX_REVISIONS_PER_NOTE}
			)
		`;
	}
}

export async function insertBodyNoteRevisions(rows: BodyNoteRevisionInsert[]): Promise<void> {
	if (!rows.length) return;
	const sql = getSql();
	for (const r of rows) {
		await sql`
			INSERT INTO body_note_revisions (
				at, note_id, area, source, kind,
				status, prev_status, trigger, prev_trigger, helps, prev_helps, area_prev
			) VALUES (
				${r.at}, ${r.note_id}, ${r.area}, ${r.source}, ${r.kind},
				${r.status}, ${r.prev_status}, ${r.trigger}, ${r.prev_trigger},
				${r.helps}, ${r.prev_helps}, ${r.area_prev}
			)
		`;
	}
	await prunePerNote(rows.map((r) => r.note_id));
}

export async function listBodyNoteRevisions(opts?: {
	noteId?: string;
	since?: string;
	limit?: number;
}): Promise<BodyNoteRevision[]> {
	const sql = getSql();
	const limit = opts?.limit ?? 200;
	const noteId = opts?.noteId?.trim() ?? '';
	const since = opts?.since?.trim() ?? '';

	let rows: Record<string, unknown>[];
	if (noteId && since) {
		rows = (await sql`
			SELECT * FROM body_note_revisions
			WHERE note_id = ${noteId} AND at >= ${since}
			ORDER BY id DESC
			LIMIT ${limit}
		`) as Record<string, unknown>[];
	} else if (noteId) {
		rows = (await sql`
			SELECT * FROM body_note_revisions
			WHERE note_id = ${noteId}
			ORDER BY id DESC
			LIMIT ${limit}
		`) as Record<string, unknown>[];
	} else if (since) {
		rows = (await sql`
			SELECT * FROM body_note_revisions
			WHERE at >= ${since}
			ORDER BY id DESC
			LIMIT ${limit}
		`) as Record<string, unknown>[];
	} else {
		rows = (await sql`
			SELECT * FROM body_note_revisions
			ORDER BY id DESC
			LIMIT ${limit}
		`) as Record<string, unknown>[];
	}

	return rows.map(rowToRevision);
}

export function promptRevisionSince(): string {
	const d = new Date();
	d.setDate(d.getDate() - 28);
	return d.toISOString().slice(0, 10);
}

export async function loadBodyNoteRevisionsForPrompt(): Promise<BodyNoteRevision[]> {
	return listBodyNoteRevisions({ since: promptRevisionSince(), limit: 20 });
}