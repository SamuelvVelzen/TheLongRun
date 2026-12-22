import {
	activityLabel,
	headlineMetric,
	normalizeActivityType
} from '$lib/activity';
import { runToActivityForm, toUpdateRunInput } from '$lib/activity-form';
import { HABIT_PLACEHOLDERS, withHabitDefaults } from '$lib/activity-habits';
import { useAuthed, useBodyAreas } from '$lib/auth';
import { bodyScoreRows } from '$lib/body-scores';
import { parseDurationSeconds } from '$lib/format';
import { gearKindForActivity, gearMetaForActivity } from '$lib/gear';
import {
	createActivityGroupFn,
	deleteRun,
	saveHrMax,
	updateRun,
	type UpdateRunInput
} from '$lib/server/functions';
import { parseStrengthNotes } from '$lib/strength';
import {
	activeWorkoutIsLive,
	ACTIVE_WORKOUT_EVENT,
	liveWorkoutImportSearch,
	readActiveWorkout,
	setActiveWorkout
} from '$lib/activity-workout-active';
import { beginTimedWorkout, markWorkoutStarted } from '$lib/activity-workout-timer';
import { beginWorkoutSession, loadStrengthTargets } from '$lib/strength-workout';
import { activityTitlePart } from '$lib/title';
import { cn } from '$lib/ui';
import { Link, useRouter, getRouteApi  } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { CancelWorkoutConfirm } from '../CancelWorkoutConfirm';
import { ActivityForm } from '../ActivityForm';
import { EditButton, TrashIcon } from '../DeleteButton';
import { FeelAiDialog } from '../FeelAiDialog';
import { exportActivityGpx } from '../GpsRepair';
import { ActivityIcon, Icon } from '../Icon';
import { MoreMenu } from '../MoreMenu';
import { RouteChip } from '../RouteChip';
import {
	Button,
	ConfirmDialog,
	Dialog,
	MapBadge,
	PageHero,
	Panel,
	errorMessage,
	useLeaveGuard,
	useSnackbar
} from '../ui';
import { buttonClass } from '../ui/Button';
import { runTitleClass } from '../ui/Chrome';
import { ActivityDetailBody } from './detail-layout';
import { routeIdFrom } from './route-id';
const runDetailRoute = getRouteApi('/runs/$slug');

