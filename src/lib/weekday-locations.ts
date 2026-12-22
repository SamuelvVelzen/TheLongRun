import type { RunRecord } from '$lib/types';
import { WEEKDAYS, weekdayIndex, type Weekday } from '$lib/week-mix';

export type HabitRunPick = { date: string; place: string; country: string };

export type WeatherPlace = { city: string; country: string };

export type LocationSource = 'override' | 'runs' | 'home' | 'server';

export type ResolvedDayLocation = WeatherPlace & {
	source: LocationSource;
};

export type DayLocationOverride = { day: Weekday; city: string; country: string };

const HABIT_LOOKBACK_DAYS = 90;

/** Shown in Coach UI — must match server Open-Meteo horizon. */
export const FORECAST_MAX_DAYS_AHEAD = 14;

/** Short label when Profile home is unset and there is no log habit for that weekday. */
export const PLAN_WEATHER_BUILTIN_FALLBACK = 'Built-in fallback (Netherlands)';

export const PLAN_WEATHER_RESOLUTION_HINT =
	'For each day: a travel city you set beats your usual city from logs for that weekday, then Profile home.';

export const PLAN_WEATHER_NO_HOME_HINT =
	'Set Profile home so quiet weekdays have a sensible place. If home is missing and you have no logged runs on that weekday, forecasts use a built-in Netherlands location (your host can override DEFAULT_LAT / DEFAULT_LON).';

/** Coach week setup — follows “Set Profile home” link (Profile keeps {@link PLAN_WEATHER_NO_HOME_HINT}). */
export const PLAN_WEATHER_HOME_NUDGE =
	'so weekdays without travel or log habits get a real forecast city, not only the Netherlands fallback.';

function normalizePlace(raw: string): string {
	return raw.trim();
}

function placeKey(p: WeatherPlace): string {
	return `${normalizePlace(p.city).toLowerCase()}\0${normalizePlace(p.country).toLowerCase()}`;
}

/** ISO date (YYYY-MM-DD) → weekday name in local calendar semantics (UTC noon). */
export function weekdayFromIsoDate(iso: string): Weekday | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
	const d = new Date(`${iso}T12:00:00`);
	const name = d.toLocaleDateString('en-US', { weekday: 'long' });
	return WEEKDAYS.find((w) => w === name) ?? null;
}

/** Most common place+country per weekday from recent runs; ties → most recent run. */
export function habitualLocationsByWeekday(
	runs: HabitRunPick[],
	asOfIso?: string
): Partial<Record<Weekday, WeatherPlace>> {
	const cutoff = (() => {
		const base = asOfIso && /^\d{4}-\d{2}-\d{2}$/.test(asOfIso) ? `${asOfIso}T12:00:00` : undefined;
		const t = base ? Date.parse(base) : Date.now();
		return t - HABIT_LOOKBACK_DAYS * 86_400_000;
	})();
	const buckets = new Map<Weekday, { counts: Map<string, { place: WeatherPlace; count: number; latest: string }> }>();
	for (const run of runs) {
		if (!run.date || Date.parse(`${run.date}T12:00:00`) < cutoff) continue;
		const city = normalizePlace(run.place);
		const country = normalizePlace(run.country);
		if (!city || !country) continue;
		const wd = weekdayFromIsoDate(run.date);
		if (!wd) continue;
		let bucket = buckets.get(wd);
		if (!bucket) {
			bucket = { counts: new Map() };
			buckets.set(wd, bucket);
		}
		const key = placeKey({ city, country });
		const prev = bucket.counts.get(key);
		if (prev) {
			prev.count++;
			if (run.date > prev.latest) prev.latest = run.date;
		} else {
			bucket.counts.set(key, { place: { city, country }, count: 1, latest: run.date });
		}
	}
	const out: Partial<Record<Weekday, WeatherPlace>> = {};
	for (const day of WEEKDAYS) {
		const bucket = buckets.get(day);
		if (!bucket || bucket.counts.size === 0) continue;
		let best: { place: WeatherPlace; count: number; latest: string } | null = null;
		for (const entry of bucket.counts.values()) {
			if (
				!best ||
				entry.count > best.count ||
				(entry.count === best.count && entry.latest > best.latest)
			) {
				best = entry;
			}
		}
		if (best) out[day] = best.place;
	}
	return out;
}

