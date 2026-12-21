import { showsField } from '$lib/activity';
import type { HeadlineMetric } from '$lib/activity';
import type { RunRecord } from '$lib/types';
import { Metric, Metrics } from '../../ui';

export function DetailPrimaryMetrics({
	run: r,
	metric,
	metricSub,
	hrFill,
	showElevation = true,
	showCadence = true
}: {
	run: RunRecord;
	metric: HeadlineMetric;
	metricSub: string;
	hrFill: number | null;
	showElevation?: boolean;
	showCadence?: boolean;
}) {
	return (
		<Metrics className="mb-4">
			{showsField(r.activity_type, 'distance') && (
				<Metric emph>
					<b>{r.distance_km ?? '—'}</b>
					<span>km</span>
				</Metric>
			)}
			<Metric emph>
				<b>{metric.value}</b>
				<span>{metricSub}</span>
			</Metric>
			{metric.unit !== '' && (
				<Metric emph>
					<b>{r.time || '—'}</b>
					<span>
						{r.elapsed_time && r.elapsed_time !== r.time
							? `moving · ${r.elapsed_time} elapsed`
							: 'time'}
					</span>
				</Metric>
			)}
			{r.avg_hr != null || r.max_hr != null ? (
				<Metric className="flex-[1.4_1_9rem]">
					<div className="flex items-baseline gap-1">
						<b>{r.avg_hr ?? '—'}</b>
						<span className="text-[0.95rem] text-muted">/</span>
						<strong className="font-display text-[1.05rem] text-warn">
							{r.max_hr ?? '—'}
						</strong>
					</div>
					<span>HR avg / max</span>
					{hrFill != null && (
						<div
							className="mt-[0.45rem] h-1 overflow-hidden rounded-full bg-white/8"
							aria-hidden="true"
						>
							<div
								className="h-full rounded-[inherit] bg-[linear-gradient(90deg,var(--color-accent),var(--color-warn))]"
								style={{ width: `${hrFill}%` }}
							/>
						</div>
					)}
				</Metric>
			) : (
				<Metric>
					<b>—</b>
					<span>HR</span>
				</Metric>
			)}
			{showElevation && showsField(r.activity_type, 'elevation') && (
				<Metric>
					<b>{r.elev_gain != null ? r.elev_gain : '—'}</b>
					<span>elev m</span>
				</Metric>
			)}
			{showCadence && showsField(r.activity_type, 'cadence') && (
				<Metric>
					<b>{r.cadence ?? '—'}</b>
					<span>cadence</span>
				</Metric>
			)}
			{r.calories != null && (
				<Metric>
					<b>{r.calories}</b>
					<span>kcal</span>
				</Metric>
			)}
			{r.kilojoules != null && (
				<Metric>
					<b>{r.kilojoules}</b>
					<span>kJ</span>
				</Metric>
			)}
			{r.max_speed != null && (
				<Metric>
					<b>{r.max_speed}</b>
					<span>max km/h</span>
				</Metric>
			)}
		</Metrics>
	);
}