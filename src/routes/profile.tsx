import { SignInPanel, useAuthed } from '$lib/auth';
import { MAX_COACH_NOTES } from '$lib/body-notes';
import {
	formatCityCountryLabel,
	PLAN_WEATHER_NO_HOME_HINT,
	type WeatherPlace
} from '$lib/weekday-locations';
import {
	getProfileData,
	saveCoachNotes,
	saveWeatherHome,
	suggestWeatherHome,
	verifyPlaceGeocode
} from '$lib/server/functions';
import { appHead } from '$lib/title';
import { cn } from '$lib/ui';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { BodyNotesPanel } from '../components/BodyNotesPanel';
import { DeferredData } from '../components/DeferredData';
import {
	Actions,
	Button,
	Field,
	Form,
	Input,
	PageHero,
	Panel,
	PanelTitle,
	errorMessage,
	useAppForm,
	useSnackbar
} from '../components/ui';

export const Route = createFileRoute('/profile')({
	loader: () => ({ page: getProfileData() }),
	head: () => appHead('Settings'),
	component: ProfilePage
});

function ProfilePage() {
	const { page } = Route.useLoaderData();
	const authed = useAuthed();
	return (
		<>
			<PageHero variant="quiet" kicker="Profile" title="Settings" />
			{!authed ? <SignInPanel title="Sign in to edit settings" /> : null}
			<DeferredData promise={page}>
				{(data) => (
					<>
						<BodyNotesPanel
							initial={data.body}
							authed={authed}
							bodyScoreTracks={data.bodyScoreTracks}
							bodyNoteRevisions={data.bodyNoteRevisions}
						/>
						<WeatherHomePanel initial={data.weatherHome} authed={authed} />
						<CoachNotesPanel initial={data.coachNotes} authed={authed} />
					</>
				)}
			</DeferredData>
		</>
	);
}

function WeatherHomePanel({
	initial,
	authed
}: {
	initial: WeatherPlace | null;
	authed: boolean;
}) {
	const router = useRouter();
	const snack = useSnackbar();
	const [city, setCity] = useState(initial?.city ?? '');
	const [country, setCountry] = useState(initial?.country ?? '');
	const [suggestion, setSuggestion] = useState<WeatherPlace | null>(null);
	const [seedBusy, setSeedBusy] = useState(false);
	const dirty =
		city.trim() !== (initial?.city ?? '').trim() ||
		country.trim() !== (initial?.country ?? '').trim();

	useEffect(() => {
		setCity(initial?.city ?? '');
		setCountry(initial?.country ?? '');
	}, [initial?.city, initial?.country]);

	async function loadSuggestion() {
		setSeedBusy(true);
		try {
			const res = await suggestWeatherHome();
			setSuggestion(res.suggestion);
			if (!res.suggestion) snack.error('No runs with city and country to suggest from.');
		} catch (err) {
			snack.error(errorMessage(err, 'Could not suggest home.'));
		} finally {
			setSeedBusy(false);
		}
	}

	async function save() {
		const c = city.trim();
		const co = country.trim();
		if (!c || !co) {
			snack.error('Enter both city and country.');
			return;
		}
		try {
			const check = await verifyPlaceGeocode({ data: { city: c, country: co } });
			if (!check.ok) {
				snack.error(
					'No match for that city and country. Check spelling or pick a larger nearby city.'
				);
				return;
			}
			const res = await saveWeatherHome({ data: { city: c, country: co } });
			setCity(res.weatherHome?.city ?? c);
			setCountry(res.weatherHome?.country ?? co);
			setSuggestion(null);
			snack.success('Saved home for plan weather.');
			await router.invalidate();
		} catch (err) {
			snack.error(errorMessage(err, 'Save failed'));
		}
	}

	return (
		<Panel form={authed} className="mb-5">
			<PanelTitle className="m-0 mb-0 pb-0 border-b-0">Home for weather</PanelTitle>
			<p className={cn('text-muted', 'm-0 mt-1 text-[0.9rem]')}>
				Used for plan forecasts on days without a log habit or travel override.
			</p>
			{!initial && authed ? (
				<p className="m-0 mt-2 text-[0.85rem] text-warn">{PLAN_WEATHER_NO_HOME_HINT}</p>
			) : null}
			{authed ? (
				<div className="mt-3 grid gap-3">
					<Field label="City">
						<Input
							value={city}
							onChange={(e) => setCity(e.target.value)}
							placeholder="Harderwijk"
							autoComplete="address-level2"
						/>
					</Field>
					<Field label="Country">
						<Input
							value={country}
							onChange={(e) => setCountry(e.target.value)}
							placeholder="Netherlands"
							autoComplete="country-name"
						/>
					</Field>
					{suggestion ? (
						<p className="m-0 text-[0.88rem] text-muted">
							From your runs: {formatCityCountryLabel(suggestion.city, suggestion.country)}{' '}
							<Button
								type="button"
								variant="ghost"
								className="min-h-9 px-2 text-[0.82rem] inline-flex"
								onClick={() => {
									setCity(suggestion.city);
									setCountry(suggestion.country);
									setSuggestion(null);
								}}
							>
								Use this
							</Button>
						</p>
					) : null}
					<Actions className="justify-start flex-wrap gap-2">
						<Button type="button" variant="primary" disabled={!dirty} onClick={() => void save()}>
							Save home
						</Button>
						<Button
							type="button"
							variant="ghost"
							disabled={seedBusy}
							onClick={() => void loadSuggestion()}
						>
							{seedBusy ? 'Loading…' : 'Suggest from recent runs'}
						</Button>
					</Actions>
				</div>
			) : initial ? (
				<p className="m-0 mt-2">{formatCityCountryLabel(initial.city, initial.country)}</p>
			) : (
				<p className={cn('text-muted', 'm-0 mt-2 text-[0.9rem]')}>Not set.</p>
			)}
		</Panel>
	);
}

