import { z } from 'zod';

export type ActivityField =
	| 'distance'
	| 'pace'
	| 'hr'
	| 'elevation'
	| 'cadence'
	| 'gear'
	| 'surface'
	| 'weather';

export type FeelField = 'effort' | 'body' | 'legs' | 'energy' | 'wanted_faster';

export type ActivityFieldFlags = Record<ActivityField, boolean>;
export type ActivityFeelFlags = Record<FeelField, boolean>;

export type HeadlineMode = 'pace' | 'kmh' | 'strength';

export type ActivityDetailLayout = 'endurance_gps' | 'swim' | 'strength';

export type ActivityDef = {
	label: string;
	detailLayout: ActivityDetailLayout;
	/** Plural noun for lists, e.g. "runs". */
	plural: string;
	/** Singular count phrase when n === 1, e.g. "1 run". */
	countOne: string;
	mapColor: string;
	/** Thicker, more opaque track on overlay maps (run only today). */
	mapLineEmphasis: boolean;
	headlineMode: HeadlineMode;
	fields: ActivityFieldFlags;
	feel: ActivityFeelFlags;
	/** Lowercase tokens (no spaces) matched after the same normalization as imports. */
	importAliases: readonly string[];
	gpxType: string;
	tcxSport: string;
	habitPlaceholder: { before: string; after: string };
};

export const ACTIVITY_DEFS = {
	run: {
		label: 'Run',
		detailLayout: 'endurance_gps',
		plural: 'runs',
		countOne: '1 run',
		mapColor: '#c8f25a',
		mapLineEmphasis: true,
		headlineMode: 'pace',
		fields: {
			distance: true,
			pace: true,
			hr: true,
			elevation: true,
			cadence: true,
			gear: true,
			surface: true,
			weather: true
		},
		feel: {
			effort: true,
			body: true,
			legs: true,
			energy: true,
			wanted_faster: true
		},
		importAliases: [
			'run',
			'running',
			'jog',
			'jogging',
			'trailrun',
			'trailrunning',
			'treadmill',
			'track',
			'roadrun',
			'roadrunning'
		],
		gpxType: 'running',
		tcxSport: 'Running',
		habitPlaceholder: {
			before: 'Warmup stretches, walk 1000 m',
			after: 'Cooldown stretches'
		}
	},
	walk: {
		label: 'Walk',
		detailLayout: 'endurance_gps',
		plural: 'walks',
		countOne: '1 walk',
		mapColor: '#6ec8ff',
		mapLineEmphasis: false,
		headlineMode: 'pace',
		fields: {
			distance: true,
			pace: true,
			hr: true,
			elevation: true,
			cadence: false,
			gear: true,
			surface: true,
			weather: true
		},
		feel: {
			effort: true,
			body: true,
			legs: true,
			energy: true,
			wanted_faster: false
		},
		importAliases: ['walk', 'walking'],
		gpxType: 'walking',
		tcxSport: 'Walking',
		habitPlaceholder: {
			before: 'Warmup stretches',
			after: 'Cooldown stretches'
		}
	},
	hike: {
		label: 'Hike',
		detailLayout: 'endurance_gps',
		plural: 'hikes',
		countOne: '1 hike',
		mapColor: '#7dd87a',
		mapLineEmphasis: false,
		headlineMode: 'pace',
		fields: {
			distance: true,
			pace: true,
			hr: true,
			elevation: true,
			cadence: false,
			gear: true,
			surface: true,
			weather: true
		},
		feel: {
			effort: true,
			body: true,
			legs: true,
			energy: true,
			wanted_faster: false
		},
		importAliases: ['hike', 'hiking', 'trekking', 'snowshoeing'],
		gpxType: 'hiking',
		tcxSport: 'Hiking',
		habitPlaceholder: {
			before: 'Warmup stretches',
			after: 'Cooldown stretches'
		}
	},
	swim: {
		label: 'Swim',
		detailLayout: 'swim',
		plural: 'swims',
		countOne: '1 swim',
		mapColor: '#5ce1e6',
		mapLineEmphasis: false,
		headlineMode: 'pace',
		fields: {
			distance: true,
			pace: true,
			hr: true,
			elevation: false,
			cadence: false,
			gear: false,
			surface: false,
			weather: false
		},
		feel: {
			effort: true,
			body: false,
			legs: true,
			energy: true,
			wanted_faster: false
		},
		importAliases: [
			'swim',
			'swimming',
			'openwaterswim',
			'openwaterswimming',
			'lapswim',
			'lapswimming',
			'poolswim',
			'poolswimming'
		],
		gpxType: 'swimming',
		tcxSport: 'Swimming',
		habitPlaceholder: {
			before: 'Warmup laps / mobility',
			after: 'Cooldown stretch / easy swim'
		}
	},
	bike: {
		label: 'Bike',
		detailLayout: 'endurance_gps',
		plural: 'bikes',
		countOne: '1 bike',
		mapColor: '#ffb36b',
		mapLineEmphasis: false,
		headlineMode: 'kmh',
		fields: {
			distance: true,
			pace: false,
			hr: true,
			elevation: true,
			cadence: false,
			gear: true,
			surface: false,
			weather: true
		},
		feel: {
			effort: true,
			body: false,
			legs: true,
			energy: true,
			wanted_faster: false
		},
		importAliases: [
			'bike',
			'biking',
			'cycling',
			'bicycle',
			'cycle',
			'ebikeride',
			'ebike',
			'riding',
			'ride',
			'mtb',
			'mountainbike',
			'mountainbiking',
			'handcycling'
		],
		gpxType: 'cycling',
		tcxSport: 'Biking',
		habitPlaceholder: {
			before: 'Warmup spin / mobility',
			after: 'Cooldown spin / stretch'
		}
	},
	strength: {
		label: 'Strength',
		detailLayout: 'strength',
		plural: 'strength sessions',
		countOne: '1 strength session',
		mapColor: '#d4a5ff',
		mapLineEmphasis: false,
		headlineMode: 'strength',
		fields: {
			distance: false,
			pace: false,
			hr: false,
			elevation: false,
			cadence: false,
			gear: false,
			surface: false,
			weather: false
		},
		feel: {
			effort: true,
			body: false,
			legs: true,
			energy: true,
			wanted_faster: false
		},
		importAliases: [
			'strength',
			'strengthtraining',
			'weighttraining',
			'weights',
			'weightlifting',
			'gym',
			'workout',
			'crossfit',
			'training',
			'fitness'
		],
		gpxType: 'workout',
		tcxSport: 'Other',
		habitPlaceholder: {
			before: 'Warmup sets / mobility',
			after: 'Cooldown stretch'
		}
	}
} as const satisfies Record<string, ActivityDef>;

