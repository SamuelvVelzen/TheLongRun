import { Decoder, Stream } from '@garmin/fitsdk';
import type { LapMesg, RecordMesg, SessionMesg } from '@garmin/fitsdk';
import { finishParsed, rollupTrack, type ParsedGpx } from '$lib/activity-file';
import { timezoneForCoord } from '$lib/timezone-coord';
import type { TrackSample } from '$lib/splits';

const SEMICIRCLE_SCALE = 180 / 2 ** 31;

function semicirclesToDegrees(v: number | undefined): number | null {
	if (v == null || !Number.isFinite(v)) return null;
	const deg = v * SEMICIRCLE_SCALE;
	if (!Number.isFinite(deg) || Math.abs(deg) > 90) return null;
	return deg;
}

function fitTimeMs(v: Date | string | number | undefined): number | null {
	if (v == null) return null;
	if (v instanceof Date) return v.getTime();
	if (typeof v === 'number' && Number.isFinite(v)) return v;
	const ms = Date.parse(String(v));
	return Number.isNaN(ms) ? null : ms;
}

function fitSportLabel(sport: unknown, subSport: unknown): string {
	const parts = [sport, subSport]
		.filter((x) => x != null && String(x).trim() !== '')
		.map((x) => String(x).toLowerCase());
	return parts.join('_').replace(/\s+/g, '');
}

function pickSession(sessions: SessionMesg[]): SessionMesg | null {
	if (!sessions.length) return null;
	return sessions[sessions.length - 1]!;
}

function lapDistanceMeters(laps: LapMesg[]): number {
	let sum = 0;
	for (const lap of laps) {
		const d = lap.totalDistance;
		if (d != null && Number.isFinite(d) && d > 0) sum += d;
	}
	return sum;
}

function recordsToTrack(records: RecordMesg[]): TrackSample[] {
	const track: TrackSample[] = [];
	for (const rec of records) {
		const lat = semicirclesToDegrees(rec.positionLat);
		const lng = semicirclesToDegrees(rec.positionLong);
		if (lat == null || lng == null) continue;
		if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) continue;
		const sample: TrackSample = { lat, lng };
		const ms = fitTimeMs(rec.timestamp);
		if (ms != null) sample.timeMs = ms;
		if (rec.heartRate != null && rec.heartRate > 0) sample.hr = Math.round(rec.heartRate);
		if (rec.altitude != null && Number.isFinite(rec.altitude)) sample.elev = rec.altitude;
		track.push(sample);
	}
	return track;
}

function dateClockFromMs(ms: number, tz: string): { date: string; startClock: string } {
	const d = new Date(ms);
	return {
		date: new Intl.DateTimeFormat('en-CA', {
			timeZone: tz,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit'
		}).format(d),
		startClock: new Intl.DateTimeFormat('en-GB', {
			timeZone: tz,
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).format(d)
	};
}

/** Decode a FIT file (Garmin, Apple Watch, etc.) into the shared import shape. */
export function parseFit(bytes: ArrayBuffer): ParsedGpx {
	const stream = Stream.fromBuffer(new Uint8Array(bytes));
	if (!Decoder.isFIT(stream)) {
		throw new Error('Not a FIT file.');
	}
	const decoder = new Decoder(stream);
	const { messages, errors } = decoder.read();
	if (errors?.length) {
		throw new Error(errors[0]?.message ?? 'Could not read FIT file.');
	}

	const session = pickSession(messages.sessionMesgs ?? []);
	const detectedType = fitSportLabel(session?.sport, session?.subSport);
	const records = messages.recordMesgs ?? [];
	const track = recordsToTrack(records);

	const startMs =
		fitTimeMs(session?.startTime) ?? fitTimeMs(records[0]?.timestamp) ?? null;
	const firstPoint = track.find((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
	const tz =
		(firstPoint && timezoneForCoord(firstPoint.lat, firstPoint.lng)) || 'Europe/Amsterdam';
	let date = '';
	let startClock = '';
	if (startMs != null) {
		({ date, startClock } = dateClockFromMs(startMs, tz));
	}

	const sessionDist =
		session?.totalDistance != null && session.totalDistance > 0
			? session.totalDistance
			: lapDistanceMeters(messages.lapMesgs ?? []);

	const timerSec =
		session?.totalTimerTime != null && session.totalTimerTime > 0
			? Math.round(session.totalTimerTime)
			: null;
	const elapsedSec =
		session?.totalElapsedTime != null && session.totalElapsedTime > 0
			? Math.round(session.totalElapsedTime)
			: timerSec;

	const rollup = rollupTrack(track);
	if (timerSec != null) rollup.movingSeconds = timerSec;
	if (elapsedSec != null) rollup.elapsedSeconds = elapsedSec;
	const avgHr =
		session?.avgHeartRate != null && session.avgHeartRate > 0
			? session.avgHeartRate
			: rollup.avgHr;
	const maxHr =
		session?.maxHeartRate != null && session.maxHeartRate > 0
			? session.maxHeartRate
			: rollup.maxHr;
	if (avgHr != null) rollup.avgHr = avgHr;
	if (maxHr != null) rollup.maxHr = maxHr;
	if (session?.totalAscent != null && session.totalAscent > 0) {
		rollup.elevGain = session.totalAscent;
	}

	const headlineDistanceMeters =
		sessionDist > 0 ? sessionDist : rollup.distanceMeters;

	return finishParsed(
		track,
		{
			date,
			startClock,
			detectedType,
			firstPoint,
			headlineDistanceMeters
		},
		rollup
	);
}

export function decodeFitBase64(b64: string): ArrayBuffer {
	const clean = b64.replace(/\s/g, '');
	if (typeof Buffer !== 'undefined') {
		const buf = Buffer.from(clean, 'base64');
		return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
	}
	const raw = atob(clean);
	const bytes = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
	return bytes.buffer;
}

export function parseFitBase64(b64: string): ParsedGpx {
	return parseFit(decodeFitBase64(b64));
}