import { activityDetailLayout } from '$lib/activity';
import type { ActivityDetailViewProps } from './detail-types';
import { EnduranceGpsDetail } from './variants/EnduranceGpsDetail';
import { StrengthDetail } from './variants/StrengthDetail';
import { SwimDetail } from './variants/SwimDetail';
import type { ComponentType } from 'react';

const DETAIL_LAYOUTS = {
	endurance_gps: EnduranceGpsDetail,
	swim: SwimDetail,
	strength: StrengthDetail
} as const satisfies Record<
	import('$lib/activity-registry').ActivityDetailLayout,
	ComponentType<ActivityDetailViewProps>
>;

export function ActivityDetailBody(props: ActivityDetailViewProps) {
	const layout = activityDetailLayout(props.run.activity_type);
	const Layout = DETAIL_LAYOUTS[layout];
	return <Layout {...props} />;
}