export type ActivityType = keyof typeof ACTIVITY_DEFS;

/** Canonical display order for chips, filters, and week-mix. */
export const ACTIVITY_TYPES = Object.keys(ACTIVITY_DEFS) as ActivityType[];

export const activityTypeSchema = z.enum(
	ACTIVITY_TYPES as [ActivityType, ...ActivityType[]]
);

const IMPORT_ALIAS_TO_TYPE = new Map<string, ActivityType>();
for (const type of ACTIVITY_TYPES) {
	for (const alias of ACTIVITY_DEFS[type].importAliases) {
		IMPORT_ALIAS_TO_TYPE.set(alias, type);
	}
}

export function normalizeImportToken(v: string | null | undefined): string {
	return String(v ?? '')
		.trim()
		.toLowerCase()
		.replace(/[\s_-]/g, '');
}

/** Coerce any stored/imported value to a supported activity type (unknown → run). */
export function coerceActivityType(v: string | null | undefined): ActivityType {
	const t = normalizeImportToken(v);
	if (!t) return 'run';
	return IMPORT_ALIAS_TO_TYPE.get(t) ?? 'run';
}

/** When the file sport string matched a known alias (before defaulting to run). */
export function importAliasMatch(v: string | null | undefined): ActivityType | null {
	const t = normalizeImportToken(v);
	if (!t) return null;
	return IMPORT_ALIAS_TO_TYPE.get(t) ?? null;
}

export function activityDef(type: string | null | undefined): ActivityDef {
	return ACTIVITY_DEFS[coerceActivityType(type)];
}

export function activityDetailLayout(type: string | null | undefined): ActivityDetailLayout {
	return activityDef(type).detailLayout;
}

export function recordForActivities<T>(factory: (type: ActivityType) => T): Record<ActivityType, T> {
	const out = {} as Record<ActivityType, T>;
	for (const type of ACTIVITY_TYPES) out[type] = factory(type);
	return out;
}

/** GPS track colours keyed by activity type. */
export const ACTIVITY_MAP_COLORS: Record<ActivityType, string> = recordForActivities(
	(type) => ACTIVITY_DEFS[type].mapColor
);
