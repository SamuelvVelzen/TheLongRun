import {
	Button,
	ChoiceChips,
	ConfirmDialog,
	Dialog,
	EditButton,
	Field,
	FormSection,
	IconLabelButton,
	Input,
	Tag,
	errorMessage,
	useSnackbar
} from '../ui';
import { saveWeatherHome, suggestWeatherHome, verifyPlaceGeocode } from '$lib/server/functions';
import { buttonClass } from '../ui/Button';
import { fieldClass, fieldHintClass } from '../ui/Field';
import { ui } from '../ui/tokens';
import { ACTIVITY_TYPES, activityLabel, type ActivityType } from '$lib/activity';
import { cn } from '$lib/ui';
import {
	formatCityCountryLabel,
	habitualLocationsByWeekday,
	locationSourceLabel,
	normalizeDayLocations,
	PLAN_WEATHER_BUILTIN_FALLBACK,
	PLAN_WEATHER_NO_HOME_HINT,
	resolveWeekdayLocation,
	suggestHomeFromHabitRuns,
	weekSetupLocationInsights,
	type DayLocationOverride,
	type HabitRunPick,
	type WeatherPlace
} from '$lib/weekday-locations';
import {
	compactSlot,
	MAX_WEEK_SLOTS,
	normalizeDayLimits,
	slotConstraintLabel,
	weekdayIndex,
	WEEKDAYS,
	type DayLimit,
	type DayLimitKind,
	type Weekday,
	type WeekSlot,
	type WeekSlotConstraint
} from '$lib/week-mix';
import { Link } from '@tanstack/react-router';
import { forwardRef, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIcon, Icon, sportChipLabel } from '../Icon';
import { MoreMenu } from '../MoreMenu';

export type SlotRow = WeekSlot & { id: string };

let slotSeq = 0;

export function rowsFrom(pattern: WeekSlot[]): SlotRow[] {
	return pattern.map((s) => ({ ...s, id: `slot-${++slotSeq}` }));
}

export function toPattern(rows: SlotRow[]): WeekSlot[] {
	return rows.map(({ day, activity_type, constraint, notes }) =>
		compactSlot({ day, activity_type, constraint, notes })
	);
}

const DAY_OPTIONS = WEEKDAYS.map((d) => ({ value: d, label: d.slice(0, 3) }));
const SPORT_OPTIONS = ACTIVITY_TYPES.map((t) => ({
	value: t,
	label: sportChipLabel(t, activityLabel(t))
}));

type Draft = {
	id: string | null;
	day: Weekday;
	activity_type: ActivityType;
	constraint: WeekSlotConstraint;
	notes: string;
};

const CONSTRAINTS: WeekSlotConstraint[] = ['fixed', 'optional', 'preference'];

const CONSTRAINT_OPTIONS = CONSTRAINTS.map((value) => ({
	value,
	label: slotConstraintLabel(value)
}));

function constraintHint(constraint: WeekSlotConstraint): string {
	if (constraint === 'fixed') {
		return 'Life fixes this one — commute, appointment. The coach keeps the day and never drops it.';
	}
	if (constraint === 'optional') {
		return 'Pinned, but the coach may skip it if weather or recovery make it a bad idea.';
	}
	return 'A soft wish. The coach keeps it when it fits, but may move, swap, or drop it.';
}

function notesPlaceholder(constraint: WeekSlotConstraint): string {
	if (constraint === 'fixed') return "Commute — if I go slower I'll be late";
	if (constraint === 'optional') return 'Skip if raining';
	return 'Group long run if possible';
}

function emptyDraft(day: Weekday): Draft {
	return { id: null, day, activity_type: 'bike', constraint: 'fixed', notes: '' };
}

function draftFromRow(row: SlotRow): Draft {
	return {
		id: row.id,
		day: row.day,
		activity_type: row.activity_type,
		constraint: row.constraint ?? 'preference',
		notes: row.notes ?? ''
	};
}

function slotFromDraft(draft: Draft): WeekSlot {
	return compactSlot({
		day: draft.day,
		activity_type: draft.activity_type,
		constraint: draft.constraint,
		notes: draft.notes
	});
}

function sortRows(rows: SlotRow[]): SlotRow[] {
	return [...rows].sort((a, b) => {
		const d = weekdayIndex(a.day) - weekdayIndex(b.day);
		if (d !== 0) return d;
		return ACTIVITY_TYPES.indexOf(a.activity_type) - ACTIVITY_TYPES.indexOf(b.activity_type);
	});
}

type LimitDraft = {
	editing: Weekday | null;
	day: Weekday;
	kind: DayLimitKind;
	notes: string;
};

