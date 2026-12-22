import { activityLabel, normalizeActivityType } from '$lib/activity';
import { clearActiveWorkout, setActiveWorkout } from '$lib/activity-workout-active';
import { markWorkoutStarted } from '$lib/activity-workout-timer';
import { parseDurationSeconds } from '$lib/format';
import type { UpdateRunInput } from '$lib/run-input';
import { getRunWorkoutCard, updateRun } from '$lib/server/functions';
import { formatStrengthNotes, parseStrengthNotes } from '$lib/strength';
import { loadStrengthTargets } from '$lib/strength-workout';
import type { RunRecord } from '$lib/types';
import { cn } from '$lib/ui';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ActivityIcon } from './Icon';
import { StrengthWorkoutPanel } from './run-detail/variants/StrengthWorkoutPanel';
import { TimedWorkoutPanel } from './run-detail/variants/TimedWorkoutPanel';
import { CancelWorkoutConfirm } from './CancelWorkoutConfirm';
import { errorMessage, useSnackbar } from './ui';

function runToInput(run: RunRecord): UpdateRunInput {
	return {
		id: run.id,
		date: run.date,
		activity_type: run.activity_type || 'run',
		session: run.session || 'other',
		effort: run.effort,
		body_scores: run.body_scores,
		legs: run.legs,
		energy: run.energy,
		weather: run.weather || '',
		surface: run.surface || '',
		wanted_faster: run.wanted_faster,
		distance_km: run.distance_km,
		start_time: run.start_time || '',
		time: run.time || '',
		avg_pace: run.avg_pace || '',
		avg_hr: run.avg_hr,
		max_hr: run.max_hr,
		elev_gain: run.elev_gain,
		cadence: run.cadence,
		gear: run.gear || '',
		notes: run.notes || '',
		before_notes: run.before_notes || '',
		after_notes: run.after_notes || ''
	};
}

export function ImportLiveWorkoutSession({
	slug,
	authed
}: {
	slug: string;
	authed: boolean;
}) {
	const router = useRouter();
	const navigate = useNavigate();
	const snack = useSnackbar();
	const [run, setRun] = useState<RunRecord | null>(null);
	const [loading, setLoading] = useState(true);
	const [cancelOpen, setCancelOpen] = useState(false);

	useEffect(() => {
		let cancelled = false;
		void (async () => {
			setLoading(true);
			try {
				const row = await getRunWorkoutCard({ data: slug });
				if (cancelled) return;
				if (!row) {
					snack.error('Workout not found');
					clearActiveWorkout();
					void navigate({ to: '/import', search: { mode: 'manual' }, replace: true });
					return;
				}
				setRun(row);
				setActiveWorkout({
					runId: row.id,
					slug: row.slug,
					activityType: row.activity_type || 'run'
				});
				markWorkoutStarted(row.id);
			} catch (err) {
				if (!cancelled) snack.error(errorMessage(err, 'Could not load workout'));
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [slug, snack, navigate]);

	async function patchRun(partial: Partial<UpdateRunInput>) {
		if (!run) return;
		try {
			const next = { ...runToInput(run), ...partial };
			await updateRun({ data: next });
			setRun((prev) => (prev ? { ...prev, ...partial } : prev));
			await router.invalidate();
		} catch (err) {
			snack.error(errorMessage(err, 'Save failed'));
		}
	}

	async function goDebrief() {
		if (!run) return;
		void navigate({
			to: '/coach',
			search: { tab: 'debrief', id: String(run.id) },
			replace: true
		});
	}

	if (loading) {
		return <p className={cn('text-muted', 'm-0')}>Loading workout…</p>;
	}

	if (!run) return null;

	const isStrength = normalizeActivityType(run.activity_type) === 'strength';
	const strength = isStrength ? parseStrengthNotes(run.notes) : null;
	const strengthTargets = loadStrengthTargets(run.id);
	const durationSec = parseDurationSeconds(run.time) ?? 0;
	return (
		<>
			<CancelWorkoutConfirm
				slug={run.slug}
				run={run}
				open={cancelOpen}
				onClose={() => setCancelOpen(false)}
			/>
			<p className="m-0 mb-4 flex flex-wrap items-center gap-2 text-[0.9rem] text-muted">
				<ActivityIcon type={run.activity_type} size={16} />
				<span>
					<span className="font-[650] text-fg">{activityLabel(run.activity_type)}</span>
					{' · '}
					Session timer only — no GPS. Import a file later for route and distance.
				</span>
			</p>
			{isStrength ? (
				<StrengthWorkoutPanel
					runId={run.id}
					runSlug={run.slug}
					planTargets={strengthTargets ?? []}
					existingExercises={strength?.exercises ?? []}
					existingDurationSec={durationSec}
					extra={strength?.extra ?? ''}
					authed={authed}
					onCancel={() => setCancelOpen(true)}
					onFinishNavigate={goDebrief}
					patchNotes={async (exercises, extraText, time) => {
						await patchRun({
							notes: formatStrengthNotes(exercises, extraText),
							...(time != null ? { time } : {})
						});
					}}
				/>
			) : (
				<TimedWorkoutPanel
					runId={run.id}
					runSlug={run.slug}
					existingDurationSec={durationSec}
					authed={authed}
					onCancel={() => setCancelOpen(true)}
					onFinishNavigate={goDebrief}
					patchRun={patchRun}
				/>
			)}
		</>
	);
}