import { Tag, tagClass } from './ui/Tag';
import { activityLabel, normalizeActivityType, type ActivityType } from '$lib/activity';
import { cn } from '$lib/ui';
import type { ReactNode } from 'react';

export type IconName =
	| 'home'
	| 'timeline'
	| 'coach'
	| 'routes'
	| 'more'
	| 'plus'
	| 'minus'
	| 'upload'
	| 'profile'
	| 'gear'
	| 'shoe'
	| 'fuel'
	| 'map'
	| 'external'
	| 'filter'
	| 'sparkle'
	| 'calendar'
	| 'board'
	| 'flag'
	| 'copy'
	| 'check'
	| 'download'
	| 'close'
	| 'pencil'
	| 'grid'
	| 'run'
	| 'walk'
	| 'hike'
	| 'swim'
	| 'bike'
	| 'strength'
	| 'skip'
	| 'circle'
	| 'arrow'
	| 'arrowUp'
	| 'sun'
	| 'moon'
	| 'unplanned'
	| 'trophy'
	| 'install'
	| 'signIn'
	| 'signOut'
	| 'locate'
	| 'undo'
	| 'redo'
	| 'warning'
	| 'save'
	| 'spinner';

function Paths({ name }: { name: IconName }) {
	switch (name) {
		case 'home':
			return (
				<>
					<path d="M4 11 12 4l8 7" />
					<path d="M6 10.5V20h4.5v-6h3V20H18v-9.5" />
				</>
			);
		case 'timeline':
			return (
				<>
					<path d="M8 6h12M8 12h12M8 18h12" />
					<circle cx="4.2" cy="6" r="1.1" fill="currentColor" stroke="none" />
					<circle cx="4.2" cy="12" r="1.1" fill="currentColor" stroke="none" />
					<circle cx="4.2" cy="18" r="1.1" fill="currentColor" stroke="none" />
				</>
			);
		case 'coach':
			return (
				<>
					<path d="M5 19V8.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2V19" />
					<path d="M9 6.5V5a3 3 0 0 1 6 0v1.5" />
					<path d="M9 12h6M9 15.5h4" />
				</>
			);
		case 'routes':
			return (
				<>
					<circle cx="6.5" cy="6.5" r="2.2" />
					<circle cx="17.5" cy="17.5" r="2.2" />
					<path d="M8.4 8.2c2.4 0 2.6 3.6 5.2 3.6 1.6 0 2.6-.8 3.4-1.8" />
				</>
			);
		case 'more':
			return (
				<>
					<circle cx="6" cy="12" r="1.35" fill="currentColor" stroke="none" />
					<circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
					<circle cx="18" cy="12" r="1.35" fill="currentColor" stroke="none" />
				</>
			);
		case 'plus':
			return <path d="M12 5v14M5 12h14" />;
		case 'minus':
			return <path d="M5 12h14" />;
		case 'upload':
			return (
				<>
					<path d="M12 16V5" />
					<path d="m8 9 4-4 4 4" />
					<path d="M5 19h14" />
				</>
			);
		case 'profile':
			return (
				<>
					<circle cx="12" cy="8" r="3.5" />
					<path d="M5 20c.6-3.6 3.4-6 7-6s6.4 2.4 7 6" />
				</>
			);
		case 'gear':
			return (
				<>
					<circle cx="12" cy="12" r="3.1" />
					<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
				</>
			);
		case 'shoe':
			return (
				<>
					<path d="M5 16.2c0-1 .7-2.4 2.2-3L9.2 12l1-2.8c.3-.7.9-1.2 1.7-1.2h3.2c1.1 0 2 .6 2.5 1.6L19.4 13v3.2H5z" />
					<path d="M7.2 16.2h10.2M8.4 18.4h7.4" />
				</>
			);
		case 'fuel':
			return (
				<>
					<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
					<path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" />
					<path d="M8.5 3.5c-.6.9.6 1.6 0 2.5M12 3.5c-.6.9.6 1.6 0 2.5" />
				</>
			);
		case 'map':
			return (
				<>
					<path d="M8.5 4.5 15 6.8 21 4.5v14.2l-6.5 2.3L8.5 18.8 3 21.2V7z" />
					<path d="M8.5 4.5v14.3M15 6.8v14.2" />
				</>
			);
		case 'external':
			return (
				<>
					<path d="M14 5h5v5" />
					<path d="M19 5l-9 9" />
					<path d="M19 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6.5A1.5 1.5 0 0 1 6 5h4.5" />
				</>
			);
		case 'filter':
			return (
				<>
					<path d="M4 7h16M4 12h16M4 17h16" />
					<circle cx="8" cy="7" r="1.55" fill="currentColor" stroke="none" />
					<circle cx="15" cy="12" r="1.55" fill="currentColor" stroke="none" />
					<circle cx="10" cy="17" r="1.55" fill="currentColor" stroke="none" />
				</>
			);
		case 'sparkle':
			return (
				<>
					<path d="M12 3.2 13.5 9.2 19.8 10.5 13.5 11.8 12 17.8 10.5 11.8 4.2 10.5 10.5 9.2z" />
					<path d="M18.2 14.2 18.9 16.5 21.2 17.2 18.9 17.9 18.2 20.2 17.5 17.9 15.2 17.2 17.5 16.5z" />
				</>
			);
		case 'calendar':
			return (
				<>
					<rect x="4" y="6" width="16" height="14" rx="2" />
					<path d="M8 4v4M16 4v4M4 11h16" />
				</>
			);
		case 'board':
			return (
				<>
					<rect x="3.5" y="4.5" width="5" height="15" rx="1.2" />
					<rect x="9.5" y="4.5" width="5" height="10" rx="1.2" />
					<rect x="15.5" y="4.5" width="5" height="12.5" rx="1.2" />
				</>
			);
		case 'flag':
			return (
				<>
					<path d="M6 21V5" />
					<path d="M6 5h11l-2.3 3.6L17 12.2H6" />
				</>
			);
		case 'copy':
			return (
				<>
					<rect x="8.5" y="8.5" width="11" height="11" rx="2" />
					<path d="M15.5 8.5V6.5A2 2 0 0 0 13.5 4.5h-7A2 2 0 0 0 4.5 6.5v7A2 2 0 0 0 6.5 15.5h2" />
				</>
			);
		case 'check':
			return <path d="M5 12.5 9.5 17 19 7.5" />;
		case 'download':
			return (
				<>
					<path d="M12 4v11" />
					<path d="m8 11 4 4 4-4" />
					<path d="M5 19h14" />
				</>
			);
		case 'close':
			return <path d="M6 6l12 12M18 6 6 18" />;
		case 'pencil':
			return (
				<>
					<path d="M13.2 5.8 18.2 10.8" />
					<path d="M4 20l.9-4.6L15 5.3a1.7 1.7 0 0 1 2.4 0l1.3 1.3a1.7 1.7 0 0 1 0 2.4L8.6 19.1 4 20z" />
				</>
			);
		case 'grid':
			return (
				<>
					<rect x="4.5" y="4.5" width="6" height="6" rx="1.2" />
					<rect x="13.5" y="4.5" width="6" height="6" rx="1.2" />
					<rect x="4.5" y="13.5" width="6" height="6" rx="1.2" />
					<rect x="13.5" y="13.5" width="6" height="6" rx="1.2" />
				</>
			);
		case 'run':
			return (
				<>
					<circle cx="13.6" cy="4.6" r="1.7" fill="currentColor" stroke="none" />
					<path d="M8.2 21 11 13.4l2.3 2.2L15.8 21" />
					<path d="M6.8 12.6 11.2 11l2.4-3.9 3.9.9" />
					<path d="M12.4 12.6 9.2 16.2" />
				</>
			);
		case 'walk':
			return (
				<>
					<circle cx="12.6" cy="4.6" r="1.7" fill="currentColor" stroke="none" />
					<path d="M10 21l1.1-8.2 2.4 1.6L15.2 21" />
					<path d="M8 12.4 12.2 11l1.1-3.3 2.9.4" />
					<path d="M12.2 12.6 9.6 16.6" />
				</>
			);
		case 'hike':
			return (
				<>
					<circle cx="12.4" cy="4.5" r="1.7" fill="currentColor" stroke="none" />
					<path d="M9 21 11.2 13l2.2 1.8L15.4 21" />
					<path d="M7.5 12.2 11.5 10.8l1.4-4 3.2 1.2" />
					<path d="m5 16 3-2 2 1.5" />
					<path d="m17 14-2.5-1.5-1.5 2.5" />
				</>
			);
		case 'swim':
			return (
				<>
					<path d="M3 14c2.5-1.5 4.5-1.5 7 0s4.5 1.5 7 0" />
					<path d="M3 17.5c2.5-1.5 4.5-1.5 7 0s4.5 1.5 7 0" />
					<circle cx="7.5" cy="9" r="2" fill="currentColor" stroke="none" />
					<path d="M9.5 10.5 12 12l2-1" />
				</>
			);
		case 'bike':
			return (
				<>
					<circle cx="6.2" cy="16.4" r="3.1" />
					<circle cx="17.8" cy="16.4" r="3.1" />
					<path d="M6.2 16.4 10.6 8h4.1L18 16.4" />
					<path d="M10.6 8 8.8 12.3h6.1" />
					<circle cx="14.6" cy="7.2" r="1.35" fill="currentColor" stroke="none" />
				</>
			);
		case 'strength':
			return (
				<>
					<path d="M7 8v8M17 8v8" />
					<path d="M5 10.2v3.6M19 10.2v3.6" />
					<path d="M7 12h10" />
					<path d="M3.6 10.6v2.8M20.4 10.6v2.8" />
				</>
			);
		case 'skip':
			return (
				<>
					<circle cx="12" cy="12" r="8" />
					<path d="M8.5 12h7" />
				</>
			);
		case 'circle':
			return <circle cx="12" cy="12" r="8" />;
		case 'arrow':
			return (
				<>
					<path d="M5 12h14" />
					<path d="m13 6 6 6-6 6" />
				</>
			);
		case 'arrowUp':
			return (
				<>
					<path d="M12 19V5" />
					<path d="m6 11 6-6 6 6" />
				</>
			);
		case 'sun':
			return (
				<>
					<circle cx="12" cy="12" r="3.4" />
					<path d="M12 4.2v2M12 17.8v2M4.2 12h2M17.8 12h2M6.5 6.5l1.4 1.4M16.1 16.1l1.4 1.4M6.5 17.5l1.4-1.4M16.1 7.9l1.4-1.4" />
				</>
			);
		case 'moon':
			return <path d="M16.2 3.8A8.2 8.2 0 1 0 20.2 15 6.6 6.6 0 0 1 16.2 3.8z" />;
		case 'unplanned':
			return (
				<>
					<circle cx="12" cy="12" r="8" />
					<path d="M12 8.2v7.6M8.2 12h7.6" />
				</>
			);
		case 'trophy':
			return (
				<>
					<path d="M8 4.5h8v5a4 4 0 0 1-8 0v-5z" />
					<path d="M8 6.8H5.4a2.5 2.5 0 0 0 2.3 4" />
					<path d="M16 6.8h2.6a2.5 2.5 0 0 1-2.3 4" />
					<path d="M12 13.5V17" />
					<path d="M9.5 20h5" />
					<path d="M10.2 17h3.6" />
				</>
			);
		case 'install':
			return (
				<>
					<rect x="7" y="3.5" width="10" height="17" rx="2" />
					<path d="M10.5 5.2h3" />
					<circle cx="12" cy="17.4" r="0.9" fill="currentColor" stroke="none" />
				</>
			);
		case 'signIn':
			return (
				<>
					<path d="M10 17l5-5-5-5" />
					<path d="M15 12H3" />
					<path d="M15 19h4a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4" />
				</>
			);
		case 'signOut':
			return (
				<>
					<path d="M14 7l5 5-5 5" />
					<path d="M19 12H7" />
					<path d="M9 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" />
				</>
			);
		case 'locate':
			return (
				<>
					<circle cx="12" cy="12" r="3.2" />
					<path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2" />
					<circle cx="12" cy="12" r="7.2" />
				</>
			);
		case 'undo':
			return (
				<>
					<path d="M8 8H4v4" />
					<path d="M4.4 12a8 8 0 1 0 2.2-6.5" />
				</>
			);
		case 'redo':
			return (
				<>
					<path d="M16 8h4v4" />
					<path d="M19.6 12a8 8 0 1 1-2.2-6.5" />
				</>
			);
		case 'warning':
			return (
				<>
					<path d="M12 4.4 21.2 20.2H2.8L12 4.4z" />
					<path d="M12 10.2v4.2" />
					<circle cx="12" cy="16.9" r="0.85" fill="currentColor" stroke="none" />
				</>
			);
		case 'save':
			return (
				<>
					<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
					<path d="M17 21v-8H7v8" />
					<path d="M7 3v5h8" />
				</>
			);
		case 'spinner':
			return <path d="M12 3a9 9 0 1 0 9 9" />;
	}
}

