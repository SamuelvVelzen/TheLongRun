import {
	activeWorkoutIsLive,
	ACTIVE_WORKOUT_EVENT,
	liveWorkoutImportSearch,
	readActiveWorkout,
	type ActiveWorkoutRef
} from '$lib/activity-workout-active';
import { activityLabel } from '$lib/activity';
import { useAuthed } from '$lib/auth';
import { formatDuration } from '$lib/format';
import { elapsedWorkoutSec } from '$lib/activity-workout-timer';
import { cn } from '$lib/ui';
import { Link, useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { CancelWorkoutConfirm } from './CancelWorkoutConfirm';
import { Button } from './ui';
import { buttonClass } from './ui/Button';

const bannerClass =
	'flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft/40 px-[max(1rem,env(safe-area-inset-left))] py-2 text-[0.85rem]';

export function ActiveWorkoutBanner() {
	const authed = useAuthed();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
	const liveSlug = typeof search.live === 'string' ? search.live : undefined;
	const [active, setActive] = useState<ActiveWorkoutRef | null>(null);
	const [, tick] = useState(0);
	const [cancelOpen, setCancelOpen] = useState(false);

	useEffect(() => {
		if (!authed) {
			setActive(null);
			return;
		}
		const refresh = () => setActive(readActiveWorkout());
		refresh();
		window.addEventListener(ACTIVE_WORKOUT_EVENT, refresh);
		window.addEventListener('storage', refresh);
		const id = window.setInterval(() => {
			refresh();
			tick((n) => n + 1);
		}, 1000);
		return () => {
			window.removeEventListener(ACTIVE_WORKOUT_EVENT, refresh);
			window.removeEventListener('storage', refresh);
			window.clearInterval(id);
		};
	}, [authed]);

	if (!authed || !active || !activeWorkoutIsLive(active)) return null;
	if (pathname === '/import' && liveSlug === active.slug) return null;

	const elapsed = formatDuration(elapsedWorkoutSec(active.runId));

	return (
		<>
			<CancelWorkoutConfirm
				slug={active.slug}
				open={cancelOpen}
				onClose={() => setCancelOpen(false)}
			/>
			<div data-active-workout-banner role="status" className={bannerClass}>
				<span className="size-2 shrink-0 animate-pulse rounded-full bg-accent-fg" aria-hidden="true" />
				<span className="min-w-0 flex-1">
					{activityLabel(active.activityType)} workout · {elapsed}
				</span>
				<div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
					<Link
						to="/import"
						search={liveWorkoutImportSearch(active.slug)}
						className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'max-sm:px-3')}
					>
						Resume
					</Link>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="max-sm:px-3"
						onClick={() => setCancelOpen(true)}
					>
						Cancel
					</Button>
				</div>
			</div>
		</>
	);
}