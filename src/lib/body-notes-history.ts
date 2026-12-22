import { capitalize, type BodyNote, type BodyNoteStatus, type BodyNotes } from '$lib/body-notes';

export type BodyNoteRevisionSource = 'manual' | 'ai' | 'debrief';
export type BodyNoteRevisionKind = 'added' | 'updated' | 'removed';

/** Row shape for D1 insert (no autoincrement id). */
export type BodyNoteRevisionInsert = {
	at: string;
	note_id: string;
	area: string;
	source: BodyNoteRevisionSource;
	kind: BodyNoteRevisionKind;
	status: string | null;
	prev_status: string | null;
	trigger: string | null;
	prev_trigger: string | null;
	helps: string | null;
	prev_helps: string | null;
	area_prev: string | null;
};

export type BodyNoteRevision = BodyNoteRevisionInsert & { id: number };

export const MAX_REVISIONS_PER_NOTE = 40;

function isoToday(): string {
	const d = new Date();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${d.getFullYear()}-${m}-${day}`;
}

function noteChanged(a: BodyNote, b: BodyNote): boolean {
	return (
		a.area !== b.area ||
		a.status !== b.status ||
		a.trigger !== b.trigger ||
		a.helps !== b.helps
	);
}

function updatedRow(
	prev: BodyNote,
	next: BodyNote,
	at: string,
	source: BodyNoteRevisionSource
): BodyNoteRevisionInsert {
	return {
		at,
		note_id: next.id,
		area: next.area,
		source,
		kind: 'updated',
		status: next.status,
		prev_status: prev.status !== next.status ? prev.status : null,
		trigger: next.trigger,
		prev_trigger: prev.trigger !== next.trigger ? prev.trigger : null,
		helps: next.helps,
		prev_helps: prev.helps !== next.helps ? prev.helps : null,
		area_prev: prev.area !== next.area ? prev.area : null
	};
}

/** Diff prev vs next body notes into revision rows (empty when nothing changed). */
export function recordBodyNoteRevisions(
	prev: BodyNotes,
	next: BodyNotes,
	opts: { at?: string; source: BodyNoteRevisionSource }
): BodyNoteRevisionInsert[] {
	const at = opts.at ?? isoToday();
	const before = new Map(prev.notes.map((n) => [n.id, n]));
	const after = new Map(next.notes.map((n) => [n.id, n]));
	const out: BodyNoteRevisionInsert[] = [];

	for (const n of next.notes) {
		const old = before.get(n.id);
		if (!old) {
			out.push({
				at,
				note_id: n.id,
				area: n.area,
				source: opts.source,
				kind: 'added',
				status: n.status,
				prev_status: null,
				trigger: n.trigger || null,
				prev_trigger: null,
				helps: n.helps || null,
				prev_helps: null,
				area_prev: null
			});
		} else if (noteChanged(old, n)) {
			out.push(updatedRow(old, n, at, opts.source));
		}
	}

	for (const n of prev.notes) {
		if (after.has(n.id)) continue;
		out.push({
			at,
			note_id: n.id,
			area: n.area,
			source: opts.source,
			kind: 'removed',
			status: n.status,
			prev_status: null,
			trigger: n.trigger || null,
			prev_trigger: null,
			helps: n.helps || null,
			prev_helps: null,
			area_prev: null
		});
	}

	return out;
}

export function groupRevisionsByNoteId(revisions: BodyNoteRevision[]): Map<string, BodyNoteRevision[]> {
	const map = new Map<string, BodyNoteRevision[]>();
	for (const r of revisions) {
		const list = map.get(r.note_id) ?? [];
		list.push(r);
		map.set(r.note_id, list);
	}
	for (const list of map.values()) {
		list.sort((a, b) => b.id - a.id);
	}
	return map;
}

const SOURCE_LABEL: Record<BodyNoteRevisionSource, string> = {
	manual: 'you',
	ai: 'AI import',
	debrief: 'debrief'
};

function statusLabel(s: string | null | undefined): string {
	if (!s) return '';
	const labels: Record<BodyNoteStatus, string> = {
		active: 'active',
		monitoring: 'monitoring',
		resolved: 'resolved'
	};
	return labels[s as BodyNoteStatus] ?? s;
}

function shortDate(iso: string): string {
	const d = new Date(`${iso}T12:00:00`);
	if (Number.isNaN(d.getTime())) return iso;
	return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** One human line for UI or prompts. */
export function formatRevisionLine(rev: BodyNoteRevisionInsert): string {
	const when = shortDate(rev.at);
	const via = SOURCE_LABEL[rev.source];
	if (rev.kind === 'added') {
		return `${when}: added (${statusLabel(rev.status)}) · ${via}`;
	}
	if (rev.kind === 'removed') {
		return `${when}: removed · ${via}`;
	}
	const bits: string[] = [];
	if (rev.area_prev && rev.area_prev !== rev.area) {
		bits.push(`area ${rev.area_prev} → ${rev.area}`);
	}
	if (rev.prev_status && rev.prev_status !== rev.status) {
		bits.push(`${statusLabel(rev.prev_status)} → ${statusLabel(rev.status)}`);
	}
	if (rev.prev_trigger != null && rev.prev_trigger !== (rev.trigger ?? '')) {
		bits.push('trigger updated');
	}
	if (rev.prev_helps != null && rev.prev_helps !== (rev.helps ?? '')) {
		bits.push('what helps updated');
	}
	const body = bits.length ? bits.join('; ') : 'details updated';
	return `${when}: ${body} · ${via}`;
}

/** Compact block for coach prompts — newest events, grouped briefly by area. */
export function formatBodyNoteHistorySection(
	revisions: BodyNoteRevision[],
	opts?: { maxAgeDays?: number; limit?: number }
): string {
	const limit = opts?.limit ?? 20;
	const maxAgeDays = opts?.maxAgeDays ?? 28;
	const cutoff = new Date();
	cutoff.setDate(cutoff.getDate() - maxAgeDays);
	const cutoffIso = cutoff.toISOString().slice(0, 10);

	const recent = [...revisions]
		.filter((r) => r.at >= cutoffIso)
		.sort((a, b) => b.id - a.id)
		.slice(0, limit);

	if (!recent.length) return '';

	const lines = recent.map((r) => `- ${capitalize(r.area)}: ${formatRevisionLine(r)}`);
	return `## Body note changes (recent)\n${lines.join('\n')}`;
}