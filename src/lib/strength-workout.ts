import { coerceActivityType } from '$lib/activity-registry';
import { clearActiveWorkout, readActiveWorkout } from '$lib/activity-workout-active';
import { beginTimedWorkout, clearWorkoutTimer } from '$lib/activity-workout-timer';
import { parseDurationSeconds } from '$lib/format';
import type { PlanStrengthExercise, RunRecord } from '$lib/types';
import {
	formatStrengthNotes,
	inferExerciseKind,
	parseStrengthNotes,
	strengthLogFromPlan,
	type StrengthExercise,
	type StrengthKind,
	type StrengthSet
} from '$lib/strength';

export {
	beginTimedWorkout,
	clearWorkoutTimer,
	ensureWorkoutTimerBaseline,
	markWorkoutStarted,
	markStrengthWorkoutStarted,
	readWorkoutStarted,
	readStrengthWorkoutStarted,
	readWorkoutTimerBaselineSec
} from '$lib/activity-workout-timer';

/** Prescription vs logged work for starting a gym session from the plan. */
export type StrengthWorkoutSeed = {
	time: string;
	targets: StrengthExercise[];
	/** Cues-only text for notes (RPE, rest) — never lift lines at start. */
	extra: string;
};

export function strengthWorkoutSeedFromPlan(
	detail: string,
	plannedExercises?: PlanStrengthExercise[] | null
): StrengthWorkoutSeed {
	const prescription = strengthLogFromPlan(detail, plannedExercises);
	const { exercises, extra } = parseStrengthNotes(prescription.notes);
	return {
		time: prescription.time,
		targets: exercises,
		extra
	};
}

export function strengthNotesAtWorkoutStart(extra: string): string {
	return formatStrengthNotes([], extra);
}

export function strengthTargetsStorageKey(runId: number): string {
	return `strength-targets:${runId}`;
}

const PENDING_PLAN_KEY = 'strength-workout-pending';

export type PendingPlanStrength = {
	detail: string;
	exercises?: PlanStrengthExercise[];
};

export function stashPendingPlanStrength(session: PendingPlanStrength): void {
	if (typeof sessionStorage === 'undefined') return;
	sessionStorage.setItem(PENDING_PLAN_KEY, JSON.stringify(session));
}

export function readPendingPlanStrength(): PendingPlanStrength | null {
	if (typeof sessionStorage === 'undefined') return null;
	const raw = sessionStorage.getItem(PENDING_PLAN_KEY);
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as PendingPlanStrength;
		if (!parsed || typeof parsed.detail !== 'string') return null;
		return parsed;
	} catch {
		return null;
	}
}

export function clearPendingPlanStrength(): void {
	if (typeof sessionStorage === 'undefined') return;
	sessionStorage.removeItem(PENDING_PLAN_KEY);
}

export function saveStrengthTargets(runId: number, targets: StrengthExercise[]): void {
	if (typeof sessionStorage === 'undefined') return;
	sessionStorage.setItem(strengthTargetsStorageKey(runId), JSON.stringify(targets));
}