type TravelDraft = {
	day: Weekday;
	city: string;
	country: string;
};

const LIMIT_KIND_OPTIONS: { value: DayLimitKind; label: string }[] = [
	{ value: 'off', label: 'Off' },
	{ value: 'limited', label: 'Limited' }
];

function limitHint(kind: DayLimitKind): string {
	return kind === 'off'
		? 'No sessions that day. Pinned activities still happen.'
		: 'Sessions are allowed, but only within the note — a time window or a max duration.';
}

function limitPlaceholder(kind: DayLimitKind): string {
	return kind === 'off' ? "Kids' swimming" : 'Only before 8:00, max 45 min';
}

function constraintIcon(constraint: WeekSlotConstraint): 'locate' | 'skip' | 'sparkle' {
	if (constraint === 'fixed') return 'locate';
	if (constraint === 'optional') return 'skip';
	return 'sparkle';
}

function limitKindIcon(kind: DayLimitKind): 'moon' | 'warning' {
	return kind === 'off' ? 'moon' : 'warning';
}

const rowChipClass = cn(ui.choiceChip, 'min-h-9! px-2.5! py-1! text-[0.78rem]');

function RowChip({
	pressed,
	children,
	onClick,
	disabled,
	'aria-label': ariaLabel
}: {
	pressed: boolean;
	children: ReactNode;
	onClick: () => void;
	disabled?: boolean;
	'aria-label'?: string;
}) {
	return (
		<button
			type="button"
			className={rowChipClass}
			aria-pressed={pressed}
			aria-label={ariaLabel}
			disabled={disabled}
			onClick={(event) => {
				event.stopPropagation();
				onClick();
			}}
		>
			{children}
		</button>
	);
}

const staticChip = cn(ui.tag, 'min-h-9 px-2.5 py-1 text-[0.78rem] font-semibold text-fg');

const weekBlockGap = 'mt-4 grid gap-2';

const weekDayCard = 'grid gap-2 rounded-inset border border-line bg-inset/25 px-3 py-3';

const weekNestedListClass =
	'm-0 list-none overflow-hidden rounded-inset border border-line/80 bg-inset/20 divide-y divide-line/70';

const weekSubsectionLabelClass = ui.formSectionTitle;

const WeekDayListRow = forwardRef<
	HTMLLIElement,
	{
		leading: ReactNode;
		chips?: ReactNode;
		actions?: ReactNode;
		note?: string | null;
		notePlaceholder?: string;
	}
