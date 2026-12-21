import {
	Actions,
	Button,
	ConfirmDialog,
	EmptyState,
	IconLabelButton,
	IconLabelLink,
	MapBadge,
	PageHero,
	Panel,
	RunTitle,
	SectionTitle,
	errorMessage,
	filterSummary,
	useSnackbar
} from '../ui';
import { buttonClass } from '../ui/Button';
import {
	activityLabel,
	activityPlural,
	activityTally,
	hasContext,
	metricText,
	normalizeActivityType,
	showsField
} from '$lib/activity';
import { saveExportedFile, shareOrDownload } from '$lib/activity-export';
import { AuthGate, useAuthed } from '$lib/auth';
import {
	buildBestEffortBoard,
	highlightsForActivity,
	supportsBestEfforts
} from '$lib/best-efforts';
import { filterRunsByRange, isoDateLocal, parseDateRange, type RangeKind } from '$lib/date-range';
import {
	collapseRuns,
	effortOwnersForBoard,
	groupedSessionTitle,
	groupHighlights,
	groupTypeCaption,
	type TimelineItem
} from '$lib/group';
import {
	createActivityGroupFn,
	deleteRun,
	deleteRunsFn,
	exportActivitiesFn,
	getTimelineRuns
} from '$lib/server/functions';
import { formatTimelineClipboard } from '$lib/timeline-copy';
import { appHead } from '$lib/title';
import type { ActivityGroupInfo, RunWithMap } from '$lib/types';
import { cn } from '$lib/ui';
import { createFileRoute, Link, useRouter, getRouteApi  } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ActivityFilters, activityFilterEmptyMessage } from '../ActivityFilters';
import { BestEffortBadges, BestEffortBoard } from '../BestEffortBadges';
import { type RangeSearch } from '../DateRangeFilter';
import { DeferredData } from '../DeferredData';
import { EditButton, TrashIcon } from '../DeleteButton';
import { MoreMenu } from '../MoreMenu';
import { FeelBadge } from '../FeelBadge';
import { ActivityTag, Icon } from '../Icon';
import { matchesFeelFilter } from '$lib/feel';
import { gearKindsForSport, runsMatchingSport } from '$lib/activity-filter-scope';
import { gearFilterOptions, matchesGearFilter } from '$lib/gear-filter';
import type { GearContext } from '$lib/gear';
import { matchesMapFilter } from '../MapFilter';
import { matchesSessionFilter } from '../SessionFilter';
import { GroupSessionActions } from '../groups/GroupSessionActions';
import {
	matchesSportFilter,
	selectedSports,
	sportIsAll
} from '../SportFilter';

const timelineRoute = getRouteApi('/timeline');

function monthKey(date: string) {
	return date.slice(0, 7) || 'unknown';
}

