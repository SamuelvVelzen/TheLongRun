import type { ActivityType } from '$lib/activity';
import { SignInPanel, useAuthed } from '$lib/auth';
import { getLogDefaults } from '$lib/server/functions';
import { appHead } from '$lib/title';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { DeferredData } from '../components/DeferredData';
import { GpxImport } from '../components/GpxImport';
import { Icon } from '../components/Icon';
import { ImportLiveWorkoutSession } from '../components/ImportLiveWorkoutSession';
import { LogForm } from '../components/LogForm';
import { WorkoutStartForm } from '../components/WorkoutStartForm';
import { TabbedPageHeader, Panel, useLeaveGuard } from '../components/ui';

export type AddSearch = {
	mode?: 'gpx' | 'manual';
	type?: 'strength';
	date?: string;
	time?: string;
	start?: string;
	notes?: string;
	/** Strength started from plan — targets in sessionStorage, not notes prefill. */
	fromPlan?: 1;
	/** Slug of activity with an in-progress live workout. */
	live?: string;
};

function liveSlugParam(v: unknown): string | undefined {
	const s = String(v ?? '').trim();
	if (!s || s.length > 120) return undefined;
	return /^[a-z0-9-]+$/i.test(s) ? s : undefined;
}

function isoDateParam(v: unknown): string | undefined {
	const s = String(v ?? '').trim();
	return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined;
}

function durationParam(v: unknown): string | undefined {
	const s = String(v ?? '').trim();
	if (!s || s.length > 12) return undefined;
	return /^[\d:.]+$/.test(s) ? s : undefined;
}

function clockParam(v: unknown): string | undefined {
	const s = String(v ?? '').trim();
	return /^\d{2}:\d{2}$/.test(s) ? s : undefined;
}

export const Route = createFileRoute('/import')({
	validateSearch: (s: Record<string, unknown>): AddSearch => {
		const type = s.type === 'strength' ? 'strength' : undefined;
		const notes = typeof s.notes === 'string' ? s.notes.trim().slice(0, 2500) : undefined;
		return {
			mode: s.mode === 'manual' || type === 'strength' ? 'manual' : 'gpx',
			type,
			date: isoDateParam(s.date),
			time: durationParam(s.time),
			start: clockParam(s.start),
			notes: notes || undefined,
			fromPlan: s.fromPlan === 1 || s.fromPlan === '1' ? 1 : undefined,
			live: liveSlugParam(s.live)
		};
	},
	loader: () => ({ page: getLogDefaults() }),
	head: () => appHead('Add activity'),
	component: AddActivity
});

function AddActivity() {
	const { page } = Route.useLoaderData();
	const search = Route.useSearch();
	const { mode = 'gpx', live: liveSlug } = search;
	const inLiveWorkout = Boolean(liveSlug);
	const authed = useAuthed();
	const prefillType: ActivityType | undefined = search.type === 'strength' ? 'strength' : undefined;
	const [formDirty, setFormDirty] = useState(false);
	const [manualView, setManualView] = useState<'workout' | 'completed'>('workout');
	// Only one form is mounted at a time (gpx OR manual), so one flag is enough.
	// Reset stale dirty when the tab changes; the newly mounted form re-reports on mount.
	useEffect(() => setFormDirty(false), [mode, manualView]);
	const { guard: leaveGuard, allowNextLeave } = useLeaveGuard({ dirty: authed && formDirty });

	const prefill = prefillType
		? {
				activityType: prefillType,
				date: search.date,
				time: search.time,
				start: search.start,
				notes: search.notes,
				fromPlan: search.fromPlan === 1
			}
		: undefined;

	return (
		<>
			<TabbedPageHeader
				kicker={inLiveWorkout ? 'Session in progress' : 'Track file or start a live session'}
				title={inLiveWorkout ? 'Workout' : 'Add activity'}
				lead={
					inLiveWorkout ? (
						<p>Timer and logging only — add route and stats later via import or edit.</p>
					) : (
						<p>
							Upload GPX, TCX, or FIT from a watch or app, or start a <strong>live workout</strong>{' '}
							with a session timer. You can log a completed session without the timer when needed.
						</p>
					)
				}
				tabs={
					authed && !inLiveWorkout
						? {
								'aria-label': 'How to add',
								value: mode,
								options: [
									{
										value: 'gpx',
										label: (
											<>
												<Icon name="upload" size={15} />
												GPX / TCX / FIT
											</>
										),
										to: '/import',
										search: { mode: 'gpx' }
									},
									{
										value: 'manual',
										label: (
											<>
												<Icon name="pencil" size={15} />
												Workout
											</>
										),
										to: '/import',
										search: { mode: 'manual' }
									}
								]
							}
						: undefined
				}
			/>

			{!authed ? (
				<SignInPanel title="Sign in to add an activity" />
			) : (
				<>
					{mode === 'gpx' ? (
						<Panel form>
							<GpxImport coachAfter onDirtyChange={setFormDirty} />
						</Panel>
					) : inLiveWorkout && liveSlug ? (
						<ImportLiveWorkoutSession slug={liveSlug} authed={authed} />
					) : (
						<DeferredData promise={page}>
							{(data) =>
								manualView === 'workout' ? (
									<WorkoutStartForm
										week={data.week}
										gear={data.gear}
										gearWear={data.gearWear}
										calendar={data.calendar}
										habits={data.habits}
										prefill={prefill}
										onIntentionalLeave={allowNextLeave}
										onLogCompleted={() => setManualView('completed')}
									/>
								) : (
									<LogForm
										week={data.week}
										gear={data.gear}
										gearWear={data.gearWear}
										calendar={data.calendar}
										habits={data.habits}
										prefill={prefill}
										onDirtyChange={setFormDirty}
										onIntentionalLeave={allowNextLeave}
										onBackToLiveWorkout={() => setManualView('workout')}
									/>
								)
							}
						</DeferredData>
					)}
				</>
			)}
			{leaveGuard}
		</>
	);
}