export function normalizeDayLocations(raw: unknown): DayLocationOverride[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<Weekday>();
	const out: DayLocationOverride[] = [];
	for (const item of raw) {
		if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
		const o = item as Record<string, unknown>;
		const day = WEEKDAYS.find((d) => d === o.day || d.toLowerCase() === String(o.day ?? '').toLowerCase());
		if (!day || seen.has(day)) continue;
		const city = normalizePlace(String(o.city ?? ''));
		const country = normalizePlace(String(o.country ?? ''));
		if (!city || !country) continue;
		seen.add(day);
		out.push({ day, city, country });
	}
	return out.sort((a, b) => weekdayIndex(a.day) - weekdayIndex(b.day));
}

export function dayLocationsEqual(a: DayLocationOverride[], b: DayLocationOverride[]): boolean {
	const aa = normalizeDayLocations(a);
	const bb = normalizeDayLocations(b);
	if (aa.length !== bb.length) return false;
	return aa.every(
		(l, i) =>
			l.day === bb[i]!.day && l.city === bb[i]!.city && l.country === bb[i]!.country
	);
}

export function resolveWeekdayLocation(
	day: Weekday,
	opts: {
		overrides: DayLocationOverride[];
		habits: Partial<Record<Weekday, WeatherPlace>>;
		home: WeatherPlace | null;
		serverFallbackLabel?: string;
	}
): ResolvedDayLocation | null {
	const override = normalizeDayLocations(opts.overrides).find((o) => o.day === day);
	if (override) {
		return { city: override.city, country: override.country, source: 'override' };
	}
	const habit = opts.habits[day];
	if (habit?.city && habit?.country) {
		return { city: habit.city, country: habit.country, source: 'runs' };
	}
	if (opts.home?.city && opts.home?.country) {
		return { city: opts.home.city, country: opts.home.country, source: 'home' };
	}
	if (opts.serverFallbackLabel) {
		return {
			city: opts.serverFallbackLabel,
			country: '',
			source: 'server'
		};
	}
	return null;
}

/** Each ISO date in [startIso, endIso] inclusive. */
export function datesInRange(startIso: string, endIso: string): string[] {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso) || !/^\d{4}-\d{2}-\d{2}$/.test(endIso)) return [];
	const out: string[] = [];
	const cur = new Date(`${startIso}T12:00:00`);
	const end = new Date(`${endIso}T12:00:00`);
	while (cur <= end) {
		const y = cur.getFullYear();
		const m = String(cur.getMonth() + 1).padStart(2, '0');
		const d = String(cur.getDate()).padStart(2, '0');
		out.push(`${y}-${m}-${d}`);
		cur.setDate(cur.getDate() + 1);
	}
	return out;
}

export function resolvePlanWeekLocations(
	weekStartIso: string,
	weekEndIso: string,
	opts: Parameters<typeof resolveWeekdayLocation>[1]
): Map<string, ResolvedDayLocation> {
	const map = new Map<string, ResolvedDayLocation>();
	for (const iso of datesInRange(weekStartIso, weekEndIso)) {
		const wd = weekdayFromIsoDate(iso);
		if (!wd) continue;
		const loc = resolveWeekdayLocation(wd, opts);
		if (loc) map.set(iso, loc);
	}
	return map;
}

/** Mode of place+country across runs with both fields set (for seeding home). */
export function suggestHomeFromRuns(runs: RunRecord[]): WeatherPlace | null {
	const counts = new Map<string, { place: WeatherPlace; count: number; latest: string }>();
	for (const run of runs) {
		const city = normalizePlace(run.place);
		const country = normalizePlace(run.country);
		if (!city || !country) continue;
		const key = placeKey({ city, country });
		const prev = counts.get(key);
		if (prev) {
			prev.count++;
			if (run.date > prev.latest) prev.latest = run.date;
		} else {
			counts.set(key, { place: { city, country }, count: 1, latest: run.date });
		}
	}
	let best: { place: WeatherPlace; count: number; latest: string } | null = null;
	for (const entry of counts.values()) {
		if (
			!best ||
			entry.count > best.count ||
			(entry.count === best.count && entry.latest > best.latest)
		) {
			best = entry;
		}
	}
	return best?.place ?? null;
}

export function locationSourceLabel(source: LocationSource): string {
	switch (source) {
		case 'override':
			return 'travel you set';
		case 'runs':
			return 'from your runs';
		case 'home':
			return 'home';
		case 'server':
			return 'built-in Netherlands fallback';
	}
}

