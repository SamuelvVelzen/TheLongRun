import {
	BODY_NOTE_STATUS_META,
	capitalize,
	type BodyNote,
	type BodyNoteStatus
} from '$lib/body-notes';
import { formatRevisionLine, type BodyNoteRevision } from '$lib/body-notes-history';
import type { BodyScoreChart } from '$lib/body-scores';
import { cn } from '$lib/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Sparkline } from './Sparkline';
import { StatusPill } from './ui';

export function ManageBodyNotesLink() {
	return (
		<Link className="font-semibold text-accent-fg" to="/profile">
			Manage body notes
		</Link>
	);
}

export function NoBodyNotesHint() {
	return (
		<p className={cn('text-muted', 'm-0 text-[0.9rem]')}>
			No open body notes. Add one in Profile to score it here.
		</p>
	);
}

const STATUS_TONE: Record<BodyNoteStatus, string> = {
	active: 'bg-warn/10 text-warn',
	monitoring: 'bg-accent/15 text-accent-fg',
	resolved: 'text-muted border border-line'
};

export function BodyStatusPill({ status }: { status: BodyNoteStatus }) {
	return (
		<StatusPill className={STATUS_TONE[status]}>{BODY_NOTE_STATUS_META[status].label}</StatusPill>
	);
}

export function BodyNoteScoreTrend({ chart, area }: { chart: BodyScoreChart; area: string }) {
	const navigate = useNavigate();
	const lowerBetter = chart.delta?.startsWith('↓');
	const worse = chart.delta?.startsWith('↑');

	return (
		<div className="mt-2 p-2.5 rounded-inset bg-canvas/40">
			<div className="flex items-start justify-between gap-2 mb-1">
				<span className="text-[0.78rem] font-semibold uppercase tracking-[0.05em] text-muted">
					Pain scores
				</span>
				<div className="text-right shrink-0">
					<strong className="font-display text-[1.05rem] tracking-[-0.02em]">{chart.latest}</strong>
					<span className="text-[0.72rem] text-muted ml-0.5">/10</span>
					{chart.delta ? (
						<span
							className={cn(
								'block text-[0.72rem] text-muted',
								lowerBetter && 'text-ok',
								worse && 'text-warn'
							)}
						>
							{chart.delta}
						</span>
					) : null}
				</div>
			</div>
			{chart.values.length >= 2 ? (
				<Sparkline
					values={chart.values}
					tips={chart.tips}
					label={`${area} body scores`}
					height={40}
					onPick={
						chart.slugs.some(Boolean)
							? (i) => {
									const slug = chart.slugs[i];
									if (slug) navigate({ to: '/runs/$slug', params: { slug } });
								}
							: undefined
					}
				/>
			) : (
				<p className={cn('text-muted', 'm-0 text-[0.78rem]')}>
					Last {chart.tips[0]?.display} · {chart.tips[0]?.label}
				</p>
			)}
		</div>
	);
}

export function BodyNoteChangeHistory({ revisions }: { revisions: BodyNoteRevision[] }) {
	if (!revisions.length) return null;
	return (
		<details className="mt-2">
			<summary className="cursor-pointer text-muted text-[0.82rem]">
				Changes · {revisions.length}
			</summary>
			<ul className="m-0 mt-1.5 pl-4 text-[0.82rem] text-muted list-disc space-y-1">
				{revisions.map((r) => (
					<li key={r.id}>{formatRevisionLine(r)}</li>
				))}
			</ul>
		</details>
	);
}

export function BodyNoteLine({
	note,
	tag,
	actions,
	hideUpdated,
	scoreChart,
	revisions
}: {
	note: BodyNote;
	tag?: ReactNode;
	actions?: ReactNode;
	hideUpdated?: boolean;
	scoreChart?: BodyScoreChart | null;
	revisions?: BodyNoteRevision[];
}) {
	return (
		<div className="py-2">
			<div className="flex items-center justify-between gap-2">
				<div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
					<strong className="font-display text-[1.02rem] tracking-[-0.02em]">
						{capitalize(note.area)}
					</strong>
					<BodyStatusPill status={note.status} />
					{tag}
				</div>
				{actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
			</div>
			{note.trigger || note.helps ? (
				<p className={cn('text-muted', 'm-0 mt-1 text-[0.86rem]')}>
					{[note.trigger && `Trigger: ${note.trigger}`, note.helps && `Helps: ${note.helps}`]
						.filter(Boolean)
						.join(' · ')}
				</p>
			) : null}
			{hideUpdated ? null : (
				<p className={cn('text-muted', 'm-0 mt-1 text-[0.78rem]')}>Updated {note.updated}</p>
			)}
			{scoreChart ? (
				<BodyNoteScoreTrend chart={scoreChart} area={capitalize(note.area)} />
			) : scoreChart === null ? (
				<p className={cn('text-muted', 'm-0 mt-1.5 text-[0.78rem]')}>No scores logged yet.</p>
			) : null}
			{revisions?.length ? <BodyNoteChangeHistory revisions={revisions} /> : null}
		</div>
	);
}
