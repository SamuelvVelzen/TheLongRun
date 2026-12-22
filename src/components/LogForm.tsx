import { normalizeActivityType, type ActivityType } from '$lib/activity';
import { emptyActivityForm, toCreateRunInput } from '$lib/activity-form';
import { withHabitDefaults, type ActivityHabits } from '$lib/activity-habits';
import { dayFromIsoDate } from '$lib/format';
import { gearKindForActivity, type GearContext, type GearKind, type GearWear } from '$lib/gear';
import { navigateAfterCreateRun, prepareWorkoutAfterCreate } from '$lib/log-activity-flow';
import { type PlanCalendar } from '$lib/plan';
import { createRun } from '$lib/server/functions';
import {
	clearPendingPlanStrength,
	readPendingPlanStrength,
	strengthNotesAtWorkoutStart,
	strengthWorkoutSeedFromPlan
} from '$lib/strength-workout';
import type { PlanWeek } from '$lib/types';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { ActivityForm } from './ActivityForm';
import { Icon } from './Icon';
import { Button, IconLabelLink, errorMessage, useSnackbar } from './ui';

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
	onIntentionalLeave,
	onBackToLiveWorkout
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
	onBackToLiveWorkout?: () => void;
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
			footerExtra={
				onBackToLiveWorkout ? (
					<Button type="button" variant="ghost" onClick={onBackToLiveWorkout}>
						Start live workout
					</Button>
				) : null
			}
			onSubmit={async (values) => {
				try {
					const input = toCreateRunInput(values);
					const res = await createRun({ data: input });
					await router.invalidate();
					prepareWorkoutAfterCreate(res.id, input, {
						fromPlan,
						startWorkout: false,
						workoutSeedTargets: workoutSeed?.targets
					});
					clearPendingPlanStrength();
					navigateAfterCreateRun(
						res,
						input,
						{ fromPlan, startWorkout: false },
						{
							onIntentionalLeave,
							navigate: (opts) => {
								if (opts.to === '/coach') {
									void navigate({
										to: '/coach',
										search: opts.search as { tab: 'debrief'; id: string },
										replace: opts.replace,
										resetScroll: opts.resetScroll
									});
									return;
								}
								void router.navigate({
									to: '/runs/$slug',
									params: opts.params ?? { slug: res.slug },
									search: opts.search,
									replace: opts.replace
								});
							},
							snack
						}
					);
				} catch (err) {
					snack.error(errorMessage(err, 'Save failed'));
				}
			}}
		/>
	);
}