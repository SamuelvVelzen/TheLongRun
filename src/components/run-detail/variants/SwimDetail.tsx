import { showsFeel, showsField } from '$lib/activity';
import { parseDurationSeconds } from '$lib/format';
import { cn } from '$lib/ui';
import { Link } from '@tanstack/react-router';
import { FuelTryLine } from '../../FuelParts';
import { Panel, PanelTitle, Metric, Metrics } from '../../ui';
import { FeelTile } from '../FeelTile';
import type { ActivityDetailViewProps } from '../detail-types';
import { DetailNotesPanel } from './DetailNotesPanel';
import { DetailPrimaryMetrics } from './DetailPrimaryMetrics';
import { TimedWorkoutPanel } from './TimedWorkoutPanel';

export function SwimDetail(props: ActivityDetailViewProps) {
	const {
		run: r,
		authed,
		patchRun,
		fuel,
		ritual,
		bodyRows,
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
			{!r.has_map && !inWorkout && (
				<p className={cn('text-muted', 'mb-4 text-[0.9rem]')}>
					Pool or indoor swim — distance and time from your watch; no GPS route.
				</p>
			)}
			<DetailPrimaryMetrics
				run={r}
				metric={metric}
				metricSub={metricSub}
				hrFill={hrFill}
				showElevation={false}
				showCadence={false}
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
			<DetailNotesPanel
				run={r}
				authed={authed}
				ritual={ritual}
				patchRun={patchRun}
				showWeather={showsField(r.activity_type, 'weather')}
				showSurface={showsField(r.activity_type, 'surface')}
				showGear={false}
				viewGearKind={null}
				viewGearMeta={null}
				gear={props.gear}
				gearWear={props.gearWear}
				showWantedFaster={false}
				showMainNotes
				bodyRows={bodyRows}
				showBodyScores={false}
			/>
		</>
	);
}