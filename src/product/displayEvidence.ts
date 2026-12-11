/** Display labels only: not a measurement-quality or freshness admission rule. */
export function readingAgeLabel(value?: string, now = Date.now()): string {
  if (!value) return 'Timestamp not recorded';
  const instant = Date.parse(value);
  if (!Number.isFinite(instant) || !Number.isFinite(now)) return 'Timestamp needs verification';
  if (instant > now) return 'Future-dated · verify timestamp';
  const minutes = Math.floor((now - instant) / 60_000);
  if (minutes < 1) return 'Less than 1 min ago';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} hr ago` : `${Math.floor(hours / 24)} d ago`;
}

const profiles: Readonly<Record<string, string>> = {
  community: 'Freshwater community', planted_community: 'Planted freshwater community',
  planted_low_tech: 'Low-tech planted freshwater', planted_co2: 'CO₂ planted freshwater',
  shrimp: 'Freshwater shrimp', large_exotic: 'Large / exotic freshwater'
};
export function aquariumContext(tank: { profile?: string; location?: { city?: string; countryCode?: string } }): string {
  const profile = tank.profile && Object.hasOwn(profiles, tank.profile) ? profiles[tank.profile] : 'Profile not recorded';
  const location = [tank.location?.city, tank.location?.countryCode].filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map(x => x.trim()).join(', ');
  return `${profile} · ${location || 'Location not recorded'}`;
}
export function volumeDisplay(tank: { volumeLitres: number; volumeBasis?: string }): { value: string; basis: string } {
  if (!Number.isFinite(tank.volumeLitres) || tank.volumeLitres <= 0) return { value: '—', basis: 'Volume needs verification' };
  const basis = tank.volumeBasis;
  return { value: `${basis === 'estimated_working_volume' || basis === 'gross_external_estimate' ? '~' : ''}${tank.volumeLitres} L`,
    basis: basis === 'gross_external_estimate' ? 'Gross external estimate · not working water volume' : basis === 'estimated_working_volume' ? 'Estimated working volume' : basis === 'confirmed_fill_volume' ? 'Recorded confirmed fill volume' : 'Recorded volume · basis unconfirmed' };
}
