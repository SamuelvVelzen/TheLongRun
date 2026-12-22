import { normalizeActivityType } from '$lib/activity';
import {
	liveWorkoutImportSearch,
	setActiveWorkout
} from '$lib/activity-workout-active';
import { markWorkoutStarted } from '$lib/activity-workout-timer';
import { parseDurationSeconds } from '$lib/format';
import type { CreateRunInput } from '$lib/run-input';
import { parseStrengthNotes } from '$lib/strength';
import type { StrengthExercise } from '$lib/strength';
import { beginTimedWorkout, beginWorkoutSession, saveStrengthTargets } from '$lib/strength-workout';

export type CreatedRunRef = { id: number; slug: string };

/** Wire sessionStorage workout state after createRun. */
export function prepareWorkoutAfterCreate(
	runId: number,
	input: CreateRunInput,
	opts: {
		fromPlan: boolean;
		/** Live workout from minimal start form or strength post-save. */
		startWorkout: boolean;
		workoutSeedTargets?: StrengthExercise[] | null;
	}
): void {
	if (opts.fromPlan && opts.workoutSeedTargets) {
		saveStrengthTargets(runId, opts.workoutSeedTargets);
	}
	const isStrength = normalizeActivityType(input.activity_type ?? 'run') === 'strength';
	const durationSec = parseDurationSeconds(input.time) ?? 0;
	if (isStrength && opts.startWorkout) {
		const seedExercises =
			opts.fromPlan && opts.workoutSeedTargets
				? []
				: parseStrengthNotes(input.notes ?? '').exercises;
		beginWorkoutSession(runId, seedExercises, opts.fromPlan, durationSec);
		return;
	}
	if (opts.startWorkout) {
		beginTimedWorkout(runId, durationSec);
	}
}

export type NavigateAfterCreateDeps = {
	onIntentionalLeave?: () => void;
	navigate: (opts: {
		to: string;
		params?: { slug: string };
		search?: Record<string, unknown>;
		replace?: boolean;
		resetScroll?: boolean;
	}) => void;
	snack: {
		success: (msg: string, opts?: { action?: { label: string; onClick: () => void } }) => void;
	};
};

export function navigateAfterCreateRun(
	res: CreatedRunRef,
	input: CreateRunInput,
	opts: { fromPlan: boolean; startWorkout: boolean },
	deps: NavigateAfterCreateDeps
): void {
	const goDebrief = input.session === 'race';
	const debriefSearch = { tab: 'debrief' as const, id: String(res.id) };

	if (goDebrief) {
		deps.snack.success('Race logged', {
			action: {
				label: 'Continue debrief',
				onClick: () => {
					deps.onIntentionalLeave?.();
					deps.navigate({
						to: '/coach',
						search: debriefSearch,
						replace: true,
						resetScroll: false
					});
				}
			}
		});
		deps.onIntentionalLeave?.();
		deps.navigate({
			to: '/coach',
			search: debriefSearch,
			replace: true,
			resetScroll: false
		});
		return;
	}

	deps.onIntentionalLeave?.();
	if (opts.startWorkout) {
		setActiveWorkout({
			runId: res.id,
			slug: res.slug,
			activityType: normalizeActivityType(input.activity_type ?? 'run')
		});
		markWorkoutStarted(res.id);
		deps.snack.success('Workout started');
		deps.navigate({
			to: '/import',
			search: liveWorkoutImportSearch(res.slug),
			replace: true
		});
		return;
	}

	deps.navigate({
		to: '/runs/$slug',
		params: { slug: res.slug },
		search: {},
		replace: true
	});
}