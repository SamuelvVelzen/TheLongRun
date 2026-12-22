import { timezoneForCoord } from '$lib/timezone-coord';

export { timezoneForCoord };

export type GeoPlace = { country: string; province: string; place: string };

const EMPTY_PLACE: GeoPlace = { country: '', province: '', place: '' };

export type ForwardGeocodeResult = { lat: number; lon: number; display: string };

const forwardCache = new Map<string, ForwardGeocodeResult | null>();

function forwardCacheKey(city: string, country: string): string {
	return `${city.trim().toLowerCase()}|${country.trim().toLowerCase()}`;
}

export function formatCityCountryLabel(city: string, country: string): string {
	const c = city.trim();
	const co = country.trim();
	if (c && co) return `${c}, ${co}`;
	return c || co;
}

/**
 * City + country → coordinates via Nominatim search (network, best-effort).
 * Cached per Worker instance. Returns null when nothing matches.
 */
export async function forwardGeocode(
	city: string,
	country: string
): Promise<ForwardGeocodeResult | null> {
	const c = city.trim();
	const co = country.trim();
	if (!c && !co) return null;
	const key = forwardCacheKey(c, co);
	if (forwardCache.has(key)) return forwardCache.get(key) ?? null;
	let result: ForwardGeocodeResult | null = null;
	try {
		const q = formatCityCountryLabel(c, co);
		const params = new URLSearchParams({
			format: 'jsonv2',
			limit: '1',
			'accept-language': 'en'
		});
		if (c && co) {
			params.set('city', c);
			params.set('country', co);
		} else {
			params.set('q', q);
		}
		const url = `https://nominatim.openstreetmap.org/search?${params}`;
		const res = await fetch(url, {
			headers: { 'User-Agent': 'the-long-run/1.0 (personal training tracker)' }
		});
		if (res.ok) {
			const rows = (await res.json()) as Array<{
				lat?: string;
				lon?: string;
				display_name?: string;
			}>;
			const hit = rows[0];
			const lat = Number(hit?.lat);
			const lon = Number(hit?.lon);
			if (Number.isFinite(lat) && Number.isFinite(lon)) {
				const display =
					hit?.display_name?.split(',').slice(0, 2).join(',').trim() || q;
				result = { lat, lon, display };
			}
		}
	} catch {
		result = null;
	}
	forwardCache.set(key, result);
	return result;
}

/**
 * Reverse-geocode a coordinate to country / province / municipality via OpenStreetMap's Nominatim
 * (network, best-effort). Returns empty strings on any failure so callers never break on it.
 * Fair-use: one request per activity + a throttled backfill; sends an identifying User-Agent.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeoPlace> {
	try {
		const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=12&accept-language=en`;
		const res = await fetch(url, {
			headers: { 'User-Agent': 'the-long-run/1.0 (personal training tracker)' }
		});
		if (!res.ok) return EMPTY_PLACE;
		const data = (await res.json()) as { address?: Record<string, string> };
		const a = data.address ?? {};
		return {
			country: a.country ?? '',
			province: a.state ?? a.province ?? a.region ?? '',
			place: a.city ?? a.town ?? a.village ?? a.municipality ?? a.suburb ?? a.county ?? ''
		};
	} catch {
		return EMPTY_PLACE;
	}
}
