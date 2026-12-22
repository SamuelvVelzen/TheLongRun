import { showsFeel } from '$lib/activity';
import { parseDurationSeconds } from '$lib/format';
import {
	exerciseTotalLabel,
	formatSetDisplay,
	formatSetTop,
	formatStrengthNotes,
	topSet
} from '$lib/strength';
import { liveWorkoutImportSearch, setActiveWorkout } from '$lib/activity-workout-active';
import { markWorkoutStarted } from '$lib/activity-workout-timer';
import { beginWorkoutSession } from '$lib/strength-workout';
import { cn } from '$lib/ui';
import { useNavigate } from '@tanstack/react-router';
import { Icon } from '../../Icon';
import { Button, Panel, PanelTitle, Metrics } from '../../ui';
import { compactIconButtonClass } from '../../ui/IconButtons';
import { FeelTile } from '../FeelTile';
import type { ActivityDetailViewProps } from '../detail-types';
import { DetailNotesPanel } from './DetailNotesPanel';
import { DetailPrimaryMetrics } from './DetailPrimaryMetrics';
import { StrengthWorkoutPanel } from './StrengthWorkoutPanel';

export function StrengthDetail(props: ActivityDetailViewProps) {
	const {
		run: r,
		authed,
		patchRun,
		ritual,
		strength,
		metric,
		metricSub,
		hrFill,
		gear,
		gearWear,
		viewGearKind,
		viewGearMeta,
		workout,
		strengthTargets,
		runSlug
	} = props;

	const navigate = useNavigate();
	const extra = strength?.extra ?? '';
	const planTargets = strengthTargets ?? [];

	function startWorkout() {
		beginWorkoutSession(
			r.id,
			strength?.exercises ?? [],
			false,
			parseDurationSeconds(r.time) ?? 0
		);
		setActiveWorkout({
			runId: r.id,
			slug: runSlug,
			activityType: r.activity_type || 'strength'
		});
		markWorkoutStarted(r.id);
		void navigate({
			to: '/import',
			search: liveWorkoutImportSearch(runSlug)
		});
	}

	async function patchStrengthNotes(
		exercises: import('$lib/strength').StrengthExercise[],
		extraText: string,
		time?: string
	) {
		await patchRun({
			notes: formatStrengthNotes(exercises, extraText),
			...(time != null ? { time } : {})
		});
	}

	return (
		<>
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
			{workout ? (
				<StrengthWorkoutPanel
					runId={r.id}
					runSlug={runSlug}
					planTargets={planTargets}
					existingExercises={strength?.exercises ?? []}
					existingDurationSec={parseDurationSeconds(r.time) ?? 0}
					extra={extra}
					authed={authed}
					patchNotes={patchStrengthNotes}
				/>
			) : null}
			{!workout && strength && strength.exercises.length > 0 && (
				<Panel className="mb-4">
					<div className="mb-[0.85rem] flex items-start justify-between gap-2">
						<div className="flex min-w-0 flex-wrap items-baseline gap-x-[0.85rem] gap-y-[0.45rem]">
							<PanelTitle>Sets</PanelTitle>
							<p className={cn('text-muted', 'text-[0.85rem]')}>weight, reps, or time</p>
						</div>
						{authed ? (
							<Button
								type="button"
								variant="ghost"
								className={compactIconButtonClass}
								aria-label="Track workout"
								title="Track workout"
								onClick={startWorkout}
							>
								<Icon name="strength" size={16} />
							</Button>
						) : null}
					</div>
					<div
						className={cn(
							'hidden gap-x-3 sm:grid',
							'grid-cols-[minmax(3.25rem,5.25rem)_minmax(0,1fr)_minmax(4.75rem,max-content)_minmax(4.25rem,max-content)]'
						)}
					>
						<div className="col-span-4 grid grid-cols-subgrid items-center border-b border-line pb-1.5">
							<span className="text-[0.72rem] tracking-[0.06em] text-muted uppercase">Exercise</span>
							<span className="text-[0.72rem] tracking-[0.06em] text-muted uppercase">Sets</span>
							<span className="text-right text-[0.72rem] tracking-[0.06em] text-muted uppercase">
								Top
							</span>
							<span className="text-right text-[0.72rem] tracking-[0.06em] text-muted uppercase">
								Total
							</span>
						</div>
						{strength.exercises.map((ex, i) => {
							const t = topSet(ex);
							const rowBorder =
								i < strength.exercises.length - 1
									? 'border-b border-[rgba(232,240,226,0.06)]'
									: '';
							return (
								<div
									className={cn(
										'col-span-4 grid grid-cols-subgrid items-center py-2.5',
										rowBorder
									)}
									key={i}
								>
									<span className="min-w-0 wrap-break-word text-[0.9rem]">{ex.name}</span>
									<span className={cn('text-muted', 'min-w-0 wrap-break-word text-[0.9rem]')}>
										{ex.sets.map((s) => formatSetDisplay(s, ex.kind)).join(', ')}
									</span>
									<span className="font-display text-right text-[0.9rem] font-bold tabular-nums text-accent-fg">
										{t ? formatSetTop(t, ex.kind) : '—'}
									</span>
									<span className="text-muted text-right text-[0.9rem] tabular-nums">
										{exerciseTotalLabel(ex)}
									</span>
								</div>
							);
						})}
					</div>
					<div className="sm:hidden">
						{strength.exercises.map((ex, i) => {
							const t = topSet(ex);
							return (
								<div
									className="border-b border-[rgba(232,240,226,0.06)] py-3 text-[0.9rem] last:border-b-0"
									key={i}
								>
									<div className="mb-1 font-semibold wrap-break-word">{ex.name}</div>
									<div className={cn('text-muted', 'mb-1.5 wrap-break-word')}>
										{ex.sets.map((s) => formatSetDisplay(s, ex.kind)).join(', ')}
									</div>
									<div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
										<span className="font-display font-bold text-accent-fg">
											<span className="mr-1.5 font-sans text-[0.72rem] font-normal tracking-wider text-muted uppercase">
												Top
											</span>
											{t ? formatSetTop(t, ex.kind) : '—'}
										</span>
										<span className="text-muted">
											<span className="mr-1.5 font-sans text-[0.72rem] tracking-wider uppercase">
												Total
											</span>
											{exerciseTotalLabel(ex)}
										</span>
									</div>
								</div>
							);
						})}
					</div>
				</Panel>
			)}
			<DetailNotesPanel
				run={r}
				authed={authed}
				ritual={ritual}
				patchRun={patchRun}
				showWeather={false}
				showSurface={false}
				showGear={false}
				viewGearKind={viewGearKind}
				viewGearMeta={viewGearMeta}
				gear={gear}
				gearWear={gearWear}
				showWantedFaster={false}
				showMainNotes={false}
				bodyRows={[]}
				showBodyScores={false}
			/>
		</>
	);
}