>(function WeekDayListRow({ leading, chips, actions, note, notePlaceholder }, ref) {
	return (
		<li ref={ref} className="py-2 first:pt-0 last:pb-0">
			<div className="flex items-start gap-2 min-h-8">
				<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
					{leading}
					{chips}
				</div>
				{actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
			</div>
			{note ? (
				<p className="m-0 mt-1.5 text-[0.85rem] leading-snug text-muted">{note}</p>
			) : notePlaceholder ? (
				<p className="m-0 mt-1.5 text-[0.82rem] italic text-muted/70">{notePlaceholder}</p>
			) : null}
		</li>
	);
});

function MetaChip({
	icon,
	children,
	accent,
	className
}: {
	icon?: ReactNode;
	children: ReactNode;
	accent?: boolean;
	className?: string;
}) {
	return (
		<Tag
			accent={accent}
			className={cn(
				'inline-flex min-h-9 items-center gap-1 px-2.5 py-1 text-[0.78rem] font-semibold',
				className
			)}
		>
			{icon}
			{children}
		</Tag>
	);
}

export function WeekPatternEditor({
	rows,
	onChange,
	dayLimits,
	onDayLimitsChange,
	dayLocations,
	onDayLocationsChange,
	weatherHome,
	onWeatherHomeChange,
	habitRuns,
	plannedSports,
	onPlannedSportsChange,
	disabled,
	readOnly
}: {
	rows: SlotRow[];
	onChange: (rows: SlotRow[]) => void;
	dayLimits: DayLimit[];
	onDayLimitsChange: (limits: DayLimit[]) => void;
	dayLocations: DayLocationOverride[];
	onDayLocationsChange: (locations: DayLocationOverride[]) => void;
	weatherHome: WeatherPlace | null;
	onWeatherHomeChange?: (home: WeatherPlace | null) => void;
	habitRuns: HabitRunPick[];
	plannedSports: ActivityType[];
	onPlannedSportsChange: (sports: ActivityType[]) => void;
	disabled?: boolean;
	readOnly?: boolean;
}) {
	const [draft, setDraft] = useState<Draft | null>(null);
	const [pending, setPending] = useState<SlotRow | null>(null);
	const [pendingLimitDay, setPendingLimitDay] = useState<Weekday | null>(null);
	const [flashId, setFlashId] = useState<string | null>(null);
	const [limitDraft, setLimitDraft] = useState<LimitDraft | null>(null);
	const [travelDraft, setTravelDraft] = useState<TravelDraft | null>(null);
	const [travelBusy, setTravelBusy] = useState(false);
	const [travelError, setTravelError] = useState<string | null>(null);
	const [homeOpen, setHomeOpen] = useState(false);
	const [homeCity, setHomeCity] = useState('');
	const [homeCountry, setHomeCountry] = useState('');
	const [homeBusy, setHomeBusy] = useState(false);
	const [homeSeedBusy, setHomeSeedBusy] = useState(false);
	const [homeError, setHomeError] = useState<string | null>(null);
	const [homeSuggestion, setHomeSuggestion] = useState<WeatherPlace | null>(null);
	const flashRef = useRef<HTMLLIElement | null>(null);
	const snack = useSnackbar();

	const limitByDay = new Map(dayLimits.map((l) => [l.day, l]));
	const habits = useMemo(() => habitualLocationsByWeekday(habitRuns), [habitRuns]);
	const travelByDay = new Map(normalizeDayLocations(dayLocations).map((l) => [l.day, l]));
	const suggestedHome = useMemo(() => suggestHomeFromHabitRuns(habitRuns), [habitRuns]);
	const locationInsights = useMemo(
		() =>
			weekSetupLocationInsights({
				home: weatherHome,
				habits,
				overrides: dayLocations,
				suggestedHome
			}).filter((insight) => insight.href !== '/profile'),
		[weatherHome, habits, dayLocations, suggestedHome]
	);

	function isExceptionDay(day: Weekday) {
		return (
			!!limitByDay.get(day) || rows.some((r) => r.day === day) || travelByDay.has(day)
		);
	}

	const visibleDays = WEEKDAYS.filter((d) => isExceptionDay(d));

	function openHomeModal() {
		setHomeCity(weatherHome?.city ?? suggestedHome?.city ?? '');
		setHomeCountry(weatherHome?.country ?? suggestedHome?.country ?? '');
		setHomeError(null);
		setHomeSuggestion(null);
		setHomeOpen(true);
	}

	function closeHomeModal() {
		setHomeOpen(false);
		setHomeError(null);
		setHomeBusy(false);
		setHomeSeedBusy(false);
	}

	async function loadHomeSuggestion() {
		setHomeSeedBusy(true);
		try {
			const res = await suggestWeatherHome();
			setHomeSuggestion(res.suggestion);
			if (!res.suggestion) snack.error('No runs with city and country to suggest from.');
		} catch (err) {
			snack.error(errorMessage(err, 'Could not suggest home.'));
		} finally {
			setHomeSeedBusy(false);
		}
	}

	async function saveHome() {
		if (homeBusy || readOnly) return;
		const city = homeCity.trim();
		const country = homeCountry.trim();
		if (!city || !country) {
			setHomeError('Enter both city and country.');
			return;
		}
		setHomeBusy(true);
		setHomeError(null);
		try {
			const check = await verifyPlaceGeocode({ data: { city, country } });
			if (!check.ok) {
				setHomeError(
					'No match for that city and country. Check spelling or pick a larger nearby city.'
				);
				return;
			}
			const res = await saveWeatherHome({ data: { city, country } });
			const saved = res.weatherHome ?? { city, country };
			onWeatherHomeChange?.(saved);
			snack.success('Saved default home for plan weather.');
			closeHomeModal();
		} catch (err) {
			snack.error(errorMessage(err, 'Save failed'));
		} finally {
			setHomeBusy(false);
		}
	}

	function closeTravelModal() {
		setTravelDraft(null);
		setTravelError(null);
		setTravelBusy(false);
	}

	function travelDraftForDay(day: Weekday): TravelDraft {
		const existing = travelByDay.get(day);
		return {
			day,
			city: existing?.city ?? '',
			country: existing?.country ?? ''
		};
	}

	function openTravel(day: Weekday) {
		setTravelError(null);
		setTravelDraft(travelDraftForDay(day));
	}

	function openAddTravel() {
		setTravelError(null);
		setTravelDraft(travelDraftForDay('Monday'));
	}

	function setTravelDay(day: Weekday) {
		if (!travelDraft) return;
		setTravelError(null);
		setTravelDraft(travelDraftForDay(day));
	}

	async function saveTravel() {
		if (!travelDraft || travelBusy) return;
		const city = travelDraft.city.trim();
		const country = travelDraft.country.trim();
		if (!city || !country) return;
		setTravelBusy(true);
		setTravelError(null);
		try {
			const check = await verifyPlaceGeocode({ data: { city, country } });
			if (!check.ok) {
				setTravelError(
					'No match for that city and country. Check spelling or pick a larger nearby city.'
				);
				return;
			}
			const rest = dayLocations.filter((l) => l.day !== travelDraft.day);
			onDayLocationsChange(
				[...rest, { day: travelDraft.day, city, country }].sort(
					(a, b) => weekdayIndex(a.day) - weekdayIndex(b.day)
				)
			);
			closeTravelModal();
		} catch (err) {
			snack.error(errorMessage(err, 'Could not verify that location.'));
		} finally {
			setTravelBusy(false);
		}
	}

	function clearTravel(day: Weekday) {
		onDayLocationsChange(dayLocations.filter((l) => l.day !== day));
		closeTravelModal();
	}

	useEffect(() => {
		if (!flashId || !flashRef.current) return;
		flashRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		const t = window.setTimeout(() => setFlashId(null), 400);
		return () => window.clearTimeout(t);
	}, [flashId]);

	function togglePlanned(t: ActivityType) {
		const set = new Set(plannedSports);
		if (set.has(t)) set.delete(t);
		else set.add(t);
		onPlannedSportsChange(ACTIVITY_TYPES.filter((x) => set.has(x)));
	}

	function openAdd() {
		setDraft(emptyDraft('Monday'));
	}

	function openEdit(row: SlotRow) {
		setDraft(draftFromRow(row));
	}

	function replaceRow(id: string, slot: WeekSlot) {
		onChange(rows.map((r) => (r.id === id ? { id: r.id, ...slot } : r)));
	}

	function saveDraft() {
		if (!draft) return;
		const slot = slotFromDraft(draft);
		if (draft.id) {
			replaceRow(draft.id, slot);
			setFlashId(draft.id);
		} else {
			const id = `slot-${++slotSeq}`;
			onChange([...rows, { id, ...slot }]);
			setFlashId(id);
		}
		setDraft(null);
	}

	function openAddLimit() {
		const day = WEEKDAYS.find((d) => !limitByDay.has(d)) ?? 'Monday';
		setLimitDraft({ editing: null, day, kind: 'off', notes: '' });
	}

	function openEditLimit(limit: DayLimit) {
		setLimitDraft({
			editing: limit.day,
			day: limit.day,
			kind: limit.kind,
			notes: limit.notes ?? ''
		});
	}

	function saveLimit() {
		if (!limitDraft) return;
		const rest = dayLimits.filter((l) => l.day !== limitDraft.editing && l.day !== limitDraft.day);
		onDayLimitsChange(
			normalizeDayLimits([
				...rest,
				{ day: limitDraft.day, kind: limitDraft.kind, notes: limitDraft.notes }
			])
		);
		setLimitDraft(null);
	}

	function removeLimit(day: Weekday) {
		onDayLimitsChange(dayLimits.filter((l) => l.day !== day));
	}

	const editing = draft?.id != null;
	const atCap = rows.length >= MAX_WEEK_SLOTS;
	const limitNoteMissing = limitDraft?.kind === 'limited' && !limitDraft.notes.trim();

	return (
		<div className={ui.form}>
			<FormSection >
				<section className="grid gap-1.5">
					<h5 className={weekSubsectionLabelClass}>Sports coach plans</h5>
					{readOnly && plannedSports.length === 0 ? (
						<p className="m-0 text-[0.85rem] text-muted">Only pinned activities.</p>
					) : (
						<>
							<div className={ui.choiceChips}>
								{ACTIVITY_TYPES.map((t) =>
									readOnly ? (
										plannedSports.includes(t) ? (
											<span key={t} className={cn(staticChip, ui.tagAccent)}>
												{activityLabel(t)}
											</span>
										) : null
									) : (
										<RowChip
											key={t}
											pressed={plannedSports.includes(t)}
											disabled={disabled}
											aria-label={`Coach plans ${activityLabel(t).toLowerCase()}`}
											onClick={() => togglePlanned(t)}
										>
											<ActivityIcon type={t} size={14} />
											{activityLabel(t)}
										</RowChip>
									)
								)}
							</div>
							{readOnly ? null : (
								<span className={fieldHintClass}>
									Which sports the coach may schedule besides pins. Off sports still count as load
									from history.
								</span>
							)}
						</>
					)}
				</section>
				{locationInsights.length > 0 ? (
					<ul className="m-0 grid list-none gap-2 p-0">
						{locationInsights.map((insight) => (
							<li
								key={insight.message}
								className={cn(
									'rounded-inset border px-3 py-2.5 text-[0.85rem] leading-snug',
									insight.tone === 'warn'
										? 'border-warn/35 bg-warn/8 text-warn'
										: 'border-line bg-inset/50 text-muted'
								)}
							>
								<span className={insight.tone === 'info' ? 'text-fg' : undefined}>
									{insight.message}
								</span>
								{insight.href ? (
									<>
										{' '}
										<Link
											to={insight.href}
											className="font-semibold text-accent-fg underline-offset-2 hover:underline"
										>
											{insight.linkLabel ?? 'Open'}
										</Link>
									</>
								) : null}
								{insight.day && !readOnly ? (
									<>
										{' '}
										<button
											type="button"
											className="font-semibold text-accent-fg underline-offset-2 hover:underline"
											onClick={() => openTravel(insight.day!)}
										>
											Set travel for {insight.day}
										</button>
									</>
								) : null}
							</li>
						))}
					</ul>
				) : null}
				<section className={weekBlockGap}>
					<h5 className={cn(weekSubsectionLabelClass, 'mb-0!')}>Default week</h5>
					<article className={weekDayCard}>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<p
								className={cn(
									'm-0 text-[0.9rem] font-medium',
									weatherHome ? 'text-fg' : 'text-warn'
								)}
							>
								{weatherHome
									? formatCityCountryLabel(weatherHome.city, weatherHome.country)
									: suggestedHome
										? `Suggested · ${formatCityCountryLabel(suggestedHome.city, suggestedHome.country)}`
										: PLAN_WEATHER_BUILTIN_FALLBACK}
							</p>
							{!readOnly ? (
								<IconLabelButton
									label="Set default home"
									icon={<Icon name="map" size={15} />}
									size="sm"
									className="shrink-0"
									disabled={disabled}
									onClick={openHomeModal}
								/>
							) : null}
						</div>
						<p className={cn(fieldHintClass, 'm-0')}>
							Every weekday starts here until an exception day changes pins, limits, or travel.
						</p>
					</article>
				</section>

				<section className={cn(weekBlockGap, 'gap-3')}>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<h5 className={cn(weekSubsectionLabelClass, 'mb-0!')}>Exception days</h5>
						{!readOnly ? (
							<span className="flex flex-wrap items-center justify-end gap-1">
								<IconLabelButton
									label="Add limit"
									icon={<Icon name="moon" size={16} />}
									disabled={disabled || dayLimits.length >= WEEKDAYS.length}
									onClick={openAddLimit}
								/>
								<IconLabelButton
									label="Pin activity"
									icon={<Icon name="plus" size={16} />}
									disabled={disabled || atCap}
									onClick={openAdd}
								/>
								<IconLabelButton
									label="Travel city"
									icon={<Icon name="map" size={16} />}
									disabled={disabled}
									onClick={openAddTravel}
								/>
							</span>
						) : null}
					</div>
					{visibleDays.length === 0 ? (
						<p className="m-0 text-[0.85rem] text-muted">
							None yet — add a limit, pin, or travel city and pick the day in the dialog.
						</p>
					) : (
						<div className="grid gap-3">
							{visibleDays.map((day) => {
								const limit = limitByDay.get(day);
								const dayRows = sortRows(rows.filter((r) => r.day === day));
								const offDay = limit?.kind === 'off';
								const travel = travelByDay.get(day);
								const hasRows = !!limit || dayRows.length > 0;
								return (
									<article key={day} className={weekDayCard}>
										<div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2">
											<h4 className="m-0 text-[0.92rem] font-semibold text-fg">{day}</h4>
											{travel ? (
												<div className="flex min-w-0 items-center gap-1.5">
													<span className="truncate text-[0.85rem] text-fg">
														{formatCityCountryLabel(travel.city, travel.country)}
													</span>
													<MetaChip
														accent
														className="!min-h-8 shrink-0 !px-2 !py-0.5 !text-[0.72rem]"
													>
														Travel
													</MetaChip>
													{!readOnly ? (
														<EditButton
															compact
															className="text-muted hover:text-fg"
															label={`Edit travel for ${day}`}
															disabled={disabled}
															onClick={() => openTravel(day)}
														/>
													) : null}
												</div>
											) : null}
										</div>
										{hasRows ? (
											<ul className={weekNestedListClass}>
												{limit ? (
													<WeekDayListRow
														leading={
															<span className="inline-flex items-center gap-2 font-semibold text-fg">
																<Icon name={limitKindIcon(limit.kind)} size={16} />
																Limit
															</span>
														}
														chips={
															<MetaChip>
																{limit.kind === 'off' ? 'Off' : 'Limited'}
															</MetaChip>
														}
														actions={
															readOnly ? undefined : (
																<>
																	<EditButton
																		compact
																		className="text-muted hover:text-fg"
																		label={`Edit ${day} limit`}
																		disabled={disabled}
																		onClick={() => openEditLimit(limit)}
																	/>
																	<MoreMenu
																		compact
																		label={`More for ${day} limit`}
																		items={[
																			{
																				label: 'Remove limit',
																				icon: <Icon name="close" size={16} />,
																				danger: true,
																				onClick: () => setPendingLimitDay(day)
																			}
																		]}
																	/>
																</>
															)
														}
														note={limit.notes?.trim() || null}
														notePlaceholder={
															limit.kind === 'limited' && !limit.notes?.trim()
																? 'No window set — edit to describe when training fits.'
																: undefined
														}
													/>
												) : null}
												{dayRows.map((row) => {
													const notes = row.notes?.trim();
													const constraint = row.constraint ?? 'preference';
													return (
														<WeekDayListRow
															key={row.id}
															ref={row.id === flashId ? flashRef : undefined}
															leading={
																<span className="inline-flex items-center gap-2 font-semibold text-fg">
																	<ActivityIcon type={row.activity_type} size={16} />
																	{activityLabel(row.activity_type)}
																</span>
															}
															chips={
																<MetaChip
																	icon={
																		<Icon
																			name={constraintIcon(constraint)}
																			size={12}
																		/>
																	}
																>
																	{slotConstraintLabel(constraint)}
																</MetaChip>
															}
															actions={
																readOnly ? undefined : (
																	<>
																		<EditButton
																			compact
																			className="text-muted hover:text-fg"
																			label={`Edit ${day} ${activityLabel(row.activity_type)}`}
																			disabled={disabled}
																			onClick={() => openEdit(row)}
																		/>
																		<MoreMenu
																			compact
																			label={`More for ${activityLabel(row.activity_type)}`}
																			items={[
																				{
																					label: 'Unpin',
																					icon: <Icon name="close" size={16} />,
																					danger: true,
																					onClick: () => setPending(row)
																				}
																			]}
																		/>
																	</>
																)
															}
															note={notes || null}
															notePlaceholder={
																readOnly
																	? undefined
																	: 'No note — edit to add context for the coach.'
															}
														/>
													);
												})}
											</ul>
										) : null}
										{offDay && dayRows.length > 0 ? (
											<p className={cn(fieldHintClass, 'm-0')}>
												Pinned activities still happen on an off day.
											</p>
										) : null}
									</article>
								);
							})}
						</div>
					)}
				</section>
			</FormSection>

			<Dialog
				open={draft != null}
				title={editing ? 'Edit pinned activity' : 'Pin an activity'}
				className="sm:!max-w-[32rem]"
				onClose={() => setDraft(null)}
				actions={
					<>
						<button
							className={buttonClass({ variant: 'ghost' })}
							type="button"
							onClick={() => setDraft(null)}
						>
							Cancel
						</button>
						<button className={buttonClass()} type="button" onClick={saveDraft} disabled={disabled}>
							{editing ? 'Save' : 'Add'}
						</button>
					</>
				}
			>
				{draft && (
					<div className="grid gap-4">
						<div className={fieldClass}>
							<span>Day</span>
							<ChoiceChips
								aria-label="Day"
								value={draft.day}
								options={DAY_OPTIONS}
								disabled={disabled}
								onChange={(day) => setDraft({ ...draft, day })}
							/>
						</div>
						<div className={fieldClass}>
							<span>Activity</span>
							<ChoiceChips
								aria-label="Activity"
								value={draft.activity_type}
								options={SPORT_OPTIONS}
								disabled={disabled}
								onChange={(activity_type) => setDraft({ ...draft, activity_type })}
							/>
						</div>
						<div className={fieldClass}>
							<span>For the coach</span>
							<ChoiceChips
								aria-label="How the coach may treat this activity"
								value={draft.constraint}
								options={CONSTRAINT_OPTIONS}
								disabled={disabled}
								onChange={(constraint) => setDraft({ ...draft, constraint })}
							/>
							<span className={fieldHintClass}>{constraintHint(draft.constraint)}</span>
						</div>
						<Field as="label">
							<span>Notes</span>
							<textarea
								rows={3}
								value={draft.notes}
								disabled={disabled}
								placeholder={notesPlaceholder(draft.constraint)}
								onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
							/>
							<span className={fieldHintClass}>Copied into the generate and debrief prompts.</span>
						</Field>
					</div>
				)}
			</Dialog>

			<Dialog
				open={limitDraft != null}
				title={limitDraft?.editing ? 'Edit day limit' : 'Add day limit'}
				className="sm:!max-w-[32rem]"
				onClose={() => setLimitDraft(null)}
				actions={
					<>
						<button
							className={buttonClass({ variant: 'ghost' })}
							type="button"
							onClick={() => setLimitDraft(null)}
						>
							Cancel
						</button>
						<button
							className={buttonClass()}
							type="button"
							onClick={saveLimit}
							disabled={disabled || limitNoteMissing}
						>
							{limitDraft?.editing ? 'Save' : 'Add'}
						</button>
					</>
				}
			>
				{limitDraft && (
					<div className="grid gap-4">
						<div className={fieldClass}>
							<span>Day</span>
							<div className={ui.choiceChips}>
								{DAY_OPTIONS.map((opt) => {
									const taken =
										limitByDay.has(opt.value) && opt.value !== limitDraft.editing;
									return (
										<button
											key={opt.value}
											type="button"
											className={rowChipClass}
											aria-pressed={limitDraft.day === opt.value}
											disabled={disabled || taken}
											onClick={() => setLimitDraft({ ...limitDraft, day: opt.value })}
										>
											{opt.label}
										</button>
									);
								})}
							</div>
							{limitDraft.editing == null && dayLimits.length >= WEEKDAYS.length - 1 ? (
								<span className={fieldHintClass}>
									Each day can have at most one limit. Days that already have a limit are
									disabled.
								</span>
							) : null}
						</div>
						<div className={fieldClass}>
							<span>Limit</span>
							<ChoiceChips
								aria-label="Limit"
								value={limitDraft.kind}
								options={LIMIT_KIND_OPTIONS}
								disabled={disabled}
								onChange={(kind) => setLimitDraft({ ...limitDraft, kind })}
							/>
							<span className={fieldHintClass}>{limitHint(limitDraft.kind)}</span>
						</div>
						<Field as="label">
							<span>{limitDraft.kind === 'limited' ? 'When or how much' : 'Why (optional)'}</span>
							<textarea
								rows={2}
								value={limitDraft.notes}
								disabled={disabled}
								placeholder={limitPlaceholder(limitDraft.kind)}
								onChange={(event) => setLimitDraft({ ...limitDraft, notes: event.target.value })}
							/>
							<span className={fieldHintClass}>
								{limitDraft.kind === 'limited'
									? 'Required — the coach fits any session that day inside this.'
									: 'Copied into the prompts so the coach knows why.'}
							</span>
						</Field>
					</div>
				)}
			</Dialog>

			<Dialog
				open={travelDraft != null}
				title="Travel city"
				className="sm:!max-w-[32rem]"
				onClose={closeTravelModal}
				actions={
					travelDraft ? (
						<>
							{travelByDay.has(travelDraft.day) ? (
								<Button
									variant="danger"
									type="button"
									className="mr-auto"
									disabled={disabled || travelBusy}
									onClick={() => clearTravel(travelDraft.day)}
								>
									Remove travel
								</Button>
							) : null}
							<Button variant="ghost" type="button" disabled={travelBusy} onClick={closeTravelModal}>
								Cancel
							</Button>
							<Button
								type="button"
								onClick={() => void saveTravel()}
								disabled={
									disabled ||
									travelBusy ||
									!travelDraft.city.trim() ||
									!travelDraft.country.trim()
								}
								aria-busy={travelBusy}
							>
								{travelBusy ? 'Checking…' : 'Save'}
							</Button>
						</>
					) : null
				}
			>
				{travelDraft ? (
					<div className="grid gap-4">
						<div className={fieldClass}>
							<span>Day</span>
							<ChoiceChips
								aria-label="Day"
								value={travelDraft.day}
								options={DAY_OPTIONS}
								disabled={disabled || travelBusy}
								onChange={setTravelDay}
							/>
						</div>
						<p className={cn(fieldHintClass, 'm-0')}>
							Overrides logs and Profile home for weather on that weekday when you&apos;re away.
						</p>
						{(() => {
							const without = resolveWeekdayLocation(travelDraft.day, {
								overrides: dayLocations.filter((l) => l.day !== travelDraft.day),
								habits,
								home: weatherHome,
								serverFallbackLabel: !weatherHome ? PLAN_WEATHER_BUILTIN_FALLBACK : undefined
							});
							return without && without.source !== 'override' ? (
								<p className="m-0 text-[0.85rem] text-muted">
									Without travel:{' '}
									<span className="text-fg">
										{formatCityCountryLabel(without.city, without.country)} (
										{locationSourceLabel(without.source)})
									</span>
								</p>
							) : null;
						})()}
						<Field as="label">
							<span>City</span>
							<Input
								value={travelDraft.city}
								disabled={disabled || travelBusy}
								autoComplete="address-level2"
								placeholder="Ho Chi Minh City"
								onChange={(e) => {
									setTravelError(null);
									setTravelDraft({ ...travelDraft, city: e.target.value });
								}}
							/>
						</Field>
						<Field as="label">
							<span>Country</span>
							<Input
								value={travelDraft.country}
								disabled={disabled || travelBusy}
								autoComplete="country-name"
								placeholder="Vietnam"
								onChange={(e) => {
									setTravelError(null);
									setTravelDraft({ ...travelDraft, country: e.target.value });
								}}
							/>
						</Field>
						{travelError ? (
							<p className="m-0 text-[0.85rem] leading-snug text-warn" role="alert">
								{travelError}
							</p>
						) : null}
					</div>
				) : null}
			</Dialog>

			<Dialog
				open={homeOpen}
				title="Set default home"
				className="sm:!max-w-[32rem]"
				onClose={closeHomeModal}
				actions={
					<>
						<Button variant="ghost" type="button" disabled={homeBusy} onClick={closeHomeModal}>
							Cancel
						</Button>
						<Button
							type="button"
							disabled={disabled || homeBusy || readOnly}
							aria-busy={homeBusy}
							onClick={() => void saveHome()}
						>
							{homeBusy ? 'Checking…' : 'Save'}
						</Button>
					</>
				}
			>
				<div className="grid gap-4">
					<p className={cn(fieldHintClass, 'm-0')}>
						Used for plan forecasts on days without a log habit or travel override. Same as Profile
						home.
					</p>
					{!weatherHome && !readOnly ? (
						<p className="m-0 text-[0.85rem] leading-snug text-warn">{PLAN_WEATHER_NO_HOME_HINT}</p>
					) : null}
					<Field as="label">
						<span>City</span>
						<Input
							value={homeCity}
							disabled={disabled || homeBusy || readOnly}
							autoComplete="address-level2"
							placeholder="Harderwijk"
							onChange={(e) => {
								setHomeError(null);
								setHomeCity(e.target.value);
							}}
						/>
					</Field>
					<Field as="label">
						<span>Country</span>
						<Input
							value={homeCountry}
							disabled={disabled || homeBusy || readOnly}
							autoComplete="country-name"
							placeholder="Netherlands"
							onChange={(e) => {
								setHomeError(null);
								setHomeCountry(e.target.value);
							}}
						/>
					</Field>
					{homeSuggestion ? (
						<p className="m-0 text-[0.88rem] text-muted">
							From your runs: {formatCityCountryLabel(homeSuggestion.city, homeSuggestion.country)}{' '}
							<Button
								type="button"
								variant="ghost"
								className="min-h-9 px-2 text-[0.82rem] inline-flex"
								disabled={homeBusy}
								onClick={() => {
									setHomeCity(homeSuggestion.city);
									setHomeCountry(homeSuggestion.country);
									setHomeSuggestion(null);
								}}
							>
								Use this
							</Button>
						</p>
					) : null}
					{homeError ? (
						<p className="m-0 text-[0.85rem] leading-snug text-warn" role="alert">
							{homeError}
						</p>
					) : null}
					{!readOnly ? (
						<Button
							type="button"
							variant="ghost"
							className="justify-self-start min-h-9 px-2 text-[0.82rem]"
							disabled={disabled || homeSeedBusy || homeBusy}
							onClick={() => void loadHomeSuggestion()}
						>
							{homeSeedBusy ? 'Loading…' : 'Suggest from recent runs'}
						</Button>
					) : null}
				</div>
			</Dialog>

			<ConfirmDialog
				open={pending != null}
				title="Unpin this activity?"
				description={
					pending
						? `${pending.day} ${activityLabel(pending.activity_type).toLowerCase()} comes off your draft week setup. Your saved default week does not change until you choose Save as my default week.`
						: null
				}
				confirmLabel="Unpin"
				cancelLabel="Keep"
				onClose={() => setPending(null)}
				onConfirm={() => {
					if (!pending) return;
					onChange(rows.filter((r) => r.id !== pending.id));
					setPending(null);
				}}
			/>

			<ConfirmDialog
				open={pendingLimitDay != null}
				title="Remove this day limit?"
				description={
					pendingLimitDay
						? `${pendingLimitDay} goes back to a normal training day in your draft week setup.`
						: null
				}
				confirmLabel="Remove"
				cancelLabel="Keep"
				onClose={() => setPendingLimitDay(null)}
				onConfirm={() => {
					if (!pendingLimitDay) return;
					removeLimit(pendingLimitDay);
					setPendingLimitDay(null);
				}}
			/>
		</div>
	);
}