export function summarizeWeekLocations(
	weekStartIso: string,
	weekEndIso: string,
	byDate: Map<string, ResolvedDayLocation>
): string {
	if (!byDate.size) return '';
	type Seg = { from: string; to: string; label: string };
	const dates = datesInRange(weekStartIso, weekEndIso).filter((d) => byDate.has(d));
	if (!dates.length) return '';
	const segs: Seg[] = [];
	for (const iso of dates) {
		const loc = byDate.get(iso)!;
		const label = `${formatCityCountryShort(loc)} (${locationSourceLabel(loc.source)})`;
		const last = segs[segs.length - 1];
		if (last && last.label === label) {
			last.to = iso;
			continue;
		}
		segs.push({ from: iso, to: iso, label });
	}
	return segs
		.map((s) => {
			const wd = (d: string) =>
				weekdayFromIsoDate(d)?.slice(0, 3) ?? d;
			const range =
				s.from === s.to ? wd(s.from) : `${wd(s.from)}–${wd(s.to)}`;
			return `${range}: ${s.label}`;
		})
		.join('; ');
}

export function formatCityCountryLabel(city: string, country: string): string {
	const c = city.trim();
	const co = country.trim();
	if (c && co) return `${c}, ${co}`;
	return c || co;
}

function formatCityCountryShort(loc: WeatherPlace): string {
	return loc.country ? `${loc.city}, ${loc.country}` : loc.city;
}

export function placesEqual(a: WeatherPlace | null | undefined, b: WeatherPlace | null | undefined): boolean {
	if (!a?.city?.trim() || !b?.city?.trim()) return false;
	return placeKey(a) === placeKey(b);
}

export function suggestHomeFromHabitRuns(runs: HabitRunPick[]): WeatherPlace | null {
	const counts = new Map<string, { place: WeatherPlace; count: number; latest: string }>();
	for (const run of runs) {
		const city = normalizePlace(run.place);
		const country = normalizePlace(run.country);
		if (!city || !country) continue;
		const key = placeKey({ city, country });
		const prev = counts.get(key);
		if (prev) {
			prev.count++;
			if (run.date > prev.latest) prev.latest = run.date;
		} else {
			counts.set(key, { place: { city, country }, count: 1, latest: run.date });
		}
	}
	let best: { place: WeatherPlace; count: number; latest: string } | null = null;
	for (const entry of counts.values()) {
		if (
			!best ||
			entry.count > best.count ||
			(entry.count === best.count && entry.latest > best.latest)
		) {
			best = entry;
		}
	}
	return best?.place ?? null;
}

export type WeekLocationInsight = {
	tone: 'warn' | 'info';
	message: string;
	href?: string;
	linkLabel?: string;
	/** Open travel modal for this weekday (client). */
	day?: Weekday;
};

/** Nudges when logs, home, and travel overrides look inconsistent. */
export function weekSetupLocationInsights(opts: {
	home: WeatherPlace | null;
	habits: Partial<Record<Weekday, WeatherPlace>>;
	overrides: DayLocationOverride[];
	suggestedHome: WeatherPlace | null;
}): WeekLocationInsight[] {
	const out: WeekLocationInsight[] = [];
	const overrideDays = new Set(normalizeDayLocations(opts.overrides).map((o) => o.day));

	const habitPlaces = new Map<string, WeatherPlace>();
	for (const day of WEEKDAYS) {
		const h = opts.habits[day];
		if (h?.city && h?.country) habitPlaces.set(placeKey(h), h);
	}
	const distinctHabits = [...habitPlaces.values()];

	if (distinctHabits.length >= 2) {
		const labels = distinctHabits.map((p) => formatCityCountryShort(p)).join(' and ');
		out.push({
			tone: 'info',
			message: `You train in ${labels} on different weekdays — set default home for your base city, or add travel on exception days.`
		});
	} else if (opts.home) {
		for (const day of WEEKDAYS) {
			const h = opts.habits[day];
			if (!h || placesEqual(h, opts.home) || overrideDays.has(day)) continue;
			out.push({
				tone: 'info',
				message: `${day}s are usually ${formatCityCountryShort(h)} in your logs — set travel for ${day} or change Profile home.`,
				day
			});
		}
	}

	const homeKey = opts.home ? placeKey(opts.home) : null;
	const habitsNotHome = distinctHabits.filter((p) => !homeKey || placeKey(p) !== homeKey);
	if (opts.home && habitsNotHome.length === 1 && !overrideDays.size) {
		const only = habitsNotHome[0]!;
		const days = WEEKDAYS.filter((d) => {
			const h = opts.habits[d];
			return h && placeKey(h) === placeKey(only);
		});
		if (days.length >= 2) {
			out.push({
				tone: 'info',
				message: `${days.map((d) => d.slice(0, 3)).join(', ')} often use ${formatCityCountryShort(only)} — add travel on those days if that is not your default home.`
			});
		}
	}

	const seen = new Set<string>();
	return out.filter((item) => {
		const key = `${item.tone}\0${item.message}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	}).slice(0, 4);
}