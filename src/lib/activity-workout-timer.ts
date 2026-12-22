const TIMER_BASELINE_KEY = (runId: number) => `activity-workout-timer-baseline:${runId}`;
const STARTED_AT_KEY = (runId: number) => `activity-workout-started:${runId}`;

/** Legacy keys from strength-only timer (read fallback). */
const LEGACY_TIMER_BASELINE_KEY = (runId: number) => `strength-workout-timer-baseline:${runId}`;
const LEGACY_STARTED_AT_KEY = (runId: number) => `strength-workout-started:${runId}`;

function storage(): Storage | null {
	return typeof sessionStorage === 'undefined' ? null : sessionStorage;
}

export function readWorkoutTimerBaselineSec(runId: number): number {
	const ss = storage();
	if (!ss) return 0;
	let raw = ss.getItem(TIMER_BASELINE_KEY(runId));
	if (raw == null) raw = ss.getItem(LEGACY_TIMER_BASELINE_KEY(runId));
	if (raw == null) return 0;
	const n = Number(raw);
	return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Duration already on the activity when the workout timer starts (seconds). */
export function ensureWorkoutTimerBaseline(runId: number, existingDurationSec: number): void {
	const ss = storage();
	if (!ss) return;
	if (
		ss.getItem(TIMER_BASELINE_KEY(runId)) != null ||
		ss.getItem(LEGACY_TIMER_BASELINE_KEY(runId)) != null
	) {
		return;
	}
	const sec = Number.isFinite(existingDurationSec) && existingDurationSec >= 0 ? existingDurationSec : 0;
	ss.setItem(TIMER_BASELINE_KEY(runId), String(sec));
}

export function markWorkoutStarted(runId: number, startedAtMs = Date.now()): void {
	const ss = storage();
	if (!ss) return;
	if (
		ss.getItem(STARTED_AT_KEY(runId)) != null ||
		ss.getItem(LEGACY_STARTED_AT_KEY(runId)) != null
	) {
		return;
	}
	ss.setItem(STARTED_AT_KEY(runId), String(startedAtMs));
}

/** @deprecated use markWorkoutStarted */
export const markStrengthWorkoutStarted = markWorkoutStarted;

export function readWorkoutStarted(runId: number): number | null {
	const ss = storage();
	if (!ss) return null;
	let raw = ss.getItem(STARTED_AT_KEY(runId));
	if (raw == null) raw = ss.getItem(LEGACY_STARTED_AT_KEY(runId));
	if (!raw) return null;
	const n = Number(raw);
	return Number.isFinite(n) ? n : null;
}

/** @deprecated use readWorkoutStarted */
export const readStrengthWorkoutStarted = readWorkoutStarted;

export function beginTimedWorkout(runId: number, existingDurationSec = 0): void {
	ensureWorkoutTimerBaseline(runId, existingDurationSec);
}

export function elapsedWorkoutSec(runId: number, nowMs = Date.now()): number {
	const baselineSec = readWorkoutTimerBaselineSec(runId);
	const startedAtMs = readWorkoutStarted(runId);
	const sessionSec =
		startedAtMs != null ? Math.max(0, Math.floor((nowMs - startedAtMs) / 1000)) : 0;
	return baselineSec + sessionSec;
}

/** Clears live timer state only (keeps strength set log in sessionStorage). */
export function clearWorkoutTimer(runId: number): void {
	const ss = storage();
	if (!ss) return;
	ss.removeItem(TIMER_BASELINE_KEY(runId));
	ss.removeItem(STARTED_AT_KEY(runId));
	ss.removeItem(LEGACY_TIMER_BASELINE_KEY(runId));
	ss.removeItem(LEGACY_STARTED_AT_KEY(runId));
}