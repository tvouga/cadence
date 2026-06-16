/**
 * A curated list of common business timezones with the abbreviations people
 * actually say (ET, CT, CET, …). The browser's full IANA list
 * (Intl.supportedValuesOf('timeZone')) stays available via search as a fallback.
 *
 * Abbreviations are the familiar standard-time labels; the live GMT offset
 * (which tracks DST) is shown alongside in the UI.
 */
export interface CommonZone {
  abbr: string
  name: string
  iana: string
}

export const COMMON_ZONES: CommonZone[] = [
  // Americas
  { abbr: 'HT', name: 'Hawaii', iana: 'Pacific/Honolulu' },
  { abbr: 'AKT', name: 'Alaska', iana: 'America/Anchorage' },
  { abbr: 'PT', name: 'Pacific Time', iana: 'America/Los_Angeles' },
  { abbr: 'MT', name: 'Mountain Time', iana: 'America/Denver' },
  { abbr: 'CT', name: 'Central Time', iana: 'America/Chicago' },
  { abbr: 'ET', name: 'Eastern Time', iana: 'America/New_York' },
  { abbr: 'AT', name: 'Atlantic Time', iana: 'America/Halifax' },
  { abbr: 'BRT', name: 'Brasília', iana: 'America/Sao_Paulo' },
  // Europe & Africa
  { abbr: 'GMT', name: 'UK · London', iana: 'Europe/London' },
  { abbr: 'WET', name: 'Western European', iana: 'Europe/Lisbon' },
  { abbr: 'CET', name: 'Central European', iana: 'Europe/Paris' },
  { abbr: 'EET', name: 'Eastern European', iana: 'Europe/Athens' },
  { abbr: 'MSK', name: 'Moscow', iana: 'Europe/Moscow' },
  { abbr: 'WAT', name: 'West Africa', iana: 'Africa/Lagos' },
  { abbr: 'SAST', name: 'South Africa', iana: 'Africa/Johannesburg' },
  { abbr: 'EAT', name: 'East Africa', iana: 'Africa/Nairobi' },
  // Middle East & Asia
  { abbr: 'GST', name: 'Gulf · Dubai', iana: 'Asia/Dubai' },
  { abbr: 'IST', name: 'India', iana: 'Asia/Kolkata' },
  { abbr: 'PKT', name: 'Pakistan', iana: 'Asia/Karachi' },
  { abbr: 'ICT', name: 'Indochina · Bangkok', iana: 'Asia/Bangkok' },
  { abbr: 'CST', name: 'China', iana: 'Asia/Shanghai' },
  { abbr: 'HKT', name: 'Hong Kong', iana: 'Asia/Hong_Kong' },
  { abbr: 'SGT', name: 'Singapore', iana: 'Asia/Singapore' },
  { abbr: 'JST', name: 'Japan', iana: 'Asia/Tokyo' },
  { abbr: 'KST', name: 'Korea', iana: 'Asia/Seoul' },
  // Oceania
  { abbr: 'AWST', name: 'Australia West · Perth', iana: 'Australia/Perth' },
  { abbr: 'ACST', name: 'Australia Central · Adelaide', iana: 'Australia/Adelaide' },
  { abbr: 'AET', name: 'Australia East · Sydney', iana: 'Australia/Sydney' },
  { abbr: 'NZT', name: 'New Zealand', iana: 'Pacific/Auckland' },
  // Universal
  { abbr: 'UTC', name: 'Coordinated Universal', iana: 'UTC' },
]

/** Look up the friendly abbreviation for an IANA id, if we have one. */
export function abbrFor(iana: string): string | undefined {
  return COMMON_ZONES.find((z) => z.iana === iana)?.abbr
}
