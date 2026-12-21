import type { HeadlineMetric } from '$lib/activity';
import type { BodyScoreRow } from '$lib/body-scores';
import type { EffortHighlight } from '$lib/best-efforts';
import type { GpsContextTrack, GpsHealth } from '$lib/gps-repair';
import type { FuelEntry } from '$lib/fuel';
import type { GearContext, GearKind, GearKindMeta, GearWear } from '$lib/gear';
import type { RouteAnalytics } from '$lib/splits';
import type { UpdateRunInput } from '$lib/run-input';
import type { StrengthExercise } from '$lib/strength';
import type { ActivityGroupInfo, RunWithMap, SessionRouteRef } from '$lib/types';
import type { GpsRepairRouteOption } from '../GpsRepair';

export type ActivityDetailViewProps = {
	run: RunWithMap;
	analytics: RouteAnalytics | null;
	gps: GpsHealth;
	gear: GearContext;
	gearWear: Record<GearKind, Record<string, GearWear>>;
	hrMaxManual: number | null;
	hrMaxAllTime: number | null;
	bestEfforts: EffortHighlight[] | null;
	plannedRoute: SessionRouteRef | null;
	repairRoutes: GpsRepairRouteOption[];
	gpsContextTracks: GpsContextTrack[];
	fuel: FuelEntry[];
	group: ActivityGroupInfo | null;
	authed: boolean;
	bodyRows: BodyScoreRow[];
	ritual: { before: string; after: string };
	viewGearKind: GearKind | null;
	viewGearMeta: GearKindMeta | null;
	routeId: string;
	metric: HeadlineMetric;
	metricSub: string;
	hrFill: number | null;
	strength: ReturnType<
		typeof import('$lib/strength').parseStrengthNotes
	> | null;
	patchRun: (partial: Partial<UpdateRunInput>) => Promise<void>;
	onSaveHrMax?: (hrMax: number | null) => Promise<void>;
	workout?: boolean;
	strengthTargets?: StrengthExercise[] | null;
	runSlug: string;
};