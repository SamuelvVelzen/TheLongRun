import { hasFeel } from '$lib/feel';
import type { RunRecord } from '$lib/types';
import { parseStrengthNotes } from '$lib/strength';
import {
	strengthNotesAtWorkoutStart,
	strengthWorkoutSeedFromPlan
} from '$lib/strength-workout';

function assert(cond: boolean, msg: string) {
	if (!cond) {
		console.error('FAIL:', msg);
		process.exit(1);
	}
}

function minimalRun(partial: Partial<RunRecord>): RunRecord {
	return {
		id: 1,
		slug: 'test',
		date: '2025-01-01',
		week: 1,
		day: 'Wed',
		activity_type: 'strength',
		session: 'quality',
		effort: null,
		body_scores: [],
		legs: null,
		energy: null,
		weather: '',
		surface: '',
		wanted_faster: null,
		distance_km: null,
		start_time: '',
		time: '',
		elapsed_time: '',
		avg_pace: '',
		avg_hr: null,
		max_hr: null,
		elev_gain: null,
		calories: null,
		cadence: null,
		gear: '',
		notes: '',
		before_notes: '',
		after_notes: '',
		place: '',
		country: '',
		route: '',
		strava_id: '',
		summary_image: '',
		splits_image: '',
		province: '',
		best_efforts: [],
		kilojoules: null,
		max_speed: null,
		...partial
	};
}

const seed = strengthWorkoutSeedFromPlan('50 min. RPE 6', [
	{ name: 'Goblet squat', sets: 3, reps: 8, kg: 24 }
]);
assert(seed.targets.length === 1, 'seed targets');
assert(parseStrengthNotes(strengthNotesAtWorkoutStart(seed.extra)).exercises.length === 0, 'empty log at start');

const withLifts = minimalRun({
	notes: 'Goblet squat: 8x24, 8x24, 8x24'
});
assert(!hasFeel(withLifts), 'lifts alone not feel');
assert(hasFeel(withLifts) === false, 'debrief queue uses hasFeel for strength');

const withFeel = minimalRun({ effort: 7, notes: 'Goblet squat: 8x24' });
assert(hasFeel(withFeel), 'strength with effort has feel');

console.log('strength-workout.selftest: ok');