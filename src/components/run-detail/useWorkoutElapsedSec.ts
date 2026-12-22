import {
	ensureWorkoutTimerBaseline,
	markWorkoutStarted,
	elapsedWorkoutSec
} from '$lib/activity-workout-timer';
import { useEffect, useState } from 'react';

/** Live elapsed seconds for an in-progress timed workout. */
export function useWorkoutElapsedSec(
	runId: number,
	existingDurationSec: number,
	authed: boolean
): number {
	const [tick, setTick] = useState(() => Date.now());

	useEffect(() => {
		if (!authed) return;
		ensureWorkoutTimerBaseline(runId, existingDurationSec);
		markWorkoutStarted(runId);
		const id = window.setInterval(() => setTick(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, [authed, runId, existingDurationSec]);

	return elapsedWorkoutSec(runId, tick);
}