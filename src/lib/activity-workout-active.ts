import { readWorkoutStarted } from '$lib/activity-workout-timer';

const STORAGE_KEY = 'activity-workout-active';
export const ACTIVE_WORKOUT_EVENT = 'tlr-active-workout';

export type ActiveWorkoutRef = {
	runId: number;
	slug: string;
	activityType: string;
};

function storage(): Storage | null {
	return typeof sessionStorage === 'undefined' ? null : sessionStorage;
}

export function notifyActiveWorkoutChange(): void {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(new CustomEvent(ACTIVE_WORKOUT_EVENT));
}

export function setActiveWorkout(ref: ActiveWorkoutRef): void {
	const ss = storage();
	if (!ss) return;
	ss.setItem(STORAGE_KEY, JSON.stringify(ref));
	notifyActiveWorkoutChange();
}

export function readActiveWorkout(): ActiveWorkoutRef | null {
	const ss = storage();
	if (!ss) return null;
	const raw = ss.getItem(STORAGE_KEY);
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as ActiveWorkoutRef;
		if (
			!parsed ||
			typeof parsed.runId !== 'number' ||
			typeof parsed.slug !== 'string' ||
			typeof parsed.activityType !== 'string'
		) {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

/** Timer is still counting (user has not exited the workout). */
export function activeWorkoutIsLive(ref: ActiveWorkoutRef | null = readActiveWorkout()): boolean {
	if (!ref) return false;
	return readWorkoutStarted(ref.runId) != null;
}

export function clearActiveWorkout(): void {
	const ss = storage();
	if (!ss) return;
	ss.removeItem(STORAGE_KEY);
	notifyActiveWorkoutChange();
}

export function liveWorkoutImportSearch(slug: string) {
	return { mode: 'manual' as const, live: slug };
}