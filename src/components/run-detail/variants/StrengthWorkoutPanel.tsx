import { formatDuration } from '$lib/format';
import {
	formatSetDisplay,
	inferExerciseKind,
	type StrengthExercise,
	type StrengthKind,
	type StrengthSet
} from '$lib/strength';
import {
	bumpDraftKg,
	bumpDraftSet,
	bumpDraftSeconds,
	clearDraftWeight,
	draftKgAmount,
	cloneStrengthExercises,
	completeDraftSet,
	ensureWorkoutTimerBaseline,
	isDraftSetCompletable,
	markStrengthWorkoutStarted,
	newAdHocTarget,
	readStrengthWorkoutStarted,
	readWorkoutExtraTargets,
	readWorkoutSessionLog,
	readWorkoutTimerBaselineSec,
	saveWorkoutExtraTargets,
	saveWorkoutSessionLog,
	workoutRowsWithoutPlan
} from '$lib/strength-workout';
import { cn } from '$lib/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../Icon';
import { Button, Field, Panel, PanelTitle, SegmentedToggle } from '../../ui';
import { compactIconButtonClass } from '../../ui/IconButtons';

function formatElapsed(totalSec: number): string {
	return formatDuration(Math.max(0, Math.floor(totalSec)));
}

const KIND_OPTIONS: { value: StrengthKind; label: string }[] = [
	{ value: 'weighted', label: 'Weight' },
	{ value: 'reps', label: 'Reps' },
	{ value: 'time', label: 'Time' }
];

function loggedForTarget(
	sessionLog: StrengthExercise[],
	target: StrengthExercise,
	index: number
): StrengthExercise {
	const byIndex = sessionLog[index];
	if (byIndex && byIndex.name.trim().toLowerCase() === target.name.trim().toLowerCase()) {
		return byIndex;
	}
	const byName = sessionLog.find(
		(e) => e.name.trim().toLowerCase() === target.name.trim().toLowerCase()
	);
	return byName ?? { name: target.name, kind: target.kind, sets: [] };
}

