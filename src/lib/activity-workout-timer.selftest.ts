import {
	beginTimedWorkout,
	clearWorkoutTimer,
	elapsedWorkoutSec,
	ensureWorkoutTimerBaseline,
	markWorkoutStarted,
	readWorkoutStarted,
	readWorkoutTimerBaselineSec
} from '$lib/activity-workout-timer';

function assert(cond: boolean, msg: string) {
	if (!cond) {
		console.error('FAIL:', msg);
		process.exit(1);
	}
}

const store = new Map<string, string>();
const sessionStorage = {
	getItem: (k: string) => store.get(k) ?? null,
	setItem: (k: string, v: string) => {
		store.set(k, v);
	},
	removeItem: (k: string) => {
		store.delete(k);
	}
};

(globalThis as { sessionStorage?: Storage }).sessionStorage = sessionStorage as Storage;

const runId = 42;
store.clear();

ensureWorkoutTimerBaseline(runId, 120);
assert(readWorkoutTimerBaselineSec(runId) === 120, 'baseline set');
ensureWorkoutTimerBaseline(runId, 999);
assert(readWorkoutTimerBaselineSec(runId) === 120, 'baseline idempotent');

const t0 = 1_700_000_000_000;
markWorkoutStarted(runId, t0);
assert(readWorkoutStarted(runId) === t0, 'started at');

assert(elapsedWorkoutSec(runId, t0 + 15_000) === 135, 'elapsed includes baseline');

store.set(`strength-workout-timer-baseline:${runId + 1}`, '30');
store.set(`strength-workout-started:${runId + 1}`, String(t0));
assert(readWorkoutTimerBaselineSec(runId + 1) === 30, 'legacy baseline read');
assert(readWorkoutStarted(runId + 1) === t0, 'legacy started read');

beginTimedWorkout(runId + 2, 0);
assert(readWorkoutTimerBaselineSec(runId + 2) === 0, 'beginTimedWorkout baseline');

clearWorkoutTimer(runId);
assert(readWorkoutTimerBaselineSec(runId) === 0, 'cleared baseline');
assert(readWorkoutStarted(runId) === null, 'cleared started');

console.log('activity-workout-timer.selftest: ok');