export function RunDetail() {
	const {
		run: r,
		analytics,
		gps,
		gear,
		gearWear,
		hrMaxManual,
		hrMaxAllTime,
		bestEfforts,
		plannedRoute,
		repairRoutes,
		gpsContextTracks,
		calendar,
		group,
		groupOptions,
		habits,
		fuel
	} = runDetailRoute.useLoaderData();
	const router = useRouter();
	const authed = useAuthed();
	const bodyAreas = useBodyAreas();
	const snack = useSnackbar();
	const { edit: editFromSearch, workout: workoutFromSearch } = runDetailRoute.useSearch();
	const editing = authed && Boolean(editFromSearch);
	const workout = Boolean(workoutFromSearch);
	const strengthTargets = useMemo(() => loadStrengthTargets(r.id), [r.id]);

	useEffect(() => {
		if (workout && authed && !editing) {
			void router.navigate({
				to: '/import',
				search: liveWorkoutImportSearch(r.slug),
				replace: true
			});
		}
	}, [workout, authed, editing, r.slug, router]);
	/** False until a field in the edit form actually differs from its default. */
	const [formDirty, setFormDirty] = useState(false);
	useEffect(() => {
		if (!editing) setFormDirty(false);
	}, [editing]);
	const { guard: leaveGuard, allowNextLeave } = useLeaveGuard({ dirty: editing && formDirty });

	async function onSaveHrMax(hrMax: number | null) {
		await saveHrMax({ data: hrMax });
		await router.invalidate();
	}

	const [pendingDelete, setPendingDelete] = useState(false);
	const [feelAiOpen, setFeelAiOpen] = useState(false);
	const [groupOpen, setGroupOpen] = useState(false);
	const [groupPick, setGroupPick] = useState<number[]>([]);
	const [downloading, setDownloading] = useState(false);
	const [cancelWorkoutOpen, setCancelWorkoutOpen] = useState(false);
	const [liveWorkoutForRun, setLiveWorkoutForRun] = useState(false);

	useEffect(() => {
		const sync = () => {
			const active = readActiveWorkout();
			setLiveWorkoutForRun(activeWorkoutIsLive(active) && active?.slug === r.slug);
		};
		sync();
		window.addEventListener(ACTIVE_WORKOUT_EVENT, sync);
		return () => window.removeEventListener(ACTIVE_WORKOUT_EVENT, sync);
	}, [r.slug]);

	const viewGearKind = gearKindForActivity(r.activity_type);
	const viewGearMeta = gearMetaForActivity(r.activity_type);
	const ritual = withHabitDefaults(r.activity_type, habits, {
		before: r.before_notes,
		after: r.after_notes
	});

	const bodyRows = bodyScoreRows(r.body_scores, bodyAreas);

	const hrFill =
		r.avg_hr != null && r.max_hr != null && r.max_hr > 0
			? Math.min(100, Math.round((r.avg_hr / r.max_hr) * 100))
			: null;
	const routeId = r.route ? routeIdFrom(r.route, r.strava_id) : '';
	const isStrength = normalizeActivityType(r.activity_type) === 'strength';
	const strength = isStrength ? parseStrengthNotes(r.notes) : null;
	const metric = headlineMetric(r);
	const metricSub =
		metric.unit === '' ? 'duration' : metric.unit === 'km/h' ? 'avg km/h' : 'pace /km';

	function startEditing() {
		void router.navigate({
			to: '/runs/$slug',
			params: { slug: r.slug },
			search: { edit: true }
		});
	}

	function openTrackWorkout() {
		const durationSec = parseDurationSeconds(r.time) ?? 0;
		if (isStrength) {
			beginWorkoutSession(r.id, strength?.exercises ?? [], false, durationSec);
		} else {
			beginTimedWorkout(r.id, durationSec);
		}
		setActiveWorkout({
			runId: r.id,
			slug: r.slug,
			activityType: r.activity_type || 'run'
		});
		markWorkoutStarted(r.id);
		void router.navigate({
			to: '/import',
			search: liveWorkoutImportSearch(r.slug)
		});
	}

	function requestLeaveEdit() {
		if (router.history.canGoBack()) {
			router.history.back();
			return;
		}
		void router.navigate({
			to: '/runs/$slug',
			params: { slug: r.slug },
			search: {},
			replace: true
		});
	}

	async function downloadGpx() {
		if (!routeId || gps.issues.length > 0) {
			snack.info('No GPS track to export yet.');
			return;
		}
		setDownloading(true);
		try {
			await exportActivityGpx(r.date, r.activity_type, routeId);
		} catch (error) {
			snack.error(errorMessage(error, 'Could not export GPX'));
		} finally {
			setDownloading(false);
		}
	}

	/** Full current values as an UpdateRunInput, so a quick-edit only overrides one field. */
	function runToInput(): UpdateRunInput {
		return {
			id: r.id,
			date: r.date,
			activity_type: r.activity_type || 'run',
			session: r.session || 'other',
			effort: r.effort,
			body_scores: r.body_scores,
			legs: r.legs,
			energy: r.energy,
			weather: r.weather || '',
			surface: r.surface || '',
			wanted_faster: r.wanted_faster,
			distance_km: r.distance_km,
			start_time: r.start_time || '',
			time: r.time || '',
			avg_pace: r.avg_pace || '',
			avg_hr: r.avg_hr,
			max_hr: r.max_hr,
			elev_gain: r.elev_gain,
			cadence: r.cadence,
			gear: r.gear || '',
			notes: r.notes || '',
			before_notes: r.before_notes || '',
			after_notes: r.after_notes || ''
		};
	}

	/** Patch a few fields inline without opening the full edit form. */
	async function patchRun(partial: Partial<UpdateRunInput>) {
		try {
			await updateRun({ data: { ...runToInput(), ...partial } });
			await router.invalidate();
		} catch (err) {
			snack.error(errorMessage(err, 'Quick save failed'));
		}
	}

	return (
		<>
			{group && (
				<Panel className="mb-4">
					Part of a grouped session.{' '}
					<Link className="font-semibold text-accent-fg" to="/groups/$id" params={{ id: group.id }}>
						Open grouped activity
					</Link>
				</Panel>
			)}
			<PageHero
				className="grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2"
				kicker={
					<>
						<ActivityIcon type={r.activity_type} size={14} />
						{[
							activityLabel(r.activity_type),
							workout ? 'Workout in progress' : null,
							r.day || null,
							r.session && r.session !== 'other' ? r.session : null,
							r.week != null ? `week ${r.week}` : null,
							r.start_time ? `started ${r.start_time}` : null,
							r.place || r.country ? [r.place, r.country].filter(Boolean).join(', ') : null
						]
							.filter(Boolean)
							.join(' · ')}
					</>
				}
				kickerClassName="inline-flex items-center gap-1.5 flex-wrap"
				title={
					<>
						{r.date}
						{r.has_map && (
							<MapBadge
								className="ml-[0.15rem] align-middle"
								title="Route map available"
								aria-label="Has route map"
							>
								<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
									<path
										fill="currentColor"
										d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"
									/>
								</svg>
							</MapBadge>
						)}
					</>
				}
				titleClassName={runTitleClass}
				actionsClassName="justify-end! items-center! gap-2! max-sm:w-auto max-sm:[&>button]:flex-none max-sm:[&>details]:flex-none"
				actions={
					!editing ? (
						<>
							{authed && (
								<EditButton compact label="Edit activity" onClick={startEditing} />
							)}
							<MoreMenu
								compact
								items={[
									...(authed
										? [
												{
													label: 'Feel with AI',
													icon: <Icon name="sparkle" size={16} />,
													onClick: () => setFeelAiOpen(true)
												}
											]
										: []),
									...(authed && !liveWorkoutForRun
										? [
												{
													label: 'Track workout',
													icon: <ActivityIcon type={r.activity_type} size={16} />,
													onClick: openTrackWorkout
												}
											]
										: []),
									...(authed && liveWorkoutForRun
										? [
												{
													label: 'Cancel workout',
													icon: <Icon name="close" size={16} />,
													onClick: () => setCancelWorkoutOpen(true)
												}
											]
										: []),
									...(gps.issues.length === 0 && routeId
										? [
												{
													label: downloading ? 'Exporting…' : 'Download GPX',
													icon: <Icon name="download" size={16} />,
													onClick: () => void downloadGpx(),
													disabled: downloading
												}
											]
										: []),
									...(authed && !group
										? [
												{
													label: 'Group',
													icon: <Icon name="grid" size={16} />,
													onClick: () => {
														setGroupPick([]);
														setGroupOpen(true);
													}
												}
											]
										: []),
									...(authed
										? [
												{
													label: 'Delete',
													icon: <TrashIcon className="size-4" />,
													onClick: () => setPendingDelete(true),
													danger: true
												}
											]
										: [])
								]}
							/>
						</>
					) : null
				}
			>
				{plannedRoute && (
					<RouteChip
						slug={plannedRoute.slug}
						name={plannedRoute.name}
						distanceKm={plannedRoute.distance_km}
						prefix="Route"
					/>
				)}
				{!editing && (strength ? strength.extra : r.notes) && (
					<p className="max-sm:line-clamp-3">{strength ? strength.extra : r.notes}</p>
				)}
			</PageHero>

			{editing ? (
				<ActivityForm
					calendar={calendar}
					gear={gear}
					gearWear={gearWear}
					habits={habits}
					extraGear={[r.gear]}
					runSlug={r.slug}
					onDirtyChange={setFormDirty}
					defaultValues={runToActivityForm({
						...r,
						before_notes: ritual.before,
						after_notes: ritual.after
					})}
					submitLabel="Save changes"
					cancel={
						<Button variant="ghost" type="button" onClick={requestLeaveEdit}>
							Cancel
						</Button>
					}
					onSubmit={async (values) => {
						try {
							const res = await updateRun({ data: toUpdateRunInput(r.id, values) });
							allowNextLeave();
							await router.invalidate();
							await router.navigate({
								to: '/runs/$slug',
								params: { slug: res.slug },
								search: {},
								replace: true
							});
						} catch (err) {
							snack.error(errorMessage(err, 'Update failed'));
						}
					}}
				/>
			) : (
				<ActivityDetailBody
					run={r}
					analytics={analytics}
					gps={gps}
					gear={gear}
					gearWear={gearWear}
					hrMaxManual={hrMaxManual}
					hrMaxAllTime={hrMaxAllTime}
					bestEfforts={bestEfforts}
					plannedRoute={plannedRoute}
					repairRoutes={repairRoutes}
					gpsContextTracks={gpsContextTracks}
					fuel={fuel}
					group={group}
					authed={authed}
					bodyRows={bodyRows}
					ritual={ritual}
					viewGearKind={viewGearKind}
					viewGearMeta={viewGearMeta}
					routeId={routeId}
					metric={metric}
					metricSub={metricSub}
					hrFill={hrFill}
					strength={strength}
					patchRun={patchRun}
					onSaveHrMax={onSaveHrMax}
					workout={workout}
					strengthTargets={strengthTargets}
					runSlug={r.slug}
				/>
			)}
			<Dialog
				open={groupOpen}
				title="Group with other activities"
				onClose={() => setGroupOpen(false)}
				actions={
					<>
						<button
							type="button"
							className={buttonClass({ variant: 'ghost' })}
							onClick={() => setGroupOpen(false)}
						>
							Cancel
						</button>
						<button
							type="button"
							className={buttonClass()}
							disabled={groupPick.length < 1}
							onClick={async () => {
								try {
									const res = await createActivityGroupFn({
										data: { ids: [r.id, ...groupPick] }
									});
									setGroupOpen(false);
									await router.invalidate();
									await router.navigate({ to: '/groups/$id', params: { id: res.id } });
								} catch (err) {
									snack.error(errorMessage(err, 'Could not group those activities.'));
								}
							}}
						>
							Group
						</button>
					</>
				}
			>
				<p className={cn('text-muted', 'm-0')}>
					Imported GPX files stay as they are. Same calendar day is listed first.
				</p>
				<div className="grid max-h-[50vh] gap-1.5 overflow-y-auto">
					{(groupOptions ?? [])
						.filter((o) => !o.grouped)
						.slice()
						.sort((a, b) => {
							const sameA = a.date === r.date ? 0 : 1;
							const sameB = b.date === r.date ? 0 : 1;
							return sameA - sameB || b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug);
						})
						.map((opt) => {
							const on = groupPick.includes(opt.id);
							return (
								<button
									key={opt.id}
									type="button"
									className={cn(
										'flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left',
										on ? 'border-accent bg-accent/10' : 'border-line bg-transparent'
									)}
									aria-pressed={on}
									onClick={() =>
										setGroupPick((prev) =>
											prev.includes(opt.id)
												? prev.filter((id) => id !== opt.id)
												: [...prev, opt.id]
										)
									}
								>
									<span>
										<strong>{opt.date}</strong>
										<span className={cn('text-muted', 'block text-[0.82rem]')}>
											{[
												activityLabel(opt.activity_type),
												opt.start_time || null,
												opt.distance_km != null ? `${opt.distance_km} km` : null
											]
												.filter(Boolean)
												.join(' · ')}
										</span>
									</span>
									<span className="font-bold text-accent-fg">{on ? '✓' : ''}</span>
								</button>
							);
						})}
				</div>
			</Dialog>
			<FeelAiDialog
				open={feelAiOpen}
				run={r}
				gear={gear}
				gearWear={gearWear}
				onClose={() => setFeelAiOpen(false)}
			/>
			<CancelWorkoutConfirm
				slug={r.slug}
				run={r}
				open={cancelWorkoutOpen}
				onClose={() => setCancelWorkoutOpen(false)}
			/>
			{leaveGuard}
			<ConfirmDialog
				open={pendingDelete}
				title="Delete this activity?"
				description={`${r.date}${r.day ? ` · ${r.day}` : ''}. This cannot be undone.`}
				onClose={() => setPendingDelete(false)}
				onConfirm={async () => {
					await deleteRun({ data: r.id });
					await router.navigate({ to: '/timeline' });
					await router.invalidate();
				}}
			/>
		</>
	);
}

