import type { ActivityType } from '$lib/activity';
import {
	clonePattern,
	DEFAULT_WEEK_PATTERN,
	defaultPlannedSports,
	mixFromPattern,
	normalizeDayLimits,
	normalizePlannedSports,
	normalizeWeekMix,
	normalizeWeekPattern,
	patternFromMix,
	type DayLimit,
	type WeekMix,
	type WeekPattern,
	type WeekSetup
} from '$lib/week-mix';
import { normalizeDayLocations, type WeatherPlace } from '$lib/weekday-locations';
import { readContextFile, writeContextFile } from './context-io';

export type WeatherHome = WeatherPlace;

export type AppSettings = {
	hrMax: number | null;
	weatherHome: WeatherHome | null;
	weekPattern: WeekPattern;
	dayLimits: DayLimit[];
	dayLocations: WeekSetup['dayLocations'];
	plannedSports: ActivityType[];
	weekMix: WeekMix;
};

function normalizeWeatherHome(raw: unknown): WeatherHome | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const o = raw as Record<string, unknown>;
	const city = String(o.city ?? '').trim();
	const country = String(o.country ?? '').trim();
	if (!city || !country) return null;
	return { city, country };
}

export function weekSetupFromSettings(s: AppSettings): WeekSetup {
	return {
		pattern: s.weekPattern,
		dayLimits: s.dayLimits,
		plannedSports: s.plannedSports,
		dayLocations: s.dayLocations
	};
}

function emptySettings(): AppSettings {
	const weekPattern = clonePattern(DEFAULT_WEEK_PATTERN);
	return {
		hrMax: null,
		weatherHome: null,
		weekPattern,
		dayLimits: [],
		dayLocations: [],
		plannedSports: defaultPlannedSports(weekPattern),
		weekMix: mixFromPattern(weekPattern)
	};
}

function patternFromSettingsBlob(o: { weekPattern?: unknown; weekMix?: unknown }): WeekPattern {
	if (o.weekPattern != null) return normalizeWeekPattern(o.weekPattern);
	if (o.weekMix != null) return patternFromMix(normalizeWeekMix(o.weekMix));
	return clonePattern(DEFAULT_WEEK_PATTERN);
}

export async function loadSettings(): Promise<AppSettings> {
	const raw = await readContextFile('settings.json');
	if (!raw) return emptySettings();
	try {
		const o = JSON.parse(raw) as {
			hrMax?: unknown;
			weatherHome?: unknown;
			weekPattern?: unknown;
			weekMix?: unknown;
			dayLimits?: unknown;
			dayLocations?: unknown;
			plannedSports?: unknown;
		};
		const n = Number(o.hrMax);
		const weekPattern = patternFromSettingsBlob(o);
		return {
			hrMax: Number.isFinite(n) && n > 0 ? Math.round(n) : null,
			weatherHome: normalizeWeatherHome(o.weatherHome),
			weekPattern,
			dayLimits: normalizeDayLimits(o.dayLimits),
			dayLocations: normalizeDayLocations(o.dayLocations),
			plannedSports: normalizePlannedSports(o.plannedSports, defaultPlannedSports(weekPattern)),
			weekMix: mixFromPattern(weekPattern)
		};
	} catch {
		return emptySettings();
	}
}

async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
	const current = await loadSettings();
	const weekPattern =
		patch.weekPattern !== undefined ? normalizeWeekPattern(patch.weekPattern) : current.weekPattern;
	const next: AppSettings = {
		hrMax: patch.hrMax !== undefined ? patch.hrMax : current.hrMax,
		weatherHome:
			patch.weatherHome !== undefined
				? patch.weatherHome
					? normalizeWeatherHome(patch.weatherHome)
					: null
				: current.weatherHome,
		weekPattern,
		dayLimits:
			patch.dayLimits !== undefined ? normalizeDayLimits(patch.dayLimits) : current.dayLimits,
		dayLocations:
			patch.dayLocations !== undefined
				? normalizeDayLocations(patch.dayLocations)
				: current.dayLocations,
		plannedSports:
			patch.plannedSports !== undefined
				? normalizePlannedSports(patch.plannedSports, current.plannedSports)
				: current.plannedSports,
		weekMix: mixFromPattern(weekPattern)
	};
	await writeContextFile('settings.json', JSON.stringify(next));
	return next;
}

export async function saveHrMaxSetting(hrMax: number | null): Promise<void> {
	await saveSettings({ hrMax: hrMax != null && hrMax > 0 ? Math.round(hrMax) : null });
}

export async function saveWeekSetupSetting(setup: WeekSetup): Promise<WeekSetup> {
	const next = await saveSettings({
		weekPattern: setup.pattern,
		dayLimits: setup.dayLimits,
		dayLocations: setup.dayLocations,
		plannedSports: setup.plannedSports
	});
	return weekSetupFromSettings(next);
}

export async function saveWeatherHomeSetting(home: WeatherHome | null): Promise<WeatherHome | null> {
	const next = await saveSettings({ weatherHome: home });
	return next.weatherHome;
}