export function loadStrengthTargets(runId: number): StrengthExercise[] | null {
	if (typeof sessionStorage === 'undefined') return null;
	const raw = sessionStorage.getItem(strengthTargetsStorageKey(runId));
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as StrengthExercise[];
		return Array.isArray(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

function strengthWorkoutSessionKey(runId: number): string {
	return `strength-workout-session:${runId}`;
}

function strengthWorkoutExtraTargetsKey(runId: number): string {
	return `strength-workout-extra-targets:${runId}`;
}

export function readWorkoutSessionLog(runId: number): StrengthExercise[] {
	if (typeof sessionStorage === 'undefined') return [];
	const raw = sessionStorage.getItem(strengthWorkoutSessionKey(runId));
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw) as StrengthExercise[];
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function saveWorkoutSessionLog(runId: number, exercises: StrengthExercise[]): void {
	if (typeof sessionStorage === 'undefined') return;
	sessionStorage.setItem(strengthWorkoutSessionKey(runId), JSON.stringify(exercises));
}

export function readWorkoutExtraTargets(runId: number): StrengthExercise[] {
	if (typeof sessionStorage === 'undefined') return [];
	const raw = sessionStorage.getItem(strengthWorkoutExtraTargetsKey(runId));
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw) as StrengthExercise[];
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function saveWorkoutExtraTargets(runId: number, exercises: StrengthExercise[]): void {
	if (typeof sessionStorage === 'undefined') return;
	sessionStorage.setItem(strengthWorkoutExtraTargetsKey(runId), JSON.stringify(exercises));
}

export function cloneStrengthExercises(exercises: StrengthExercise[]): StrengthExercise[] {
	return exercises.map((e) => ({
		...e,
		kind: e.kind ?? inferExerciseKind(e),
		sets: e.sets.map((s) => ({ ...s }))
	}));
}

/**
 * Start or resume workout tracking.
 * - `fresh`: empty log (plan-based new session).
 * - otherwise: keep in-progress storage, or seed from notes so existing sets stay editable.
 */
export function beginWorkoutSession(
	runId: number,
	seedFromNotes: StrengthExercise[],
	fresh: boolean,
	existingDurationSec = 0
): void {
	if (fresh) {
		saveWorkoutSessionLog(runId, []);
		saveWorkoutExtraTargets(runId, []);
	}
	if (!fresh) {
		const stored = readWorkoutSessionLog(runId);
		if (!stored.length && seedFromNotes.length) {
			saveWorkoutSessionLog(runId, cloneStrengthExercises(seedFromNotes));
		}
	}
	beginTimedWorkout(runId, existingDurationSec);
}

/** @deprecated use beginWorkoutSession */
export function resetWorkoutSession(runId: number): void {
	beginWorkoutSession(runId, [], true);
}

/** Clears strength in-progress log and timer. */
export function clearStrengthWorkoutData(runId: number): void {
	if (typeof sessionStorage === 'undefined') return;
	sessionStorage.removeItem(strengthWorkoutSessionKey(runId));
	sessionStorage.removeItem(strengthWorkoutExtraTargetsKey(runId));
	sessionStorage.removeItem(strengthTargetsStorageKey(runId));
	clearWorkoutTimer(runId);
}

/** Live workout shell with nothing worth keeping in the log. */
export function isEphemeralLiveWorkout(run: RunRecord): boolean {
	const durationSec = parseDurationSeconds(run.time);
	if (durationSec != null && durationSec > 0) return false;
	if (run.distance_km != null && run.distance_km > 0) return false;
	if (run.route?.trim()) return false;
	if (run.effort != null || run.legs != null || run.energy != null) return false;
	if (coerceActivityType(run.activity_type) === 'strength') {
		const strength = parseStrengthNotes(run.notes);
		if (strength.exercises.some((e) => e.sets.length > 0)) return false;
	}
	return true;
}

/** Stop a live workout: timer, drafts, and banner state. */
export function abandonWorkoutSession(runId: number): void {
	clearStrengthWorkoutData(runId);
	const active = readActiveWorkout();
	if (active?.runId === runId) clearActiveWorkout();
}

/** Exit workout UI — timer only; strength set log is kept for resume. */
export function clearWorkoutSessionKeys(runId: number): void {
	clearWorkoutTimer(runId);
	const active = readActiveWorkout();
	if (active?.runId === runId) clearActiveWorkout();
}

export function workoutTargetList(
	planTargets: StrengthExercise[],
	runId: number
): StrengthExercise[] {
	return [...planTargets, ...readWorkoutExtraTargets(runId)];
}

/** Last logged weight for this exercise (session or notes), for prefilling the next set. */
export function lastLoggedKgForExercise(logged: StrengthExercise): number {
	for (let i = logged.sets.length - 1; i >= 0; i--) {
		const kg = logged.sets[i]?.kg;
		if (kg != null && kg > 0) return kg;
	}
	return 0;
}

export function clearDraftWeight(draft: StrengthSet | null): StrengthSet {
	const reps = draft?.reps ?? 0;
	return { reps, kg: 0, sec: null };
}

export function templateSetForIndex(target: StrengthExercise, setIndex: number): StrengthSet {
	return (
		target.sets[setIndex] ??
		target.sets[target.sets.length - 1] ?? {
			reps: 0,
			kg: null,
			sec: null
		}
	);
}

/** True when the in-progress draft has values worth logging as a completed set. */
export function isDraftSetCompletable(draft: StrengthSet | null, kind: StrengthKind): boolean {
	if (!draft) return false;
	if (kind === 'time') return (draft.sec ?? 0) > 0;
	if (kind === 'weighted') return (draft.reps ?? 0) > 0 && (draft.kg ?? 0) > 0;
	return (draft.reps ?? 0) > 0;
}

/** +1 rep builds the in-progress set (starts at 0), not the last completed set. */
export function bumpDraftSet(
	draft: StrengthSet | null,
	_logged: StrengthExercise,
	kind: StrengthKind
): StrengthSet {
	if (kind === 'time') {
		return {
			reps: 0,
			kg: null,
			sec: (draft?.sec ?? 0) + 5
		};
	}
	if (kind === 'reps') {
		return {
			reps: (draft?.reps ?? 0) + 1,
			kg: null,
			sec: null
		};
	}
	return {
		reps: (draft?.reps ?? 0) + 1,
		kg: preserveDraftKg(draft),
		sec: null
	};
}

/** `null` = no weight on draft yet; `0` = cleared explicitly (do not prefill from last set). */
function preserveDraftKg(draft: StrengthSet | null): number | null {
	if (!draft) return null;
	if (draft.kg === 0) return 0;
	if (draft.kg != null && draft.kg > 0) return draft.kg;
	return null;
}

export function bumpDraftKg(
	draft: StrengthSet | null,
	logged: StrengthExercise,
	deltaKg = 2.5
): StrengthSet {
	const reps = draft?.reps ?? 0;
	const onDraft = draft?.kg;
	const last = lastLoggedKgForExercise(logged);

	if (deltaKg > 0 && onDraft == null && last > 0) {
		return { reps, kg: last, sec: null };
	}

	const base = onDraft ?? 0;
	return {
		reps,
		kg: Math.max(0, base + deltaKg),
		sec: null
	};
}

export function draftKgAmount(draft: StrengthSet | null): number {
	return draft?.kg ?? 0;
}

export function bumpDraftSeconds(
	draft: StrengthSet | null,
	target: StrengthExercise,
	deltaSec = 5
): StrengthSet {
	return {
		reps: 0,
		kg: null,
		sec: (draft?.sec ?? 0) + deltaSec
	};
}

export function completeDraftSet(
	sessionLog: StrengthExercise[],
	target: StrengthExercise,
	exerciseIndex: number,
	draft: StrengthSet | null
): StrengthExercise[] {
	const kind = target.kind ?? inferExerciseKind(target);
	if (!isDraftSetCompletable(draft, kind)) {
		return sessionLog;
	}
	const next = sessionLog.map((e) => ({ ...e, sets: [...e.sets] }));
	while (next.length <= exerciseIndex) {
		next.push({
			name: target.name,
			kind: target.kind ?? inferExerciseKind(target),
			sets: []
		});
	}
	const row = next[exerciseIndex]!;
	if (!row.name.trim()) row.name = target.name;
	row.sets.push({ ...draft! });
	return next;
}

export function newAdHocTarget(name: string, kind: StrengthKind = 'weighted'): StrengthExercise {
	const trimmed = name.trim();
	if (kind === 'time') {
		return { name: trimmed, kind: 'time', sets: [{ reps: 0, kg: null, sec: 30 }] };
	}
	if (kind === 'reps') {
		return { name: trimmed, kind: 'reps', sets: [{ reps: 8, kg: null, sec: null }] };
	}
	return { name: trimmed, kind: 'weighted', sets: [{ reps: 8, kg: null, sec: null }] };
}

/** Row list when there is no plan prescription — keep one row per logged exercise. */
export function workoutRowsWithoutPlan(
	seedFromNotes: StrengthExercise[],
	sessionLog: StrengthExercise[],
	extraTargets: StrengthExercise[]
): StrengthExercise[] {
	const names = new Set<string>();
	const rows: StrengthExercise[] = [];
	const add = (ex: StrengthExercise) => {
		const key = ex.name.trim().toLowerCase();
		if (!key || names.has(key)) return;
		names.add(key);
		rows.push(ex);
	};
	for (const ex of seedFromNotes) add(ex);
	for (const ex of sessionLog) add(ex);
	for (const ex of extraTargets) add(ex);
	return rows;
}

/** Merge logged exercises with targets by index (same order as plan). */
export function mergeStrengthWorkoutRows(
	targets: StrengthExercise[],
	logged: StrengthExercise[]
): { target: StrengthExercise; logged: StrengthExercise | null }[] {
	if (!targets.length) {
		return logged.map((ex) => ({ target: ex, logged: ex }));
	}
	const max = Math.max(targets.length, logged.length);
	const rows: { target: StrengthExercise; logged: StrengthExercise | null }[] = [];
	for (let i = 0; i < max; i++) {
		rows.push({
			target: targets[i] ?? logged[i]!,
			logged: logged[i] ?? null
		});
	}
	return rows;
}

export function appendCompletedSet(
	logged: StrengthExercise[],
	target: StrengthExercise,
	exerciseIndex: number
): StrengthExercise[] {
	const next = logged.map((e) => ({ ...e, sets: [...e.sets] }));
	while (next.length <= exerciseIndex) {
		const t = target;
		next.push({ name: t.name, kind: t.kind, sets: [] });
	}
	const row = next[exerciseIndex]!;
	if (!row.name.trim()) row.name = target.name;
	const setIdx = row.sets.length;
	const template =
		target.sets[setIdx] ?? target.sets[target.sets.length - 1] ?? {
			reps: 0,
			kg: null,
			sec: null
		};
	row.sets.push({ ...template });
	return next;
}

export function incrementLastSetReps(
	logged: StrengthExercise[],
	target: StrengthExercise,
	exerciseIndex: number
): StrengthExercise[] {
	const next = logged.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s })) }));
	while (next.length <= exerciseIndex) {
		next.push({ name: target.name, kind: target.kind, sets: [] });
	}
	const row = next[exerciseIndex]!;
	if (!row.name.trim()) row.name = target.name;
	if (!row.sets.length) {
		const template = target.sets[0] ?? { reps: 0, kg: null, sec: null };
		row.sets.push({ ...template, reps: 1 });
		return next;
	}
	const last = row.sets[row.sets.length - 1]!;
	last.reps = (last.reps ?? 0) + 1;
	return next;
}

export function incrementLastSetSeconds(
	logged: StrengthExercise[],
	target: StrengthExercise,
	exerciseIndex: number,
	deltaSec = 5
): StrengthExercise[] {
	const next = logged.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s })) }));
	while (next.length <= exerciseIndex) {
		next.push({ name: target.name, kind: target.kind, sets: [] });
	}
	const row = next[exerciseIndex]!;
	if (!row.name.trim()) row.name = target.name;
	if (!row.sets.length) {
		const template = target.sets[0] ?? { reps: 0, kg: null, sec: deltaSec };
		row.sets.push({ ...template, sec: deltaSec });
		return next;
	}
	const last = row.sets[row.sets.length - 1]!;
	last.sec = (last.sec ?? 0) + deltaSec;
	return next;
}