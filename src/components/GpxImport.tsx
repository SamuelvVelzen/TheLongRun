import {
	ACTIVITY_TYPES,
	activityLabel,
	importActivityType,
	importDetectionSummary,
	type ActivityType
} from '$lib/activity';
import { parseActivityFile, type ParsedGpx } from '$lib/activity-file';
import { importGpx, previewActivityImport } from '$lib/server/functions';
import { cn } from '$lib/ui';
import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { BestEffortBadges } from './BestEffortBadges';
import { DeleteButton } from './DeleteButton';
import { ActivityTag, Icon, sportChipLabel } from './Icon';
import {
	Actions,
	Button,
	ConfirmDialog,
	Tag,
	errorMessage,
	useSnackbar
} from './ui';
import { buttonClass } from './ui/Button';
import { dropzoneClass } from './ui/Chrome';
import { ui } from './ui/tokens';

export type GpxImportResult = {
	name: string;
	status: 'ok' | 'error';
	id?: number;
	slug?: string;
	distanceKm?: number | null;
	message?: string;
	duplicate?: boolean;
	highlights?: import('$lib/best-efforts').EffortHighlight[];
};

type FilePreview = {
	detectedRaw: string;
	resolved: ActivityType;
	date: string;
	startClock: string;
	distanceKm: number | null;
	pointCount: number;
	warn?: string;
};

function previewFromParsed(parsed: ParsedGpx): { preview?: FilePreview; error?: string } {
	const warn = previewWarn(parsed);
	if (!parsed.date) {
		if (parsed.points.length >= 2) {
			return {
				error: 'Track without timestamps — looks like a planned route. Save it from Routes instead.'
			};
		}
		return { error: 'No date or time found in this file.' };
	}
	return {
		preview: {
			detectedRaw: parsed.detectedType,
			resolved: importActivityType(parsed.detectedType),
			date: parsed.date,
			startClock: parsed.startClock,
			distanceKm: parsed.distanceKm,
			pointCount: parsed.points.length,
			warn
		}
	};
}

function previewFromXml(xml: string): { preview?: FilePreview; error?: string } {
	try {
		return previewFromParsed(parseActivityFile(xml));
	} catch {
		return { error: 'Could not read this file.' };
	}
}

function isFitFile(name: string): boolean {
	return /\.fit$/i.test(name);
}

async function fileToBase64(file: File): Promise<string> {
	const bytes = new Uint8Array(await file.arrayBuffer());
	let bin = '';
	for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
	return btoa(bin);
}

function previewWarn(parsed: ParsedGpx): string | undefined {
	if (parsed.points.length < 2) {
		return 'No GPS track — you can still import duration and distance if the file has them.';
	}
	return undefined;
}

function filePreviewLine(preview: FilePreview): string {
	const parts = [preview.date];
	if (preview.startClock) parts.push(preview.startClock);
	if (preview.distanceKm != null) parts.push(`${preview.distanceKm} km`);
	parts.push(preview.pointCount >= 2 ? 'GPS track' : 'No GPS track');
	return parts.join(' · ');
}

