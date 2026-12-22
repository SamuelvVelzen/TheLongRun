import type { BodyNote, BodyNotes } from '$lib/body-notes';
import { recordBodyNoteRevisions } from '$lib/body-notes-history';

function assert(cond: boolean, msg: string) {
	if (!cond) {
		console.error('FAIL:', msg);
		process.exit(1);
	}
}

function note(partial: Partial<BodyNote> & Pick<BodyNote, 'id' | 'area'>): BodyNote {
	return {
		status: 'monitoring',
		trigger: '',
		helps: '',
		updated: '2026-01-01',
		...partial
	};
}

const empty: BodyNotes = { notes: [] };

const a = note({ id: 'a1', area: 'shins', status: 'active', trigger: 'hard ground' });
const base: BodyNotes = { notes: [a] };

assert(recordBodyNoteRevisions(base, base, { source: 'manual', at: '2026-01-02' }).length === 0, 'no-op');

const added = recordBodyNoteRevisions(empty, { notes: [a] }, { source: 'ai', at: '2026-01-03' });
assert(added.length === 1 && added[0]!.kind === 'added' && added[0]!.source === 'ai', 'added');

const updated = recordBodyNoteRevisions(
	base,
	{ notes: [note({ ...a, status: 'monitoring' })] },
	{ source: 'manual', at: '2026-01-04' }
);
assert(
	updated.length === 1 &&
		updated[0]!.kind === 'updated' &&
		updated[0]!.prev_status === 'active' &&
		updated[0]!.status === 'monitoring',
	'status change'
);

const removed = recordBodyNoteRevisions(base, empty, { source: 'debrief', at: '2026-01-05' });
assert(removed.length === 1 && removed[0]!.kind === 'removed', 'removed');

console.log('body-notes-history.selftest: ok');