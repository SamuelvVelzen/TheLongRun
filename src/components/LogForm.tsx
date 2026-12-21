import { normalizeActivityType, type ActivityType } from '$lib/activity';
import { emptyActivityForm, toCreateRunInput } from '$lib/activity-form';
import { withHabitDefaults, type ActivityHabits } from '$lib/activity-habits';
import { dayFromIsoDate, parseDurationSeconds } from '$lib/format';
import { gearKindForActivity, type GearContext, type GearKind, type GearWear } from '$lib/gear';
import { type PlanCalendar } from '$lib/plan';
import { createRun } from '$lib/server/functions';
import { parseStrengthNotes } from '$lib/strength';
import {
	clearPendingPlanStrength,
	readPendingPlanStrength,
	beginWorkoutSession,
	saveStrengthTargets,
	strengthNotesAtWorkoutStart,
	strengthWorkoutSeedFromPlan
} from '$lib/strength-workout';
import type { PlanWeek } from '$lib/types';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { ActivityForm } from './ActivityForm';
import { Icon } from './Icon';
import { IconLabelLink, errorMessage, useSnackbar } from './ui';

export type LogFormPrefill = {
	activityType?: ActivityType;
	date?: string;
	time?: string;
	start?: string;
	notes?: string;
	fromPlan?: boolean;
};

export function LogForm({
	week,
	gear,
	gearWear,
	calendar,
	habits,
	prefill,
	onDirtyChange,
	onIntentionalLeave
}: {
	week: PlanWeek | null;
	gear: GearContext;
	gearWear?: Record<GearKind, Record<string, GearWear>>;
	calendar: PlanCalendar;
	habits: ActivityHabits;
	prefill?: LogFormPrefill;
	onDirtyChange?: (dirty: boolean) => void;
	/** Called immediately before the form navigates away on purpose, so a parent leave guard allows it. */
	onIntentionalLeave?: () => void;
}) {
	const router = useRouter();
	const navigate = useNavigate();
	const snack = useSnackbar();
	const todayIso = new Date().toISOString().slice(0, 10);
	const fromPlan = prefill?.activityType === 'strength' && prefill.fromPlan === true;
	const planPending = fromPlan ? readPendingPlanStrength() : null;
	const workoutSeed =
		fromPlan && planPending
			? strengthWorkoutSeedFromPlan(planPending.detail, planPending.exercises)
			: null;
	const dateValue = prefill?.date || todayIso;
	const activityType = prefill?.activityType ?? 'run';
	const derivedDay = dayFromIsoDate(dateValue);
	const planSession =
		week?.sessions.find(
			(s) =>
				s.day.toLowerCase() === derivedDay.toLowerCase() &&
				normalizeActivityType(s.activity_type ?? 'run') === normalizeActivityType(activityType)
		) ?? week?.sessions.find((s) => s.day.toLowerCase() === derivedDay.toLowerCase());
	const defaultSession = planSession?.label.toLowerCase().includes('long')
		? 'long'
		: planSession?.label.toLowerCase().includes('easy')
			? 'easy'
			: planSession
				? 'quality'
				: 'easy';
	const gearKind = gearKindForActivity(activityType);
	const notes = workoutSeed ? strengthNotesAtWorkoutStart(workoutSeed.extra) : '';
	const ritual = withHabitDefaults(activityType, habits);

	return (
		<ActivityForm
			fromPlan={fromPlan}
			calendar={calendar}
			gear={gear}
			gearWear={gearWear}
			habits={habits}
			onDirtyChange={onDirtyChange}
			submitLabel="Save activity"
			defaultValues={emptyActivityForm({
				date: dateValue,
				activity_type: activityType,
				session: defaultSession,
				time: workoutSeed?.time || prefill?.time || '',
				start_time: prefill?.start || '',
				gear: gearKind ? gear[gearKind].active : '',
				notes,
				before_notes: ritual.before,
				after_notes: ritual.after
			})}
			cancel={
				<IconLabelLink
					label="Cancel"
					size="default"
					to="/"
					icon={<Icon name="close" size={16} />}
				/>
			}
			onSubmit={async (values) => {
				try {
					const input = toCreateRunInput(values);
					const res = await createRun({ data: input });
					await router.invalidate();
					if (fromPlan && workoutSeed) {
						saveStrengthTargets(res.id, workoutSeed.targets);
					}
					const isStrength =
						normalizeActivityType(input.activity_type ?? 'run') === 'strength';
					if (isStrength) {
						const seedExercises =
							fromPlan && workoutSeed
								? []
								: parseStrengthNotes(input.notes ?? '').exercises;
						beginWorkoutSession(
							res.id,
							seedExercises,
							fromPlan,
							parseDurationSeconds(input.time) ?? 0
						);
					}
					clearPendingPlanStrength();
					const goDebrief = input.session === 'race';
					if (goDebrief) {
						const debriefSearch = { tab: 'debrief' as const, id: String(res.id) };
						snack.success('Race logged', {
							action: {
								label: 'Continue debrief',
								onClick: () => {
									onIntentionalLeave?.();
									void navigate({
										to: '/coach',
										search: debriefSearch,
										replace: true,
										resetScroll: false
									});
								}
							}
						});
						onIntentionalLeave?.();
						void navigate({
							to: '/coach',
							search: debriefSearch,
							replace: true,
							resetScroll: false
						});
					} else if (fromPlan) {
						onIntentionalLeave?.();
						snack.success('Workout started');
						void navigate({
							to: '/runs/$slug',
							params: { slug: res.slug },
							search: { workout: true },
							replace: true
						});
					} else {
						onIntentionalLeave?.();
						void router.navigate({
							to: '/runs/$slug',
							params: { slug: res.slug },
							search: isStrength ? { workout: true } : {}
						});
					}
				} catch (err) {
					snack.error(errorMessage(err, 'Save failed'));
				}
			}}
		/>
	);
}