function CoachNotesPanel({ initial, authed }: { initial: string; authed: boolean }) {
	const router = useRouter();
	const snack = useSnackbar();
	const form = useAppForm({
		defaultValues: { text: initial },
		onSubmit: async ({ value }) => {
			try {
				const res = await saveCoachNotes({ data: { text: value.text } });
				form.reset({ text: res.coachNotes });
				snack.success('Saved notes for your coach');
				await router.invalidate();
			} catch (err) {
				snack.error(errorMessage(err, 'Save failed'));
			}
		}
	});

	useEffect(() => {
		form.reset({ text: initial });
	}, [initial]);

	return (
		<Panel form={authed} className="mb-5">
			<PanelTitle className="m-0 mb-0 pb-0 border-b-0">Notes for my coach</PanelTitle>
			<p className={cn('text-muted', 'm-0 mt-1 text-[0.9rem]')}>
				Optional. Personal rules and context that apply to every plan — not generic training advice,
				the AI already knows that.
			</p>
			{authed ? (
				<Form
					className="mt-2"
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						void form.handleSubmit();
					}}
				>
					<form.AppField
						name="text"
						children={(field) => (
							<field.TextAreaField
								rows={6}
								maxLength={MAX_COACH_NOTES}
								placeholder="Night shifts every other week. No running before 7am. I prefer trail long runs."
							/>
						)}
					/>
					<form.Subscribe selector={(s) => s.values.text}>
						{(value) =>
							value !== initial ? (
								<Actions>
									<form.AppForm>
										<form.SubmitButton busyLabel="Saving…">Save notes</form.SubmitButton>
									</form.AppForm>
								</Actions>
							) : null
						}
					</form.Subscribe>
				</Form>
			) : initial ? (
				<p className="m-0 mt-2 whitespace-pre-wrap">{initial}</p>
			) : (
				<p className={cn('text-muted', 'm-0 mt-2 text-[0.9rem]')}>No notes yet.</p>
			)}
		</Panel>
	);
}