export function StrengthWorkoutPanel({
	runId,
	runSlug,
	planTargets,
	existingExercises,
	existingDurationSec,
	extra,
	authed,
	patchNotes
}: {
	runId: number;
	runSlug: string;
	planTargets: StrengthExercise[];
	/** Notes already saved on the activity when workout mode opens. */
	existingExercises: StrengthExercise[];
	/** Saved activity duration (`time`) in seconds — timer counts up from here. */
	existingDurationSec: number;
	extra: string;
	authed: boolean;
	patchNotes: (
		exercises: StrengthExercise[],
		extraText: string,
		time?: string
	) => Promise<void>;
}) {
	const navigate = useNavigate();
	const [tick, setTick] = useState(() => Date.now());
	const [busy, setBusy] = useState(false);
	const seeded = useRef(false);
	const seedSnapshot = useRef(cloneStrengthExercises(existingExercises));
	const [sessionLog, setSessionLog] = useState<StrengthExercise[]>([]);
	const [extraTargets, setExtraTargets] = useState<StrengthExercise[]>([]);
	const [drafts, setDrafts] = useState<Record<number, StrengthSet | null>>({});
	const [newName, setNewName] = useState('');
	const [newKind, setNewKind] = useState<StrengthKind>('weighted');

	useEffect(() => {
		if (seeded.current) return;
		seeded.current = true;
		let log = readWorkoutSessionLog(runId);
		if (!log.length && existingExercises.length > 0) {
			log = cloneStrengthExercises(existingExercises);
			saveWorkoutSessionLog(runId, log);
		}
		setSessionLog(log);
		setExtraTargets(readWorkoutExtraTargets(runId));
	}, [runId, existingExercises]);

	useEffect(() => {
		if (!authed) return;
		ensureWorkoutTimerBaseline(runId, existingDurationSec);
		markStrengthWorkoutStarted(runId);
		const id = window.setInterval(() => setTick(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, [authed, runId, existingDurationSec]);

	const baselineSec = readWorkoutTimerBaselineSec(runId);
	const startedAtMs = readStrengthWorkoutStarted(runId);
	const sessionSec =
		startedAtMs != null ? Math.max(0, Math.floor((tick - startedAtMs) / 1000)) : 0;
	const elapsedSec = baselineSec + sessionSec;

	const targets = useMemo(() => {
		if (planTargets.length > 0) {
			return [...planTargets, ...extraTargets];
		}
		return workoutRowsWithoutPlan(seedSnapshot.current, sessionLog, extraTargets);
	}, [planTargets, extraTargets, sessionLog]);

	const rows = useMemo(() => {
		return targets.map((target, i) => ({
			target,
			logged: loggedForTarget(sessionLog, target, i)
		}));
	}, [targets, sessionLog]);

	function persistSession(next: StrengthExercise[]) {
		setSessionLog(next);
		saveWorkoutSessionLog(runId, next);
	}

	function persistExtra(next: StrengthExercise[]) {
		setExtraTargets(next);
		saveWorkoutExtraTargets(runId, next);
	}

	function exerciseIndexForTarget(target: StrengthExercise, rowIndex: number): number {
		const key = target.name.trim().toLowerCase();
		const found = sessionLog.findIndex((e) => e.name.trim().toLowerCase() === key);
		return found >= 0 ? found : rowIndex;
	}

	async function completeSet(rowIndex: number) {
		const target = targets[rowIndex];
		if (!target) return;
		const kind = inferExerciseKind(target);
		const draft = drafts[rowIndex] ?? null;
		if (!isDraftSetCompletable(draft, kind)) return;
		const exIndex = exerciseIndexForTarget(target, rowIndex);
		const next = completeDraftSet(sessionLog, target, exIndex, draft);
		persistSession(next);
		setDrafts((d) => ({ ...d, [rowIndex]: null }));
	}

	function bumpDraft(
		rowIndex: number,
		mode: 'rep' | 'kg' | 'sec',
		deltaSecOrKg: number = mode === 'kg' ? 2.5 : 5
	) {
		const target = targets[rowIndex];
		if (!target) return;
		const logged = loggedForTarget(sessionLog, target, rowIndex);
		const kind = inferExerciseKind(target);
		let nextDraft: StrengthSet;
		if (mode === 'kg') {
			nextDraft = bumpDraftKg(drafts[rowIndex] ?? null, logged, deltaSecOrKg);
		} else if (mode === 'sec' || kind === 'time') {
			nextDraft = bumpDraftSeconds(drafts[rowIndex] ?? null, target, deltaSecOrKg);
		} else {
			nextDraft = bumpDraftSet(drafts[rowIndex] ?? null, logged, kind);
		}
		setDrafts((d) => ({ ...d, [rowIndex]: nextDraft }));
	}

	function stripDraftWeight(rowIndex: number) {
		setDrafts((d) => ({ ...d, [rowIndex]: clearDraftWeight(d[rowIndex] ?? null) }));
	}

	async function finishWorkout() {
		if (!authed || busy) return;
		setBusy(true);
		try {
			const time = formatElapsed(elapsedSec);
			let next = sessionLog;
			for (const [key, draft] of Object.entries(drafts)) {
				if (!draft) continue;
				const rowIndex = Number(key);
				const target = targets[rowIndex];
				if (!target) continue;
				const kind = inferExerciseKind(target);
				if (!isDraftSetCompletable(draft, kind)) continue;
				const exIndex = exerciseIndexForTarget(target, rowIndex);
				next = completeDraftSet(next, target, exIndex, draft);
			}
			persistSession(next);
			await patchNotes(next, extra, time);
			void navigate({
				to: '/coach',
				search: { tab: 'debrief', id: String(runId) },
				replace: true
			});
		} finally {
			setBusy(false);
		}
	}

	function addExercise() {
		const ex = newAdHocTarget(newName, newKind);
		if (!ex.name) return;
		const nextExtra = [...extraTargets, ex];
		persistExtra(nextExtra);
		const nextSession = [
			...sessionLog,
			{ name: ex.name, kind: ex.kind, sets: [] as StrengthExercise['sets'] }
		];
		persistSession(nextSession);
		setNewName('');
	}

	return (
		<Panel className="mb-4">
			<div className="mb-4 flex flex-wrap items-end justify-between gap-3">
				<div>
					<PanelTitle className="m-0">Workout</PanelTitle>
					<p className="m-0 mt-1 font-display text-[1.75rem] font-bold tabular-nums text-accent-fg">
						{formatElapsed(elapsedSec)}
					</p>
					<p className="m-0 text-[0.82rem] text-muted">Session time</p>
				</div>
				{authed ? (
					<div className="flex flex-wrap gap-2">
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
					</div>
				) : null}
			</div>

			{authed ? (
				<div className="mb-4 grid gap-2">
					<Field as="label">
						<span className="text-[0.82rem] text-muted">Add exercise</span>
						<input
							placeholder="e.g. seated row"
							value={newName}
							onChange={(e) => setNewName(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === 'Enter') {
									e.preventDefault();
									addExercise();
								}
							}}
						/>
					</Field>
					<div className="flex flex-wrap items-center gap-2">
						<SegmentedToggle
							aria-label="How to log the new exercise"
							value={newKind}
							onChange={setNewKind}
							options={KIND_OPTIONS}
						/>
						<Button type="button" variant="ghost" onClick={addExercise} disabled={!newName.trim()}>
							Add
						</Button>
					</div>
				</div>
			) : null}

			{!targets.length ? (
				<p className="m-0 text-[0.9rem] text-muted">
					Add an exercise above, or use Full edit for a longer list.
				</p>
			) : (
				<div className="grid gap-3">
					{rows.map((row, i) => {
						const target = row.target;
						const kind = inferExerciseKind(target);
						const logged = row.logged;
						const done = logged.sets.length;
						const goal = planTargets[i] ? planTargets[i]!.sets.length : 0;
						const draft = drafts[i] ?? null;
						const canComplete = isDraftSetCompletable(draft, kind);
						const draftKg = draftKgAmount(draft);
						return (
							<div
								key={`${target.name}-${i}`}
								className="rounded-inset border border-line bg-inset p-3"
							>
								<div className="flex flex-wrap items-baseline justify-between gap-2">
									<span className="flex min-w-0 items-center gap-2 font-semibold">
										<Icon name="strength" size={16} className="shrink-0 text-muted" />
										<span className="min-w-0 wrap-break-word">
											{target.name || `Exercise ${i + 1}`}
										</span>
									</span>
									{goal > 0 ? (
										<span className="text-[0.82rem] text-muted">
											{done}/{goal} sets
										</span>
									) : (
										<span className="text-[0.82rem] text-muted">{done} sets</span>
									)}
								</div>
								{planTargets[i] ? (
									<p className="m-0 mt-1 text-[0.85rem] text-muted">
										Target:{' '}
										{target.sets.map((s) => formatSetDisplay(s, kind)).join(', ')}
									</p>
								) : null}
								{logged.sets.length > 0 ? (
									<p className="m-0 mt-1 text-[0.85rem]">
										Logged:{' '}
										{logged.sets.map((s) => formatSetDisplay(s, kind)).join(', ')}
									</p>
								) : null}
								{draft ? (
									<p className="m-0 mt-1 text-[0.85rem] text-accent-fg">
										Current set: {formatSetDisplay(draft, kind)}
									</p>
								) : null}
								{authed ? (
									<div className="mt-3 flex flex-wrap gap-2">
										<Button
											type="button"
											variant="ghost"
											disabled={busy || !canComplete}
											onClick={() => void completeSet(i)}
										>
											Complete set
										</Button>
										{kind === 'time' ? (
											<>
												<Button
													type="button"
													variant="ghost"
													disabled={busy}
													onClick={() => bumpDraft(i, 'sec', 5)}
												>
													+5 sec
												</Button>
												<Button
													type="button"
													variant="ghost"
													disabled={busy}
													onClick={() => bumpDraft(i, 'sec', 15)}
												>
													+15 sec
												</Button>
											</>
										) : kind === 'weighted' ? (
											<>
												<Button
													type="button"
													variant="ghost"
													disabled={busy}
													className={cn('min-w-[4.5rem]')}
													onClick={() => bumpDraft(i, 'rep')}
												>
													+1 rep
												</Button>
												<Button
													type="button"
													variant="ghost"
													disabled={busy}
													onClick={() => bumpDraft(i, 'kg', 2.5)}
												>
													+2.5 kg
												</Button>
												<Button
													type="button"
													variant="ghost"
													disabled={busy || draftKg < 2.5}
													onClick={() => bumpDraft(i, 'kg', -2.5)}
												>
													-2.5 kg
												</Button>
												{(draft?.kg ?? 0) > 0 ? (
													<Button
														type="button"
														variant="ghost"
														disabled={busy}
														className={compactIconButtonClass}
														aria-label="Clear weight"
														title="Clear weight"
														onClick={() => stripDraftWeight(i)}
													>
														<Icon name="close" size={14} />
													</Button>
												) : null}
											</>
										) : (
											<Button
												type="button"
												variant="ghost"
												disabled={busy}
												className={cn('min-w-[4.5rem]')}
												onClick={() => bumpDraft(i, 'rep')}
											>
												+1 rep
											</Button>
										)}
									</div>
								) : null}
							</div>
						);
					})}
				</div>
			)}
		</Panel>
	);
}