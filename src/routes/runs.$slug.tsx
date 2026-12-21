import { loadRunDetail } from '$lib/run-detail/loader';
import { activityTitlePart, appHead } from '$lib/title';
import { createFileRoute } from '@tanstack/react-router';
import { RunDetail } from '../components/run-detail/RunDetail';

type RunSearch = { edit?: boolean; workout?: boolean };

function parseTruthyFlag(v: unknown): boolean | undefined {
	return v === true || v === 'true' || v === 1 || v === '1' ? true : undefined;
}

export const Route = createFileRoute('/runs/$slug')({
	validateSearch: (s: Record<string, unknown>): RunSearch => ({
		edit: parseTruthyFlag(s.edit),
		workout: parseTruthyFlag(s.workout)
	}),
	loader: async ({ params }) => loadRunDetail(params.slug),
	head: ({ loaderData }) =>
		appHead(loaderData ? activityTitlePart(loaderData.run) : null, 'Timeline'),
	component: RunDetail
});
