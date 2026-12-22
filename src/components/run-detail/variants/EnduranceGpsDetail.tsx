import { showsFeel, showsField } from '$lib/activity';
import { rowsToBodyScores } from '$lib/body-scores';
import { parseDurationSeconds } from '$lib/format';
import { cn } from '$lib/ui';
import { lazy, Suspense } from 'react';
import { Link } from '@tanstack/react-router';
import { BestEffortBadges } from '../../BestEffortBadges';
import { FuelTryLine } from '../../FuelParts';
import { GpsRepair } from '../../GpsRepair';
import { SplitsPanel } from '../../SplitsPanel';
import { Metrics, Panel, PanelTitle } from '../../ui';
import { FeelTile } from '../FeelTile';
import type { ActivityDetailViewProps } from '../detail-types';
import { DetailNotesPanel } from './DetailNotesPanel';
import { DetailPrimaryMetrics } from './DetailPrimaryMetrics';
import { TimedWorkoutPanel } from './TimedWorkoutPanel';

const RouteMap = lazy(() =>
	import('../../RouteMap').then((m) => ({ default: m.RouteMap }))
);

export function EnduranceGpsDetail(props: ActivityDetailViewProps) {
	const {
		run: r,
		analytics,
		gps,
		authed,
		bodyRows,
		ritual,
		bestEfforts,
		plannedRoute,
		repairRoutes,
		gpsContextTracks,
		fuel,
		group,
		patchRun,
		onSaveHrMax,
		hrMaxManual,
		hrMaxAllTime,
		viewGearKind,
		viewGearMeta,
		gear,
		gearWear,
		routeId,
		metric,
		metricSub,
		hrFill,
		workout,
		runSlug
	} = props;

	const inWorkout = Boolean(workout);

	return (
		<>
			{inWorkout ? (
				<TimedWorkoutPanel
					runId={r.id}
					runSlug={runSlug}
					existingDurationSec={parseDurationSeconds(r.time) ?? 0}
					authed={authed}
					patchRun={patchRun}
				/>
			) : null}
			<DetailPrimaryMetrics
				run={r}
				metric={metric}
				metricSub={metricSub}
				hrFill={hrFill}
			/>
			<Metrics className="mb-5">
				{showsFeel(r.activity_type, 'effort') && (
					<FeelTile
						editable={authed}
						label="effort"
						value={r.effort}
						min={1}
						max={10}
						onSave={(v) => patchRun({ effort: v })}
					/>
				)}
				{showsFeel(r.activity_type, 'energy') && (
					<FeelTile
						editable={authed}
						label="energy"
						value={r.energy}
						min={1}
						max={10}
						onSave={(v) => patchRun({ energy: v })}
					/>
				)}
				{showsFeel(r.activity_type, 'body') &&
					bodyRows.map((row, i) => (
						<FeelTile
							key={row.note_id ?? row.area}
							editable={authed}
							label={row.area.toLowerCase()}
							value={row.score}
							min={0}
							max={10}
							onSave={(v) =>
								patchRun({
									body_scores: rowsToBodyScores(
										bodyRows.map((x, j) => (j === i ? { ...x, score: v } : x))
									)
								})
							}
						/>
					))}
				{showsFeel(r.activity_type, 'legs') && (
					<FeelTile
						editable={authed}
						label="legs"
						value={r.legs}
						min={0}
						max={10}
						onSave={(v) => patchRun({ legs: v })}
					/>
				)}
			</Metrics>

			{inWorkout ? null : (
				<>
			<GpsRepair
				runId={r.id}
				slug={r.slug}
				date={r.date}
				activityType={r.activity_type}
				gps={gps}
				plannedRoute={plannedRoute}
				repairRoutes={repairRoutes}
				contextTracks={gpsContextTracks}
				hasMap={r.has_map}
				routeId={routeId}
				authed={authed}
				groupedSessionId={group?.id}
			/>

			{r.route && routeId && (
				<Panel className="mb-4 overflow-hidden p-0">
					<div className="p-[1.1rem_1.2rem_0.6rem]">
						<PanelTitle className="m-0">Route</PanelTitle>
					</div>
					<Suspense fallback={<p className="p-4 text-sm text-muted">Loading map…</p>}>
						<RouteMap
							routeId={routeId}
							activityType={r.activity_type}
							kmMarkers={analytics?.kmMarkers ?? null}
						/>
					</Suspense>
				</Panel>
			)}

			{bestEfforts && bestEfforts.length > 0 && (
				<Panel className="mb-4">
					<div className="mb-[0.85rem] flex flex-wrap items-baseline gap-x-[0.85rem] gap-y-[0.45rem]">
						<PanelTitle>Best efforts</PanelTitle>
						<p className={cn('text-muted', 'text-[0.85rem]')}>
							Top 3 all-time for this distance
						</p>
					</div>
					<BestEffortBadges highlights={bestEfforts} />
				</Panel>
			)}

			{analytics && (analytics.splits.length || analytics.hrZones) && (
				<SplitsPanel
					analytics={analytics}
					hrMaxManual={hrMaxManual}
					hrMaxAllTime={hrMaxAllTime}
					onSaveHrMax={authed ? onSaveHrMax : undefined}
				/>
			)}

			{fuel.length > 0 && (
				<Panel className="mb-4">
					<div className="mb-[0.6rem] flex flex-wrap items-baseline gap-x-[0.85rem] gap-y-[0.45rem]">
						<PanelTitle>Fuel</PanelTitle>
						<Link to="/fuel" className={cn('text-muted', 'text-[0.85rem]')}>
							Fuel log
						</Link>
					</div>
					{fuel.map((entry) => (
						<FuelTryLine key={entry.id} entry={entry} showItem showPhase />
					))}
				</Panel>
			)}
				</>
			)}

			<DetailNotesPanel
				run={r}
				authed={authed}
				ritual={ritual}
				patchRun={patchRun}
				showWeather={showsField(r.activity_type, 'weather')}
				showSurface={showsField(r.activity_type, 'surface')}
				showGear={showsField(r.activity_type, 'gear')}
				viewGearKind={viewGearKind}
				viewGearMeta={viewGearMeta}
				gear={gear}
				gearWear={gearWear}
				showWantedFaster
				showMainNotes
				bodyRows={bodyRows}
				showBodyScores={false}
			/>
			{r.start_time && (
				<p className={cn('text-muted', '-mt-2 mb-4 text-[0.82rem]')}>Started {r.start_time}</p>
			)}
		</>
	);
}