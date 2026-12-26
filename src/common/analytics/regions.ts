/**
 * Where GA4 does not run (BL-0084): it needs consent there, and we do not ask for it. The EEA, the United Kingdom,
 * Switzerland and their territories that have an ISO 3166-1 code of their own.
 * The only copy of these lists: the editor asks /api/analytics-region as well.
 */
const EU_COUNTRIES = [
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
    'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
] as const
const EEA_OUTSIDE_EU = ['IS', 'LI', 'NO'] as const
const UK_AND_SWITZERLAND = ['GB', 'CH'] as const
const TERRITORIES = ['AX', 'GF', 'GP', 'MQ', 'YT', 'RE', 'MF', 'GI', 'GG', 'IM', 'JE', 'SJ'] as const

export const NO_ANALYTICS_COUNTRIES: ReadonlySet<string> = new Set([
    ...EU_COUNTRIES, ...EEA_OUTSIDE_EU, ...UK_AND_SWITZERLAND, ...TERRITORIES,
])

/** Every assigned ISO 3166-1 alpha-2 code. Anything else (XX, ZZ, T1) is an unknown country. */
const ISO_COUNTRIES: ReadonlySet<string> = new Set((
    'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
    'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
    'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
    'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT ' +
    'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
    'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ ' +
    'UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' '))

/** IANA zones of the same countries, with the aliases a browser may report instead. */
export const NO_ANALYTICS_TIMEZONES: readonly string[] = [
    'Europe/Vienna', 'Europe/Brussels', 'Europe/Sofia', 'Europe/Zagreb', 'Asia/Nicosia', 'Asia/Famagusta',
    'Europe/Prague', 'Europe/Copenhagen', 'Europe/Tallinn', 'Europe/Helsinki', 'Europe/Paris', 'Europe/Berlin',
    'Europe/Busingen', 'Europe/Athens', 'Europe/Budapest', 'Europe/Dublin', 'Europe/Rome', 'Europe/Riga',
    'Europe/Vilnius', 'Europe/Luxembourg', 'Europe/Malta', 'Europe/Amsterdam', 'Europe/Warsaw', 'Europe/Lisbon',
    'Atlantic/Madeira', 'Atlantic/Azores', 'Europe/Bucharest', 'Europe/Bratislava', 'Europe/Ljubljana',
    'Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary', 'Europe/Stockholm',
    'Atlantic/Reykjavik', 'Europe/Vaduz', 'Europe/Oslo',
    'Europe/London', 'Europe/Zurich',
    'Europe/Mariehamn', 'America/Cayenne', 'America/Guadeloupe', 'America/Martinique', 'Indian/Mayotte',
    'Indian/Reunion', 'America/Marigot', 'Europe/Gibraltar', 'Europe/Guernsey', 'Europe/Isle_of_Man',
    'Europe/Jersey', 'Arctic/Longyearbyen',
    'Europe/Nicosia', 'Europe/Belfast', 'Atlantic/Jan_Mayen', 'GB', 'GB-Eire', 'Eire', 'Iceland', 'Poland',
    'Portugal', 'CET', 'MET', 'WET', 'EET',
]

/** Null in a missing or unknown country: GA4 does not run, and nothing proves that the visitor is in the list. */
export function isAnalyticsAllowedInCountry(header: string | null): boolean | null {
    const country = header?.trim().toUpperCase() ?? ''
    return ISO_COUNTRIES.has(country) ? !NO_ANALYTICS_COUNTRIES.has(country) : null
}
