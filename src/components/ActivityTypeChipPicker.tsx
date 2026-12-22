import { ACTIVITY_TYPES, activityLabel, type ActivityType } from '$lib/activity';
import { sportChipLabel } from './Icon';
import { ChoiceChips, Field } from './ui';

const OPTIONS = ACTIVITY_TYPES.map((t) => ({
	value: t,
	label: sportChipLabel(t, activityLabel(t))
}));

export function ActivityTypeChipPicker({
	value,
	onChange,
	className,
	required = true
}: {
	value: ActivityType;
	onChange: (next: ActivityType) => void;
	className?: string;
	required?: boolean;
}) {
	return (
		<Field label="Type" required={required} as="div" className={className}>
			<ChoiceChips
				aria-label="Type"
				value={value}
				options={OPTIONS}
				onChange={onChange}
			/>
		</Field>
	);
}