function monthLabel(key: string) {
	if (!/^\d{4}-\d{2}$/.test(key)) return key;
	const d = new Date(`${key}-01T00:00:00`);
	return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

function itemDate(item: TimelineItem) {
	return item.kind === 'run' ? item.run.date : item.stats.date;
}

function itemKm(item: TimelineItem) {
	return item.kind === 'run' ? (item.run.distance_km ?? 0) : (item.stats.distance_km ?? 0);
}

function groupItems(items: TimelineItem[]) {
	const groupsMap = new Map<string, TimelineItem[]>();
	for (const item of items) {
		const key = monthKey(itemDate(item));
		const list = groupsMap.get(key) ?? [];
		list.push(item);
		groupsMap.set(key, list);
	}
	return [...groupsMap.entries()].map(([key, rows]) => ({
		key,
		label: monthLabel(key),
		items: rows,
		totalKm: Math.round(rows.reduce((acc, item) => acc + itemKm(item), 0) * 10) / 10
	}));
}

function MapPin() {
	return (
		<MapBadge title="Route map available" aria-label="Has route map">
			<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
				<path
					fill="currentColor"
					d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"
				/>
			</svg>
		</MapBadge>
	);
}

function SelectCheck({ on }: { on: boolean }) {
	return (
		<span
			className={cn(
				'relative z-1 mt-3 inline-flex size-11 items-center justify-center',
				on ? 'text-accent-ink' : 'text-muted'
			)}
		>
			<span
				className={cn(
					'inline-flex size-6 items-center justify-center rounded-[6px] border',
					on ? 'border-accent bg-accent' : 'border-line bg-canvas'
				)}
			>
				{on ? <Icon name="check" size={14} /> : null}
			</span>
		</span>
	);
}

const railClass =
	"relative flex justify-center before:pointer-events-none before:content-[''] before:absolute before:top-0 before:-bottom-[0.35rem] before:w-0.5 before:bg-accent/22 group-last:before:bottom-1/2";
const idleRow =
	'group grid grid-cols-[1.4rem_1fr] gap-[0.85rem] items-stretch animate-rise max-sm:grid-cols-[1rem_1fr] max-sm:gap-[0.65rem]';
const selectRow =
	'group grid w-full grid-cols-[2.75rem_1fr] gap-[0.65rem] items-stretch animate-rise text-left text-inherit cursor-pointer max-sm:grid-cols-[2.5rem_1fr] max-sm:gap-[0.5rem]';

function TimelineMore({
	canGroup,
	onGroup,
	onExport,
	onDelete
}: {
	canGroup: boolean;
	onGroup: () => void;
	onExport: () => void;
	onDelete: () => void;
}) {
	return (
		<MoreMenu
			items={[
				{
					label: 'Group',
					icon: <Icon name="grid" size={16} />,
					onClick: onGroup,
					disabled: !canGroup
				},
				{
					label: 'Export',
					icon: <Icon name="download" size={16} />,
					onClick: onExport
				},
				{
					label: 'Delete',
					icon: <TrashIcon className="size-4" />,
					onClick: onDelete,
					danger: true
				}
			]}
		/>
	);
}

function RunCardBody({
	run,
	highlights
}: {
	run: RunWithMap;
	highlights: ReturnType<typeof highlightsForActivity>;
}) {
	return (
		<>
			<div className="flex flex-wrap items-center gap-x-2 gap-y-[0.35rem]">
				<RunTitle>
					{run.date}
					{run.has_map && <MapPin />}
					{hasContext(run) && <FeelBadge />}
				</RunTitle>
				<ActivityTag type={run.activity_type} />
			</div>
			{(run.day ||
				(run.session && run.session !== 'other') ||
				run.week != null ||
				run.start_time) && (
				<p className={cn('text-muted', 'mt-[0.2rem] text-[0.82rem]')}>
					{[
						run.day || null,
						run.session && run.session !== 'other' ? run.session : null,
						run.week != null ? `W${run.week}` : null,
						run.start_time || null
					]
						.filter(Boolean)
						.join(' · ')}
				</p>
			)}
			<div className="mt-[0.4rem] flex flex-wrap gap-x-[0.85rem] gap-y-[0.35rem] text-[0.9rem] text-muted">
				{showsField(run.activity_type, 'distance') && <span>{run.distance_km ?? '—'} km</span>}
				<span>{metricText(run)}</span>
				{run.avg_hr != null ? (
					<span>
						HR {run.avg_hr}
						{run.max_hr != null && `/${run.max_hr}`}
					</span>
				) : run.elev_gain != null && showsField(run.activity_type, 'elevation') ? (
					<span>↑ {run.elev_gain} m</span>
				) : run.time && normalizeActivityType(run.activity_type) !== 'strength' ? (
					<span>{run.time}</span>
				) : null}
			</div>
			<BestEffortBadges compact highlights={highlights} />
			{run.notes && (
				<p
					className={cn(
						'text-muted',
						'mt-[0.35rem] line-clamp-1 overflow-hidden max-sm:mt-[0.28rem]'
					)}
				>
					{run.notes}
				</p>
			)}
		</>
	);
}

export function TimelineBody({
	allRuns,
	groups,
	gear
}: {
	allRuns: RunWithMap[];
	groups: ActivityGroupInfo[];
	gear: GearContext;
}) {
	const search = timelineRoute.useSearch();
	const router = useRouter();
	const snack = useSnackbar();
	const authed = useAuthed();
	const [copied, setCopied] = useState(false);
	const [pending, setPending] = useState<RunWithMap | null>(null);
	const [pendingMass, setPendingMass] = useState(false);
	const [selectMode, setSelectMode] = useState<'group' | 'delete' | 'export' | null>(null);
	const [picked, setPicked] = useState<number[]>([]);
	const [exporting, setExporting] = useState(false);
	const selecting = selectMode != null;

	const sp = new URLSearchParams();
	if (search.range) sp.set('range', search.range);
	if (search.from) sp.set('from', search.from);
	if (search.to) sp.set('to', search.to);
	const range = parseDateRange(sp);
	const sport = search.sport ?? 'all';
	const session = search.session ?? 'all';
	const map = search.map ?? 'all';
	const feel = search.feel ?? 'all';
	const gearFilter = search.gear ?? 'all';
	const country = search.country ?? 'all';
	const province = search.province ?? 'all';
	const place = search.place ?? 'all';
	const availableSports = new Set(allRuns.map((r) => normalizeActivityType(r.activity_type)));

	const scoped = allRuns
		.filter((r) => matchesSportFilter(r.activity_type, sport))
		.filter((r) => matchesSessionFilter(r.session, session, sport))
		.filter((r) => matchesMapFilter(r.has_map, map, sport))
		.filter((r) => matchesFeelFilter(r, feel))
		.filter((r) => matchesGearFilter(r, gearFilter, sport))
		.filter((r) => country === 'all' || r.country === country)
		.filter((r) => province === 'all' || r.province === province)
		.filter((r) => place === 'all' || r.place === place);
	const runs = filterRunsByRange(scoped, range);
	const items = collapseRuns(runs, allRuns, groups);
	const months = groupItems(items);
	const selected = selectedSports(sport);
	const boardSport =
		!selected.includes('run') && (selected.includes('walk') || selected.includes('hike'))
			? 'walk'
			: 'run';
	const showBoard =
		sportIsAll(sport) ||
		selected.includes('run') ||
		selected.includes('walk') ||
		selected.includes('hike');
	const boardOwners = useMemo(
		() => effortOwnersForBoard(allRuns, groups, new Map(allRuns.map((r) => [r.id, r]))),
		[allRuns, groups]
	);
	const board = showBoard ? buildBestEffortBoard(boardOwners, boardSport) : [];
	const highlightsBySlug = new Map(
		allRuns
			.filter((r) => supportsBestEfforts(r.activity_type))
			.map((r) => [r.slug, highlightsForActivity(r.slug, r.activity_type, allRuns)] as const)
	);

	const totalAllTime = allRuns.length;
	const neverLogged = totalAllTime === 0;
	const filteredEmpty = totalAllTime > 0 && !months.length;
	const gearOptions = useMemo(
		() =>
			gearFilterOptions(
				runsMatchingSport(allRuns, sport),
				gear,
				gearKindsForSport(sport)
			),
		[allRuns, gear, sport]
	);
	const summary = filterSummary(
		sport,
		range,
		{ country, province, place },
		{ session, map, feel, gear: gearFilter, gearOptions }
	);

	async function copyTimeline() {
		if (!runs.length) return;
		try {
			await navigator.clipboard.writeText(
				formatTimelineClipboard(runs, {
					summary,
					sport,
					todayIso: isoDateLocal(new Date())
				})
			);
			setCopied(true);
			setTimeout(() => setCopied(false), 1800);
		} catch {
			snack.error('Could not copy — select and copy the text instead.');
		}
	}

	function togglePick(id: number) {
		setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
	}

	function toggleGroupPick(ids: number[]) {
		setPicked((prev) => {
			const allOn = ids.every((id) => prev.includes(id));
			if (allOn) return prev.filter((id) => !ids.includes(id));
			return [...new Set([...prev, ...ids])];
		});
	}

	function clearSelect() {
		setSelectMode(null);
		setPicked([]);
	}

	async function groupPicked() {
		if (picked.length < 2) return;
		try {
			const res = await createActivityGroupFn({ data: { ids: picked } });
			clearSelect();
			await router.invalidate();
			await router.navigate({ to: '/groups/$id', params: { id: res.id } });
		} catch (err) {
			snack.error(errorMessage(err, 'Could not group those activities.'));
		}
	}

	async function deletePicked() {
		if (!picked.length) return;
		try {
			await deleteRunsFn({ data: { ids: picked } });
			clearSelect();
			await router.invalidate();
		} catch (err) {
			snack.error(errorMessage(err, 'Could not delete those activities.'));
			throw err;
		}
	}

	async function exportPicked() {
		if (!picked.length || exporting) return;
		setExporting(true);
		try {
			const file = await exportActivitiesFn({ data: { ids: picked } });
			if (file.encoding === 'utf8') {
				const blob = new Blob([file.body], { type: file.mime });
				await shareOrDownload({ filename: file.filename, blob, title: file.filename });
			} else {
				saveExportedFile(file);
			}
			clearSelect();
		} catch (err) {
			snack.error(errorMessage(err, 'Could not export those activities.'));
		} finally {
			setExporting(false);
		}
	}

	return (
		<>
			<ActivityFilters
				to="/timeline"
				sport={sport}
				session={session}
				map={map}
				feel={feel}
				gear={gearFilter}
				gearContext={gear}
				range={range}
				runs={allRuns}
				country={country}
				province={province}
				place={place}
				availableSports={availableSports}
				actions={
					authed && items.length ? (
						<TimelineMore
							canGroup={items.filter((it) => it.kind === 'run').length >= 2}
							onGroup={() => setSelectMode('group')}
							onExport={() => setSelectMode('export')}
							onDelete={() => setSelectMode('delete')}
						/>
					) : null
				}
			/>

			<PageHero
				variant="quiet"
				kicker="Every session in order"
				title="Timeline"
				lead={
					authed
						? 'Add a file, open one for notes, or copy the filtered log into a chat for race-readiness and training overview.'
						: 'Open a session for the map, splits, and notes.'
				}
				hideActionsOnMobile
				actionsClassName="justify-start!"
				actions={
					<>
						{authed ? (
							<IconLabelLink
								label="Add activity"
								variant="primary"
								size="default"
								to="/import"
								icon={<Icon name="plus" size={16} />}
							/>
						) : null}
						<IconLabelLink
							label="Coach"
							size="default"
							to="/coach"
							icon={<Icon name="coach" size={16} />}
						/>
						{authed ? (
							<IconLabelButton
								label={copied ? 'Copied' : 'Copy timeline'}
								disabled={!runs.length}
								icon={<Icon name={copied ? 'check' : 'copy'} size={16} />}
								onClick={() => void copyTimeline()}
							/>
						) : null}
					</>
				}
			/>

			{authed && selecting ? (
				<p className={cn('text-muted', 'mt-[-0.35rem] mb-4')}>
					{selectMode === 'delete'
						? 'Tap activities to delete. Grouped sessions delete all their parts.'
						: selectMode === 'export'
							? 'Tap activities to export. Each GPS file stays separate — several files download as a ZIP.'
							: 'Tap activities to combine them. Already grouped sessions stay as they are.'}
				</p>
			) : null}

			{neverLogged ? (
				<EmptyState>No activities yet.</EmptyState>
			) : filteredEmpty ? (
				<EmptyState
					className="text-[0.92rem] leading-relaxed"
					action={
						<Link className={buttonClass({ variant: 'ghost' })} to="/timeline" search={{}}>
							Reset filters
						</Link>
					}
				>
					{activityFilterEmptyMessage(summary)}
				</EmptyState>
			) : (
				<div className={selecting && authed ? 'pb-24' : undefined}>
					<BestEffortBoard
						rows={board}
						caption={
							boardSport === 'walk' ? 'All-time top 3 among walks' : 'All-time top 3 among runs'
						}
					/>

					{months.map((month) => (
						<div key={month.key}>
							<SectionTitle>
								<div>
									<h2>{month.label}</h2>
									<p>{activityTally(month.items.length, sport, month.totalKm)}</p>
								</div>
							</SectionTitle>

							<div className="mb-6 grid gap-[0.35rem] max-sm:gap-[0.45rem]">
								{month.items.map((item, i) =>
									item.kind === 'group' ? (
										(selectMode === 'delete' || selectMode === 'export') && authed ? (
											<button
												key={item.group.id}
												type="button"
												className={selectRow}
												style={{ animationDelay: `${i * 35}ms` }}
												aria-pressed={item.members.every((m) => picked.includes(m.id))}
												aria-label={`Select grouped session ${item.stats.date}`}
												onClick={() => toggleGroupPick(item.members.map((m) => m.id))}
											>
												<div className={railClass}>
													<SelectCheck on={item.members.every((m) => picked.includes(m.id))} />
												</div>
												<div
													className={cn(
														'relative rounded-[14px] border p-4 px-[1.1rem] transition-[border-color,background-color,transform] duration-150 max-sm:p-[0.85rem_0.95rem]',
														item.members.every((m) => picked.includes(m.id))
															? 'border-accent bg-accent/10'
															: 'border-accent/35 bg-accent/4'
													)}
												>
													<div className="flex flex-wrap items-center gap-x-2 gap-y-[0.35rem]">
														<RunTitle>
															{groupedSessionTitle(
																item.group,
																item.members.length,
																item.stats.date
															)}
															{item.members.some((m) => m.has_map) && <MapPin />}
														</RunTitle>
														{item.stats.types.map((t) => (
															<ActivityTag key={t} type={t} />
														))}
													</div>
													<p className={cn('text-muted', 'mt-[0.2rem] text-[0.82rem]')}>
														{[
															`${item.members.length} parts`,
															item.stats.start_time || null,
															groupTypeCaption(item.stats)
														]
															.filter(Boolean)
															.join(' · ')}
													</p>
													<div className="mt-[0.4rem] flex flex-wrap gap-x-[0.85rem] gap-y-[0.35rem] text-[0.9rem] text-muted">
														{showsField(item.stats.activity_type, 'distance') && (
															<span>{item.stats.distance_km ?? '—'} km</span>
														)}
														<span>{metricText(item.stats)}</span>
														{item.stats.avg_hr != null ? (
															<span>
																HR {item.stats.avg_hr}
																{item.stats.max_hr != null && `/${item.stats.max_hr}`}
															</span>
														) : item.stats.time ? (
															<span>{item.stats.time}</span>
														) : null}
													</div>
													<BestEffortBadges
														compact
														highlights={groupHighlights(item.group, item.stats, boardOwners)}
													/>
												</div>
											</button>
										) : (
											<div
												key={item.group.id}
												className={idleRow}
												style={{ animationDelay: `${i * 35}ms` }}
											>
												<div className={railClass} aria-hidden="true">
													<span className="relative z-1 mt-5 size-[0.7rem] rounded-full bg-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_12%,transparent)]"></span>
												</div>
												<div className="relative rounded-[14px] border border-accent/35 bg-accent/4 p-4 px-[1.1rem] transition-[border-color,background-color,transform] duration-150 group-hover:-translate-y-px group-hover:border-accent/55 max-sm:p-[0.85rem_0.95rem]">
													<Link
														className="block pr-22 text-inherit"
														to="/groups/$id"
														params={{ id: item.group.id }}
													>
														<div className="flex flex-wrap items-center gap-x-2 gap-y-[0.35rem]">
															<RunTitle>
																{groupedSessionTitle(
																	item.group,
																	item.members.length,
																	item.stats.date
																)}
																{item.members.some((m) => m.has_map) && <MapPin />}
															</RunTitle>
															{item.stats.types.map((t) => (
																<ActivityTag key={t} type={t} />
															))}
														</div>
														<p className={cn('text-muted', 'mt-[0.2rem] text-[0.82rem]')}>
															{[
																`${item.members.length} parts`,
																item.stats.start_time || null,
																groupTypeCaption(item.stats)
															]
																.filter(Boolean)
																.join(' · ')}
														</p>
														<div className="mt-[0.4rem] flex flex-wrap gap-x-[0.85rem] gap-y-[0.35rem] text-[0.9rem] text-muted">
															{showsField(item.stats.activity_type, 'distance') && (
																<span>{item.stats.distance_km ?? '—'} km</span>
															)}
															<span>{metricText(item.stats)}</span>
															{item.stats.avg_hr != null ? (
																<span>
																	HR {item.stats.avg_hr}
																	{item.stats.max_hr != null && `/${item.stats.max_hr}`}
																</span>
															) : item.stats.time ? (
																<span>{item.stats.time}</span>
															) : null}
														</div>
														<BestEffortBadges
															compact
															highlights={groupHighlights(item.group, item.stats, boardOwners)}
														/>
													</Link>
													<AuthGate>
														<GroupSessionActions
															group={item.group}
															members={item.members}
															stats={item.stats}
															gear={gear}
															allRuns={allRuns}
															groups={groups}
														/>
													</AuthGate>
												</div>
											</div>
										)
									) : selecting && authed ? (
										<button
											key={item.run.slug}
											type="button"
											className={selectRow}
											style={{ animationDelay: `${i * 35}ms` }}
											aria-pressed={picked.includes(item.run.id)}
											aria-label={`Select ${item.run.date}`}
											onClick={() => togglePick(item.run.id)}
										>
											<div className={railClass}>
												<SelectCheck on={picked.includes(item.run.id)} />
											</div>
											<div
												className={cn(
													'relative rounded-[14px] border p-4 px-[1.1rem] transition-[border-color,background-color,transform] duration-150 max-sm:p-[0.85rem_0.95rem]',
													picked.includes(item.run.id)
														? 'border-accent bg-accent/10'
														: 'border-line bg-white/2'
												)}
											>
												<RunCardBody
													run={item.run}
													highlights={highlightsBySlug.get(item.run.slug) ?? []}
												/>
											</div>
										</button>
									) : (
										<div
											key={item.run.slug}
											className={idleRow}
											style={{ animationDelay: `${i * 35}ms` }}
										>
											<div className={railClass} aria-hidden="true">
												<span className="relative z-1 mt-5 size-[0.7rem] rounded-full bg-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_12%,transparent)]"></span>
											</div>
											<div className="relative rounded-[14px] border border-line bg-white/2 p-4 px-[1.1rem] transition-[border-color,background-color,transform] duration-150 group-hover:-translate-y-px group-hover:border-accent/35 group-hover:bg-accent/4 group-active:-translate-y-px group-active:border-accent/35 group-active:bg-accent/4 max-sm:p-[0.85rem_0.95rem]">
												<Link
													className="block pr-22 text-inherit"
													to="/runs/$slug"
													params={{ slug: item.run.slug }}
												>
													<RunCardBody
														run={item.run}
														highlights={highlightsBySlug.get(item.run.slug) ?? []}
													/>
												</Link>
												<AuthGate>
													<div className="absolute top-[0.65rem] right-[0.65rem] z-2 m-0 inline-flex items-center gap-1 opacity-100 group-hover:opacity-100 hover:opacity-100 sm:opacity-55">
														<EditButton
															compact
															label={`Edit ${activityLabel(item.run.activity_type).toLowerCase()} ${item.run.date}`}
															onClick={(e) => {
																e.preventDefault();
																e.stopPropagation();
																void router.navigate({
																	to: '/runs/$slug',
																	params: { slug: item.run.slug },
																	search: { edit: true }
																});
															}}
														/>
														<MoreMenu
															compact
															label={`More for ${item.run.date}`}
															items={[
																{
																	label: 'Delete',
																	icon: <TrashIcon className="size-4" />,
																	onClick: () => setPending(item.run),
																	danger: true
																}
															]}
														/>
													</div>
												</AuthGate>
											</div>
										</div>
									)
								)}
							</div>
						</div>
					))}
				</div>
			)}
			{authed && selecting ? (
				<Actions sticky>
					<Button variant="ghost" type="button" onClick={clearSelect}>
						Cancel
					</Button>
					{selectMode === 'delete' ? (
						<Button
							variant="danger"
							stickyPrimary
							type="button"
							disabled={!picked.length}
							onClick={() => setPendingMass(true)}
						>
							Delete {picked.length || ''}
						</Button>
					) : selectMode === 'export' ? (
						<Button
							stickyPrimary
							type="button"
							disabled={!picked.length || exporting}
							onClick={() => void exportPicked()}
						>
							{exporting ? 'Exporting…' : `Export ${picked.length || ''}`}
						</Button>
					) : (
						<Button
							stickyPrimary
							type="button"
							disabled={picked.length < 2}
							onClick={() => void groupPicked()}
						>
							Group {picked.length || ''}
						</Button>
					)}
				</Actions>
			) : null}
			<ConfirmDialog
				open={pending != null}
				title="Delete this activity?"
				description={
					pending
						? `${pending.date}${pending.day ? ` · ${pending.day}` : ''}. This cannot be undone.`
						: null
				}
				onClose={() => setPending(null)}
				onConfirm={async () => {
					if (!pending) return;
					await deleteRun({ data: pending.id });
					await router.invalidate();
				}}
			/>
			<ConfirmDialog
				open={pendingMass}
				title={
					picked.length === 1 ? 'Delete this activity?' : `Delete ${picked.length} activities?`
				}
				description="This cannot be undone."
				onClose={() => setPendingMass(false)}
				onConfirm={deletePicked}
			/>
		</>
	);
}

