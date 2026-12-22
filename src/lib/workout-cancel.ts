import { normalizeActivityType } from '$lib/activity';
import { parseDurationSeconds } from '$lib/format';
import { parseStrengthNotes } from '$lib/strength';
import type { RunRecord } from '$lib/types';

/** Live workout shell with nothing worth keeping in the log. */
export function isEphemeralLiveWorkout(run: RunRecord): boolean {
	const durationSec = parseDurationSeconds(run.time);
	if (durationSec != null && durationSec > 0) return false;
	if (run.distance_km != null && run.distance_km > 0) return false;
	if (run.route?.trim()) return false;
	if (run.effort != null || run.legs != null || run.energy != null) return false;
	if (normalizeActivityType(run.activity_type) === 'strength') {
		const strength = parseStrengthNotes(run.notes);
		if (strength.exercises.some((e) => e.sets.length > 0)) return false;
	}
	return true;
}