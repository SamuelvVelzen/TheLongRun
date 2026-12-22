import { readActiveWorkout } from '$lib/activity-workout-active';
import { deleteRun, getRunWorkoutCard } from '$lib/server/functions';
import { abandonWorkoutSession } from '$lib/strength-workout';
import { isEphemeralLiveWorkout } from '$lib/workout-cancel';
import type { RunRecord } from '$lib/types';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ConfirmDialog, errorMessage, useSnackbar } from './ui';

export function CancelWorkoutConfirm({
	slug,
	open,
	onClose,
	/** Run already loaded (live screen). */
	run: runProp,
	onCancelled
}: {
	slug: string | null;
	open: boolean;
	onClose: () => void;
	run?: RunRecord | null;
	onCancelled?: () => void;
}) {
	const router = useRouter();
	const navigate = useNavigate();
	const snack = useSnackbar();
	const [run, setRun] = useState<RunRecord | null>(runProp ?? null);

	useEffect(() => {
		if (runProp) setRun(runProp);
	}, [runProp]);

	useEffect(() => {
		if (!open || runProp || !slug) return;
		let cancelled = false;
		void getRunWorkoutCard({ data: slug }).then((row) => {
			if (!cancelled) setRun(row);
		});
		return () => {
			cancelled = true;
		};
	}, [open, slug, runProp]);

	async function confirm() {
		const active = slug ? readActiveWorkout() : null;
		const runId = run?.id ?? (active?.slug === slug ? active.runId : null);
		if (runId == null) {
			onCancelled?.();
			return;
		}

		const removeActivity = run ? isEphemeralLiveWorkout(run) : true;
		abandonWorkoutSession(runId);
		try {
			if (removeActivity) {
				await deleteRun({ data: runId });
			}
			await router.invalidate();
			onCancelled?.();
			void navigate({ to: '/import', search: { mode: 'manual' }, replace: true });
		} catch (err) {
			snack.error(errorMessage(err, 'Could not cancel workout'));
			throw err;
		}
	}

	const ephemeral = run ? isEphemeralLiveWorkout(run) : true;

	return (
		<ConfirmDialog
			open={open}
			onClose={onClose}
			title="Cancel workout?"
			description={
				ephemeral
					? 'Timer and any unsaved sets are discarded. This activity will be removed.'
					: 'Timer and unsaved sets are discarded. The activity stays in your log.'
			}
			confirmLabel="Cancel workout"
			onConfirm={confirm}
		/>
	);
}