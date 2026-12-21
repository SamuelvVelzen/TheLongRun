import { showsFeel } from '$lib/activity';
import { normalizeActivityType } from '$lib/activity';
import { HABIT_PLACEHOLDERS } from '$lib/activity-habits';
import type { BodyScoreRow } from '$lib/body-scores';
import type { GearContext, GearKind, GearKindMeta, GearWear } from '$lib/gear';
import { gearPickerOptions } from '$lib/gear';
import type { RunRecord } from '$lib/types';
import type { UpdateRunInput } from '$lib/run-input';
import { cn } from '$lib/ui';
import { GearField } from '../../GearField';
import { Panel, PanelTitle } from '../../ui';
import { fieldLabel, InlineText } from '../InlineText';

export function DetailNotesPanel({
	run: r,
	authed,
	ritual,
	patchRun,
	showWeather,
	showSurface,
	showGear,
	viewGearKind,
	viewGearMeta,
	gear,
	gearWear,
	showWantedFaster,
	showMainNotes,
	bodyRows,
	showBodyScores
}: {
	run: RunRecord;
	authed: boolean;
	ritual: { before: string; after: string };
	patchRun: (partial: Partial<UpdateRunInput>) => Promise<void>;
	showWeather: boolean;
	showSurface: boolean;
	showGear: boolean;
	viewGearKind: GearKind | null;
	viewGearMeta: GearKindMeta | null;
	gear: GearContext;
	gearWear: Record<GearKind, Record<string, GearWear>>;
	showWantedFaster: boolean;
	showMainNotes: boolean;
	bodyRows: BodyScoreRow[];
	showBodyScores: boolean;
}) {
	return (
		<Panel className="mb-4">
			<div className="mb-[0.9rem] flex flex-wrap items-baseline gap-x-[0.85rem] gap-y-[0.45rem]">
				<PanelTitle>Notes &amp; conditions</PanelTitle>
				<p className={cn('text-muted', 'text-[0.85rem]')}>
					{authed ? 'Tap a field to update it' : 'Conditions for this session'}
				</p>
			</div>
			<div className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-3">
				{showWeather && (
					<InlineText
						label="Weather"
						value={r.weather || ''}
						placeholder="14°C drizzle"
						editable={authed}
						onSave={(v) => patchRun({ weather: v })}
					/>
				)}
				{showSurface && (
					<InlineText
						label="Surface"
						value={r.surface || ''}
						placeholder="asphalt / trail"
						editable={authed}
						onSave={(v) => patchRun({ surface: v })}
					/>
				)}
				{showGear &&
					viewGearKind &&
					viewGearMeta &&
					(authed ? (
						<GearField
							options={gearPickerOptions(gear[viewGearKind], [r.gear])}
							wear={gearWear[viewGearKind]}
							defaultValue={r.gear || ''}
							label={viewGearMeta.label}
							placeholder={viewGearMeta.customPlaceholder}
							activeHint={viewGearMeta.activeLabel.toLowerCase()}
							immediate
							onChange={(v) => {
								void patchRun({ gear: v });
							}}
						/>
					) : (
						<InlineText
							label={viewGearMeta.label}
							value={r.gear || ''}
							placeholder={viewGearMeta.customPlaceholder}
							editable={false}
							onSave={async () => {}}
						/>
					))}
				{showWantedFaster && showsFeel(r.activity_type, 'wanted_faster') && (
					<div className="flex min-w-0 flex-col gap-[0.28rem]">
						<span className={fieldLabel}>Wanted faster</span>
						{authed ? (
							<div className="flex w-full gap-[0.3rem]" role="group" aria-label="Wanted faster">
								{(['Y', 'N', ''] as const).map((opt) => {
									const active =
										(opt === 'Y' && r.wanted_faster === true) ||
										(opt === 'N' && r.wanted_faster === false) ||
										(opt === '' && r.wanted_faster == null);
									return (
										<button
											key={opt || 'none'}
											type="button"
											className={cn(
												'font-inherit min-h-11 min-w-0 flex-1 cursor-pointer rounded-lg border p-[0.5rem_0.4rem] text-[0.9rem] hover:border-accent active:border-accent',
												active
													? 'border-accent bg-accent/12 font-semibold text-fg'
													: 'border-line bg-white/3 text-muted'
											)}
											onClick={() => {
												void patchRun({
													wanted_faster: opt === 'Y' ? true : opt === 'N' ? false : null
												});
											}}
										>
											{opt === 'Y' ? 'Yes' : opt === 'N' ? 'No' : '—'}
										</button>
									);
								})}
							</div>
						) : (
							<span className="text-[0.9rem] text-muted">
								{r.wanted_faster === true ? 'Yes' : r.wanted_faster === false ? 'No' : '—'}
							</span>
						)}
					</div>
				)}
			</div>
			{showMainNotes && (
				<InlineText
					label="Notes & mid-run context"
					value={r.notes || ''}
					multiline
					placeholder="Felt a twinge at 4 km, backed off. Legs opened up after the turnaround…"
					editable={authed}
					onSave={(v) => patchRun({ notes: v })}
				/>
			)}
			<InlineText
				label="Before"
				value={r.before_notes || ritual.before}
				multiline
				placeholder={HABIT_PLACEHOLDERS[normalizeActivityType(r.activity_type)].before}
				editable={authed}
				onSave={(v) => patchRun({ before_notes: v })}
			/>
			<InlineText
				label="After"
				value={r.after_notes || ritual.after}
				multiline
				placeholder={HABIT_PLACEHOLDERS[normalizeActivityType(r.activity_type)].after}
				editable={authed}
				onSave={(v) => patchRun({ after_notes: v })}
			/>
		</Panel>
	);
}