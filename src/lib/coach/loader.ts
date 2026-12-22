import { emptyCoachDebriefData, parseCoachDebriefData, type CoachDebriefData } from './debrief-data';
import { emptyCoachPlanData, parseCoachPlanData, type CoachPlanData } from './plan-data';
import { getCoachLocationContext, getCoachPlan, getDebriefPrompt, getWeekPattern } from '$lib/server/functions';
import type { WeekSetup } from '$lib/week-mix';
import type { HabitRunPick, WeatherPlace } from '$lib/weekday-locations';
import type { CoachSearch } from './search';

export type { HabitRunPick } from '$lib/weekday-locations';

export type CoachPageData = {
	debrief: CoachDebriefData;
	weekSetup: WeekSetup;
	planData: CoachPlanData;
	weatherHome: WeatherPlace | null;
	habitRuns: HabitRunPick[];
};

export function loadCoachPage(search: CoachSearch): Promise<CoachPageData> {
	const id = search.id ?? '';
	const slug = search.slug ?? '';
	const includePlan = search.includePlan === true;
	return Promise.all([
		getDebriefPrompt({ data: { id, slug, includePlan } }).catch((err) => {
			console.error('getDebriefPrompt failed', err);
			return emptyCoachDebriefData();
		}),
		getWeekPattern(),
		getCoachPlan().catch((err) => {
			console.error('getCoachPlan failed', err);
			return emptyCoachPlanData();
		}),
		getCoachLocationContext()
	]).then(
		([debrief, weekSetup, planData, locationCtx]): CoachPageData => ({
			debrief: parseCoachDebriefData(debrief),
			weekSetup,
			planData: parseCoachPlanData(planData),
			weatherHome: locationCtx.weatherHome,
			habitRuns: locationCtx.habitRuns
		})
	);
}
