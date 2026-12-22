import { clearActiveWorkout } from '$lib/activity-workout-active';
import { formatDuration } from '$lib/format';
import type { UpdateRunInput } from '$lib/run-input';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Actions, Button, Panel, PanelTitle } from '../../ui';
import { useWorkoutElapsedSec } from '../useWorkoutElapsedSec';

function formatElapsed(totalSec: number): string {
	return formatDuration(Math.max(0, Math.floor(totalSec)));
}

export function TimedWorkoutPanel({
	runId,
	runSlug,
	existingDurationSec,
	authed,
	patchRun,
	onFinishNavigate,
	onCancel
}: {
	runId: number;
	runSlug: string;
	existingDurationSec: number;
	authed: boolean;
	patchRun: (partial: Partial<UpdateRunInput>) => Promise<void>;
	/** When set (e.g. import live screen), called instead of default debrief navigation. */
	onFinishNavigate?: () => void | Promise<void>;
	onCancel?: () => void;
}) {
	const navigate = useNavigate();
	const elapsedSec = useWorkoutElapsedSec(runId, existingDurationSec, authed);
	const [busy, setBusy] = useState(false);

	async function finishWorkout() {
		if (!authed || busy) return;
		setBusy(true);
		try {
			const time = formatElapsed(elapsedSec);
			await patchRun({ time });
			clearActiveWorkout();
			if (onFinishNavigate) {
				await onFinishNavigate();
				return;
			}
			void navigate({
				to: '/coach',
				search: { tab: 'debrief', id: String(runId) },
				replace: true
			});
		} finally {
			setBusy(false);
		}
	}

	return (
		<>
			<Panel className="mb-4">
				<PanelTitle className="m-0">Workout</PanelTitle>
				<p className="m-0 mt-1 font-display text-[1.75rem] font-bold tabular-nums text-accent-fg">
					{formatElapsed(elapsedSec)}
				</p>
				<p className="m-0 text-[0.82rem] text-muted">Session time</p>
			</Panel>
			{authed ? (
				<Actions sticky>
					{onCancel ? (
						<Button type="button" variant="ghost" onClick={onCancel}>
							Cancel workout
						</Button>
					) : null}
					<Button
						type="button"
						variant="ghost"
						onClick={() => {
							void navigate({
								to: '/runs/$slug',
								params: { slug: runSlug },
								search: { edit: true }
							});
						}}
					>
						Full edit
					</Button>
					<Button type="button" onClick={() => void finishWorkout()} disabled={busy} stickyPrimary>
						Finish workout
					</Button>
				</Actions>
			) : null}
		</>
	);
}