export function GpxImport({
	onImported,
	coachAfter,
	onDirtyChange,
	compactList
}: {
	onImported?: (ok: GpxImportResult[]) => void;
	coachAfter?: boolean;
	onDirtyChange?: (dirty: boolean) => void;
	/** Tighter file cards (Coach debrief). */
	compactList?: boolean;
}) {
	const navigate = useNavigate();
	const router = useRouter();
	const snack = useSnackbar();
	const [files, setFiles] = useState<File[]>([]);
	const [previews, setPreviews] = useState<Record<string, FilePreview>>({});
	const [previewErrors, setPreviewErrors] = useState<Record<string, string>>({});
	const [perFileType, setPerFileType] = useState<Record<string, ActivityType>>({});
	const [previewing, setPreviewing] = useState(false);
	const [dragOver, setDragOver] = useState(false);
	const [busy, setBusy] = useState(false);
	const [progress, setProgress] = useState('');
	const [results, setResults] = useState<GpxImportResult[]>([]);
	const [pendingFile, setPendingFile] = useState<string | null>(null);

	useEffect(() => {
		onDirtyChange?.(files.length > 0);
	}, [files.length, onDirtyChange]);

	useEffect(() => {
		if (!files.length) {
			setPreviews({});
			setPreviewErrors({});
			return;
		}
		let cancelled = false;
		setPreviewing(true);
		void (async () => {
			const nextPreview: Record<string, FilePreview> = {};
			const nextErr: Record<string, string> = {};
			for (const f of files) {
				if (cancelled) return;
				let preview: FilePreview | undefined;
				let error: string | undefined;
				if (isFitFile(f.name)) {
					try {
						const parsed = await previewActivityImport({
							data: { fitBase64: await fileToBase64(f) }
						});
						const out = previewFromParsed(parsed);
						preview = out.preview;
						error = out.error;
					} catch {
						error = 'Could not read this FIT file.';
					}
				} else {
					const xml = await f.text();
					if (cancelled) return;
					const out = previewFromXml(xml);
					preview = out.preview;
					error = out.error;
				}
				if (preview) nextPreview[f.name] = preview;
				else if (error) nextErr[f.name] = error;
			}
			if (!cancelled) {
				setPreviews(nextPreview);
				setPreviewErrors(nextErr);
				setPreviewing(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [files]);

	function addFiles(list: FileList | null) {
		if (!list) return;
		const tracks = Array.from(list).filter((f) => /\.(gpx|tcx|fit)$/i.test(f.name));
		setFiles((prev) => {
			const names = new Set(prev.map((f) => f.name));
			return [...prev, ...tracks.filter((f) => !names.has(f.name))];
		});
	}

	function removeFile(name: string) {
		setFiles((prev) => prev.filter((f) => f.name !== name));
		setPerFileType((prev) => {
			const next = { ...prev };
			delete next[name];
			return next;
		});
	}

	function effectiveType(name: string): ActivityType {
		const picked = perFileType[name];
		if (picked) return picked;
		return previews[name]?.resolved ?? 'run';
	}

	async function runImport() {
		if (!files.length) return;
		setBusy(true);
		setResults([]);
		const out: GpxImportResult[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i]!;
			if (previewErrors[f.name]) {
				out.push({
					name: f.name,
					status: 'error',
					message: previewErrors[f.name]
				});
				continue;
			}
			setProgress(`Importing ${i + 1} / ${files.length}: ${f.name}`);
			try {
				const activityType = effectiveType(f.name);
				const res = await importGpx({
					data: isFitFile(f.name)
						? { fitBase64: await fileToBase64(f), activityType }
						: { xml: await f.text(), activityType }
				});
				out.push({
					name: f.name,
					status: 'ok',
					id: res.id,
					slug: res.slug,
					distanceKm: res.distance_km,
					duplicate: res.duplicate,
					highlights: res.highlights ?? []
				});
			} catch (err) {
				out.push({
					name: f.name,
					status: 'error',
					message: errorMessage(err, 'Import failed')
				});
			}
			setResults([...out]);
		}
		setProgress('');
		setBusy(false);
		setFiles([]);
		setPreviews({});
		setPreviewErrors({});
		setPerFileType({});
		const ok = out.filter((r) => r.status === 'ok');
		const fail = out.filter((r) => r.status === 'error');
		const continueSlug = [...ok].reverse().find((r) => r.slug)?.slug;
		const continueAction =
			coachAfter && continueSlug
				? {
						label: 'Open activity',
						onClick: () =>
							navigate({
								to: '/runs/$slug',
								params: { slug: continueSlug }
							})
					}
				: undefined;
		if (ok.length && !fail.length) {
			const one = ok[0]!;
			snack.success(
				ok.length === 1
					? `Imported ${one.name}${one.duplicate ? ' — already logged, refreshed its map' : ''}`
					: `Imported ${ok.length} files`,
				{ action: continueAction }
			);
		} else if (ok.length) {
			snack.info(`Imported ${ok.length} of ${out.length} files`, { action: continueAction });
		} else {
			snack.error(fail[0]?.message ?? 'Import failed');
		}
		if (ok.length) {
			onImported?.(ok);
			void router.invalidate();
		}
	}

	const okCount = results.filter((r) => r.status === 'ok').length;
	const lastOk = [...results].reverse().find((r) => r.status === 'ok' && r.slug);
	const hasPreviewBlockers = files.some((f) => previewErrors[f.name]);

	return (
		<>
			<label
				className={dropzoneClass(dragOver && true)}
				onDragOver={(e) => {
					e.preventDefault();
					setDragOver(true);
				}}
				onDragLeave={() => setDragOver(false)}
				onDrop={(e) => {
					e.preventDefault();
					setDragOver(false);
					addFiles(e.dataTransfer.files);
				}}
			>
				<input
					type="file"
					accept=".gpx,.tcx,.fit,application/gpx+xml,application/vnd.garmin.tcx+xml,application/octet-stream"
					multiple
					hidden
					onChange={(e) => addFiles(e.target.files)}
				/>
				<Icon name="upload" size={34} />
				<strong>Choose GPX, TCX, or FIT files</strong>
				<span className={'text-muted'}>
					From a watch app, Strava export, Komoot, etc. — multiple files OK
				</span>
				<span className={cn('text-muted', 'block text-[0.88rem]')}>
					FIT covers Strava “original” downloads (e.g. Apple Watch pool swim). TCX often keeps
					watch distance; plain GPX is usually GPS-only.
				</span>
				<span className={cn('text-muted', 'hidden [@media(hover:hover)_and_(pointer:fine)]:block')}>
					You can also drop files here
				</span>
			</label>

			{files.length > 0 && (
				<ul
					className={cn(
						'list-none m-0 grid gap-2 p-0',
						compactList ? 'mt-3' : 'mt-[0.9rem]'
					)}
				>
					{files.map((f) => {
						const preview = previews[f.name];
						const err = previewErrors[f.name];
						const chosen = perFileType[f.name] ?? preview?.resolved ?? 'run';
						return (
							<li
								key={f.name}
								className={cn(
									'list-none overflow-hidden rounded-box border border-line bg-canvas',
									compactList ? 'text-[0.88rem]' : 'text-[0.9rem]'
								)}
							>
								<div className="flex items-center gap-2 border-b border-line bg-inset/40 px-3 py-2">
									<Icon name="upload" size={16} className="shrink-0 text-muted" />
									<span className="min-w-0 flex-1 truncate font-semibold text-fg">
										{f.name}
									</span>
									<span className="shrink-0 text-[0.82rem] text-muted">
										{(f.size / 1024).toFixed(0)} KB
									</span>
									<DeleteButton
										compact
										className="text-muted hover:text-fg"
										label={`Remove ${f.name}`}
										disabled={busy}
										onClick={() => setPendingFile(f.name)}
									/>
								</div>
								<div className="grid gap-2 px-3 py-2.5">
									{previewing && !preview && !err && (
										<p className={cn('text-muted', 'm-0 text-[0.88rem]')}>Reading file…</p>
									)}
									{err && <p className={cn('text-muted', 'm-0 text-[0.88rem]')}>{err}</p>}
									{preview && (
										<>
											<p className={cn('text-muted', 'm-0 leading-snug')}>
												{filePreviewLine(preview)}
											</p>
											{chosen === preview.resolved ? (
												<p className={cn('text-muted', 'm-0 leading-snug')}>
													{importDetectionSummary(preview.detectedRaw, preview.resolved)}
												</p>
											) : (
												<p className="m-0 flex flex-wrap items-center gap-1.5 leading-snug">
													<span className="text-muted">Logs as</span>
													<ActivityTag type={chosen} />
													<span className="text-muted">
														(file looks like {activityLabel(preview.resolved)})
													</span>
												</p>
											)}
											{preview.warn && (
												<p className={cn('text-muted', 'm-0 text-[0.82rem] leading-snug')}>
													{preview.warn}
												</p>
											)}
											<div className="flex flex-wrap items-center gap-1.5 pt-0.5">
												<span className={cn('text-muted', 'text-[0.82rem]')}>Log as</span>
												{ACTIVITY_TYPES.map((t) => (
													<button
														key={t}
														type="button"
														disabled={busy}
														className={cn(
															ui.choiceChip,
															'min-h-9! px-2.5! py-1! text-[0.78rem]',
															chosen === t &&
																'bg-accent! text-accent-ink! border-accent!'
														)}
														onClick={() =>
															setPerFileType((prev) => ({ ...prev, [f.name]: t }))
														}
													>
														{sportChipLabel(t, activityLabel(t))}
													</button>
												))}
											</div>
										</>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}

			<Actions>
				<Button
					type="button"
					variant="primary"
					disabled={busy || files.length === 0 || previewing || hasPreviewBlockers}
					onClick={() => void runImport()}
				>
					{busy ? (
						progress || 'Importing…'
					) : (
						<>
							<Icon name="upload" size={16} />
							{`Import ${files.length || ''} ${files.length === 1 ? 'file' : 'files'}`.trim()}
						</>
					)}
				</Button>
			</Actions>

			{results.length > 0 && (
				<div className="mt-4">
					<h3>
						Imported {okCount} / {results.length}
					</h3>
					<ul className="list-none m-[0.85rem_0_0] p-0 grid gap-2 text-[0.92rem]">
						{results.map((r) => (
							<li
								key={r.name}
								className="flex flex-wrap items-center gap-[0.45rem] py-2 border-b border-line last:border-b-0"
							>
								<Tag accent>
									<Icon name={r.status === 'ok' ? 'check' : 'close'} size={12} />
									{r.status}
								</Tag>
								<code>{r.name}</code>
								{r.slug && (
									<>
										{' → '}
										<Link to="/runs/$slug" params={{ slug: r.slug }}>
											{r.slug}
										</Link>
									</>
								)}
								{r.distanceKm != null && <span className={'text-muted'}>({r.distanceKm} km)</span>}
								{r.duplicate && (
									<span className={'text-muted'}>— already logged, refreshed its map</span>
								)}
								{r.message && <span className={'text-muted'}>— {r.message}</span>}
								{r.highlights && r.highlights.length > 0 && (
									<BestEffortBadges highlights={r.highlights} />
								)}
							</li>
						))}
					</ul>
					{coachAfter && lastOk?.id != null && (
						<Actions className="mt-3">
							<Link
								className={buttonClass()}
								to="/coach"
								search={{ tab: 'debrief', id: String(lastOk.id) }}
							>
								Continue debrief
							</Link>
						</Actions>
					)}
				</div>
			)}
			<ConfirmDialog
				open={pendingFile != null}
				title="Remove this file?"
				description={pendingFile ? `“${pendingFile}” will be dropped from the import list.` : null}
				confirmLabel="Remove"
				onClose={() => setPendingFile(null)}
				onConfirm={() => {
					if (pendingFile) removeFile(pendingFile);
				}}
			/>
		</>
	);
}