export function Icon({
	name,
	size = 16,
	className
}: {
	name: IconName;
	size?: number;
	className?: string;
}) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={size <= 13 ? 2 : 1.8}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			className={cn('shrink-0', className)}
		>
			<Paths name={name} />
		</svg>
	);
}

const ACTIVITY_ICON: Record<ActivityType | 'all', IconName> = {
	all: 'grid',
	run: 'run',
	walk: 'walk',
	hike: 'hike',
	swim: 'swim',
	bike: 'bike',
	strength: 'strength'
};

export function ActivityIcon({ type, size = 14 }: { type: string; size?: number }) {
	const key = type === 'all' ? 'all' : normalizeActivityType(type);
	return <Icon name={ACTIVITY_ICON[key]} size={size} />;
}

export function ActivityTag({ type, className }: { type: string; className?: string }) {
	return (
		<Tag accent>
			<ActivityIcon type={type} />
			{activityLabel(type)}
		</Tag>
	);
}

/** Icon-only mark for activity lists — label stays on title/aria for screen readers. */
export function ActivityMark({ type, className }: { type: string; className?: string }) {
	const label = activityLabel(type);
	return (
		<span
			className={cn(
				'inline-flex items-center justify-center size-9 rounded-[11px] bg-accent/10 text-accent-fg ring-1 ring-inset ring-accent/28 shrink-0',
				className
			)}
			title={label}
			aria-label={label}
		>
			<ActivityIcon type={type} size={16} />
		</span>
	);
}

export function sportChipLabel(type: string, label: string): ReactNode {
	return (
		<>
			<ActivityIcon type={type} size={14} />
			{label}
		</>
	);
}
