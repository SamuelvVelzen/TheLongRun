import { useAuthed } from '$lib/auth';
import { isRestLike, isSkippedStatus, sessionCanLinkRoute, type WeekSessionView } from '$lib/plan';
import { setPlanSessionSkipped } from '$lib/server/functions';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { Icon } from './Icon';
import {
	canLogPlannedStrength,
	plannedSessionLogSearch,
	plannedStrengthLogSearch,
	stashPlanStrengthSession
} from './LogPlannedStrength';
import { MoreMenu, type MoreMenuItem } from './MoreMenu';
import { errorMessage, useSnackbar } from './ui';

export function PlanSessionMenu({
	week,
	session,
	linked,
	onAddRoute,
	onUnlinkRoute,
	coachPlanWeek,
	onShowDetails
}: {
	week: number;
	session: WeekSessionView;
	linked: boolean;
	onAddRoute: (mode: 'link' | 'create') => void;
	onUnlinkRoute?: () => void;
	/** Adds “Full week in Coach” to the menu (dashboard next up). */
	coachPlanWeek?: number;
	/** Dashboard stacked session: open full plan text in a dialog. */
	onShowDetails?: () => void;
}) {
	const authed = useAuthed();
	const router = useRouter();
	const navigate = useNavigate();
	const snack = useSnackbar();
	const [busy, setBusy] = useState(false);

	if (!authed || session.done) return null;

	const rest = isRestLike(session.label);
	const storedSkip = isSkippedStatus(session.status);
	const canSkip = !session.skipped && !rest;
	const canUndoSkip = storedSkip;
	const canLog = !session.skipped && !rest;
	const canAddRoute = !session.skipped && !linked && sessionCanLinkRoute(session);
	const canUnlink = linked && Boolean(onUnlinkRoute) && session.route?.link_id != null;

	async function persistSkipped(skipped: boolean) {
		await setPlanSessionSkipped({
			data: {
				week,
				day: session.day,
				label: session.label,
				activity_type: session.activity_type,
				session_index: session.planIndex,
				skipped
			}
		});
		await router.invalidate();
	}

	async function setSkipped(skipped: boolean) {
		if (busy) return;
		setBusy(true);
		try {
			await persistSkipped(skipped);
			if (skipped) {
				snack.success(`Skipped ${session.label}`, {
					action: {
						label: 'Undo',
						onClick: () => {
							void persistSkipped(false).then(
								() => snack.success(`Restored ${session.label}`),
								(error) => snack.error(errorMessage(error, 'Could not restore this session'))
							);
						}
					}
				});
			} else {
				snack.success(`Restored ${session.label}`);
			}
		} catch (error) {
			snack.error(
				errorMessage(
					error,
					skipped ? 'Could not skip this session' : 'Could not restore this session'
				)
			);
		} finally {
			setBusy(false);
		}
	}

	const items: MoreMenuItem[] = [
		...(onShowDetails
			? [
					{
						label: 'Show details',
						icon: <Icon name="board" size={16} />,
						onClick: () => onShowDetails(),
						disabled: busy
					}
				]
			: []),
		...(canLog
			? [
					{
						label: canLogPlannedStrength(session) ? 'Log as planned' : 'Log activity',
						icon: <Icon name="plus" size={16} />,
						onClick: () => {
							if (canLogPlannedStrength(session)) stashPlanStrengthSession(session);
							void navigate({
								to: '/import',
								search: canLogPlannedStrength(session)
									? plannedStrengthLogSearch(session)
									: plannedSessionLogSearch(session)
							});
						},
						disabled: busy
					}
				]
			: []),
		...(coachPlanWeek != null
			? [
					{
						label: 'Full week in Coach',
						icon: <Icon name="board" size={16} />,
						onClick: () => {
							void navigate({
								to: '/coach',
								search: { tab: 'plan', planWeek: coachPlanWeek }
							});
						},
						disabled: busy
					}
				]
			: []),
		...(canSkip
			? [
					{
						label: 'Mark as skip',
						icon: <Icon name="skip" size={16} />,
						onClick: () => void setSkipped(true),
						disabled: busy
					}
				]
			: []),
		...(canUndoSkip
			? [
					{
						label: 'Undo skip',
						icon: <Icon name="undo" size={16} />,
						onClick: () => void setSkipped(false),
						disabled: busy
					}
				]
			: []),
		...(canAddRoute
			? [
					{
						label: 'Link saved route',
						icon: <Icon name="routes" size={16} />,
						onClick: () => onAddRoute('link'),
						disabled: busy
					},
					{
						label: 'Draw & link route',
						icon: <Icon name="map" size={16} />,
						onClick: () => onAddRoute('create'),
						disabled: busy
					}
				]
			: []),
		...(canUnlink
			? [
					{
						label: 'Unlink route',
						icon: <Icon name="routes" size={16} />,
						onClick: () => onUnlinkRoute?.(),
						disabled: busy
					}
				]
			: [])
	];

	return <MoreMenu compact items={items} label="Session actions" />;
}
