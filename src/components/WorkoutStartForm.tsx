import { normalizeActivityType, type ActivityType } from '$lib/activity';
import { emptyActivityForm, toCreateRunInput } from '$lib/activity-form';
import { withHabitDefaults, type ActivityHabits } from '$lib/activity-habits';
import {
	liveWorkoutImportSearch,
	setActiveWorkout
} from '$lib/activity-workout-active';
import { markWorkoutStarted } from '$lib/activity-workout-timer';
import { dayFromIsoDate } from '$lib/format';
import { gearKindForActivity, type GearContext, type GearKind, type GearWear } from '$lib/gear';
import { prepareWorkoutAfterCreate } from '$lib/log-activity-flow';
import { type PlanCalendar } from '$lib/plan';
import { createRun } from '$lib/server/functions';
import {
	clearPendingPlanStrength,
	readPendingPlanStrength,
	strengthNotesAtWorkoutStart,
	strengthWorkoutSeedFromPlan
} from '$lib/strength-workout';
import type { PlanWeek } from '$lib/types';
import { cn } from '$lib/ui';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { ActivityTypeChipPicker } from './ActivityTypeChipPicker';
import type { LogFormPrefill } from './LogForm';
import {
	Actions,
	Button,
	Field,
	Form,
	FormSection,
	Panel,
	errorMessage,
	useSnackbar
} from './ui';

function clockNow(): string {
	const d = new Date();
	return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function defaultSessionForPlan(
	week: PlanWeek | null,
	activityType: ActivityType,
	dateValue: string
): string {
	const derivedDay = dayFromIsoDate(dateValue);
	const planSession =
		week?.sessions.find(
			(s) =>
				s.day.toLowerCase() === derivedDay.toLowerCase() &&
				normalizeActivityType(s.activity_type ?? 'run') === normalizeActivityType(activityType)
		) ?? week?.sessions.find((s) => s.day.toLowerCase() === derivedDay.toLowerCase());
	if (planSession?.label.toLowerCase().includes('long')) return 'long';
	if (planSession?.label.toLowerCase().includes('easy')) return 'easy';
	if (planSession) return 'quality';
	return 'easy';
}

export function WorkoutStartForm({
	week,
	gear,
	calendar: _calendar,
	habits,
	prefill,
	onIntentionalLeave,
	onLogCompleted
}: {
	week: PlanWeek | null;
	gear: GearContext;
	gearWear?: Record<GearKind, Record<string, GearWear>>;
	calendar: PlanCalendar;
	habits: ActivityHabits;
	prefill?: LogFormPrefill;
	onIntentionalLeave?: () => void;
	onLogCompleted: () => void;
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

	const [activityType, setActivityType] = useState<ActivityType>(prefill?.activityType ?? 'run');
	const [date, setDate] = useState(prefill?.date || todayIso);
	const [startTime, setStartTime] = useState(prefill?.start || clockNow());
	const [busy, setBusy] = useState(false);

	async function onStart() {
		if (busy) return;
		setBusy(true);
		try {
			const gearKind = gearKindForActivity(activityType);
			const ritual = withHabitDefaults(activityType, habits);
			const notes = workoutSeed ? strengthNotesAtWorkoutStart(workoutSeed.extra) : '';
			const values = emptyActivityForm({
				date,
				activity_type: activityType,
				session: defaultSessionForPlan(week, activityType, date),
				time: '',
				start_time: startTime,
				gear: gearKind ? gear[gearKind].active : '',
				notes,
				before_notes: ritual.before,
				after_notes: ritual.after
			});
			const input = toCreateRunInput(values);
			const res = await createRun({ data: input });
			await router.invalidate();
			prepareWorkoutAfterCreate(res.id, input, {
				fromPlan,
				startWorkout: true,
				workoutSeedTargets: workoutSeed?.targets
			});
			clearPendingPlanStrength();
			setActiveWorkout({
				runId: res.id,
				slug: res.slug,
				activityType: input.activity_type ?? 'run'
			});
			markWorkoutStarted(res.id);
			onIntentionalLeave?.();
			snack.success('Workout started');
			void navigate({
				to: '/import',
				search: liveWorkoutImportSearch(res.slug),
				replace: true
			});
		} catch (err) {
			snack.error(errorMessage(err, 'Could not start workout'));
		} finally {
			setBusy(false);
		}
	}

	return (
		<Form
			onSubmit={(e) => {
				e.preventDefault();
				void onStart();
			}}
		>
			{fromPlan && (
				<p className={cn('text-muted', 'm-0 mb-4 text-[0.9rem]')}>
					Starting this gym session from the plan — track sets on the next screen.
				</p>
			)}
			<Panel>
				<FormSection title="Start workout">
					<ActivityTypeChipPicker
						value={activityType}
						onChange={setActivityType}
						className="mb-4 min-[721px]:col-span-2"
					/>
					<div className="grid gap-3 sm:grid-cols-2">
						<Field as="label">
							<span className="text-[0.82rem] text-muted">Date</span>
							<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
						</Field>
						<Field as="label">
							<span className="text-[0.82rem] text-muted">Start time</span>
							<input
								type="time"
								value={startTime}
								onChange={(e) => setStartTime(e.target.value)}
								required
							/>
						</Field>
					</div>
				</FormSection>
			</Panel>
			<Actions sticky>
				<Button type="button" variant="ghost" onClick={onLogCompleted}>
					Log completed session
				</Button>
				<Button type="submit" disabled={busy} stickyPrimary>
					Start workout
				</Button>
			</Actions>
		</Form>
	);
}