// U.S. Department of State Visa Bulletin data.
// Source: https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin.html
// Dates use the State Department's DDMMMYY format ("01JAN16"); "C" = Current, "U" = Unavailable.

// The State Dept bulletin officially lists five columns. El Salvador, Guatemala,
// and Honduras don't have separate columns — they fall under "All Chargeability"
// unless the bulletin explicitly carves them out (which has happened for F4
// during retrogression years). The render layer falls back to `all` when a
// per-row override isn't present.
export const CHARGEABILITY_AREAS = [
  { key: 'all',         label: 'Worldwide',          shortLabel: 'Worldwide',  group: 'official', tooltip: 'All chargeability areas except those listed' },
  { key: 'china',       label: 'China',              shortLabel: 'China',      group: 'official', tooltip: 'China — mainland born' },
  { key: 'india',       label: 'India',              shortLabel: 'India',      group: 'official' },
  { key: 'mexico',      label: 'Mexico',             shortLabel: 'Mexico',     group: 'official' },
  { key: 'philippines', label: 'Philippines',        shortLabel: 'Philippines', group: 'official' },
  { key: 'salvador',    label: 'El Salvador',        shortLabel: 'El Salvador', group: 'central-america', fallbackTo: 'all' },
  { key: 'guatemala',   label: 'Guatemala',          shortLabel: 'Guatemala',   group: 'central-america', fallbackTo: 'all' },
  { key: 'honduras',    label: 'Honduras',           shortLabel: 'Honduras',    group: 'central-america', fallbackTo: 'all' },
];

/** Read a cell with chargeability fallback. */
export function getCellValue(row, area) {
  if (!row) return undefined;
  const direct = row[area.key];
  if (direct !== undefined) return direct;
  if (area.fallbackTo) return row[area.fallbackTo];
  return undefined;
}

// ── Date / movement helpers ───────────────────────────────────────────────
const _MONTHS = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };

export function parseBulletinDate(value) {
  if (!value || value === 'C' || value === 'U') return null;
  const m = /^(\d{2})([A-Z]{3})(\d{2})$/.exec(value);
  if (!m) return null;
  const [, day, mon, yr] = m;
  const year = Number(yr) < 50 ? 2000 + Number(yr) : 1900 + Number(yr);
  return new Date(Date.UTC(year, _MONTHS[mon] ?? 0, Number(day)));
}

export function formatBulletinDate(value) {
  if (value === 'C') return 'Current';
  if (value === 'U') return 'Unavailable';
  const d = parseBulletinDate(value);
  if (!d) return value || '—';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Compares a current-bulletin cell to the previous month's cell.
 * Returns:
 *   { direction: 'forward' | 'backward' | 'same' | 'unknown',
 *     days:      integer | null    (positive = advanced, negative = retrogressed),
 *     label:     string             ('+14d', '+2mo 14d', '+1y 3mo 5d', 'Now Current', 'Retrogressed', '') }
 *
 * The label is built from calendar-aware year/month/day arithmetic so partial-month
 * advances are visible (e.g. a 75-day jump reads "+2mo 14d", not just "+2mo").
 */
export function compareBulletinCells(current, previous) {
  if (current === undefined || previous === undefined) return { direction: 'unknown', days: null, label: '' };
  if (current === previous) return { direction: 'same', days: 0, label: '' };
  if (current === 'C' && previous !== 'C') return { direction: 'forward', days: null, label: 'Now Current' };
  if (previous === 'C' && current !== 'C') return { direction: 'backward', days: null, label: 'Retrogressed' };
  // "U" (Unavailable) has no date to diff against, but the direction is clear:
  // gaining a cutoff is an advance, losing one is a retrogression.
  if (previous === 'U') return { direction: 'forward', days: null, label: 'Now Available' };
  if (current === 'U') return { direction: 'backward', days: null, label: 'Unavailable' };
  const c = parseBulletinDate(current);
  const p = parseBulletinDate(previous);
  if (!c || !p) return { direction: 'unknown', days: null, label: '' };
  const days = Math.round((c.getTime() - p.getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return { direction: 'same', days: 0, label: '' };
  const direction = days > 0 ? 'forward' : 'backward';
  const sign = days > 0 ? '+' : '−';
  const [earlier, later] = days > 0 ? [p, c] : [c, p];
  let years = later.getUTCFullYear() - earlier.getUTCFullYear();
  let months = later.getUTCMonth() - earlier.getUTCMonth();
  let dayDiff = later.getUTCDate() - earlier.getUTCDate();
  if (dayDiff < 0) {
    months -= 1;
    // Days in the month immediately before `later` (day 0 of current month).
    const borrow = new Date(Date.UTC(later.getUTCFullYear(), later.getUTCMonth(), 0)).getUTCDate();
    dayDiff += borrow;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const parts = [];
  if (years > 0)   parts.push(`${years}y`);
  if (months > 0)  parts.push(`${months}mo`);
  if (dayDiff > 0) parts.push(`${dayDiff}d`);
  const label = `${sign}${parts.join(' ')}`;
  return { direction, days, label };
}

export const FAMILY_CATEGORIES = [
  { key: 'F1',  label: 'F1',  description: 'Unmarried sons & daughters of U.S. citizens' },
  { key: 'F2A', label: 'F2A', description: 'Spouses & children (under 21) of LPRs' },
  { key: 'F2B', label: 'F2B', description: 'Unmarried sons & daughters (21+) of LPRs' },
  { key: 'F3',  label: 'F3',  description: 'Married sons & daughters of U.S. citizens' },
  { key: 'F4',  label: 'F4',  description: 'Brothers & sisters of adult U.S. citizens' },
];

export const EMPLOYMENT_CATEGORIES = [
  { key: 'EB1',           label: 'EB-1', description: 'Priority workers' },
  { key: 'EB2',           label: 'EB-2', description: 'Advanced degree / exceptional ability' },
  { key: 'EB3',           label: 'EB-3', description: 'Skilled workers & professionals' },
  { key: 'EB3_OTHER',     label: 'EB-3 Other Workers', description: 'Unskilled labor (other workers)' },
  { key: 'EB4',           label: 'EB-4', description: 'Special immigrants' },
  { key: 'EB4_RELIGIOUS', label: 'EB-4 Certain Religious Workers', description: 'Non-minister religious workers (SR)' },
  { key: 'EB5_UNRESERVED', label: 'EB-5 Unreserved', description: 'C5 / T5 — non-set-aside investors' },
  { key: 'EB5_RURAL',      label: 'EB-5 Rural (20%)', description: 'Set-aside: rural area investments' },
  { key: 'EB5_HIGH_UNEMP', label: 'EB-5 High Unemployment (10%)', description: 'Set-aside: targeted employment area' },
  { key: 'EB5_INFRA',      label: 'EB-5 Infrastructure (2%)', description: 'Set-aside: infrastructure projects' },
];

// ────────────────────────────────────────────────────────────────────────────
// DECEMBER 2026 — current bulletin (manual population from the official page)
// ────────────────────────────────────────────────────────────────────────────
// Number 21, Volume XI (demand cutoff November 13, 2026). Zero retrogressions.
//
// Employment is unchanged from November on both charts except EB-5 Unreserved
// China (01DEC16 → 01JAN17 on Final Action). Family movement is modest:
// F2A 22OCT26 → 22NOV26 (still "C" on Dates for Filing), F4 India
// (FAD 15DEC06 → 15FEB07, DFF 01FEB07 → 15AUG07), F3 Philippines
// 22JUL06 → 01AUG06, F4 Philippines 15MAY08 → 15MAY09, F3 Mexico
// 15JUL01 → 15JUL02.
//
// Section B carries a retrogression warning — surfaced to users via `advisory`.
export const visaBulletinDecember2026 = {
  month: 'December',
  year: 2026,
  label: 'December 2026',
  // The page gives no separate publish date; the November 13 demand cutoff is
  // the date the bulletin itself carries, so it anchors the staleness alarm.
  publishedDate: '2026-11-13',
  // Manually populated from the official travel.state.gov December 2026
  // bulletin, because the automated proxy/archive paths cannot reach
  // Cloudflare-fronted DoS from CI.
  fetchSource: 'manual',
  fetchedAt: '2026-12-03T02:01:55.857Z',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2027/visa-bulletin-for-december-2026.html',
  // USCIS AoS filing-chart designation confirmed at uscis.gov/visabulletininfo:
  // Family → Dates for Filing, Employment → Dates for Filing (same as Oct/Nov).
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'datesForFiling',
  },
  // Optional bulletin-level advisory: { en, es, severity: 'info' | 'warning' }.
  // A faithful summary of the bulletin's own text, not legal advice. Omit it
  // in months without one and the dashboard renders nothing.
  advisory: {
    severity: 'warning',
    en: 'The State Department notes that immigrant visa issuance rates have decreased following Presidential Proclamations 10949 and 10998. Retrogression may be necessary in upcoming months — if your priority date is current now, consider acting sooner rather than later.',
    es: 'El Departamento de Estado indica que las tasas de emisión de visas de inmigrante han disminuido tras las Proclamaciones Presidenciales 10949 y 10998. Puede ser necesaria una retrogresión en los próximos meses — si su fecha de prioridad está vigente ahora, considere actuar cuanto antes.',
  },
  family: {
    finalActionDates: {
      F1:  { all: '22JAN21', china: '22JAN21', india: '22JAN21', mexico: '22SEP08', philippines: '01NOV13' },
      F2A: { all: '22NOV26', china: '22NOV26', india: '22NOV26', mexico: '22MAY26', philippines: '22NOV26' },
      F2B: { all: '22AUG20', china: '22AUG20', india: '22AUG20', mexico: '15MAY10', philippines: '01OCT13' },
      F3:  { all: '22OCT15', china: '22OCT15', india: '22OCT15', mexico: '15JUL02', philippines: '01AUG06' },
      F4:  { all: '22OCT12', china: '22OCT12', india: '15FEB07', mexico: '22APR01', philippines: '15MAY09' },
    },
    datesForFiling: {
      F1:  { all: '01FEB21', china: '01FEB21', india: '01FEB21', mexico: '01DEC08', philippines: '22APR15' },
      F2A: { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      F2B: { all: '01SEP20', china: '01SEP20', india: '01SEP20', mexico: '22MAR11', philippines: '01OCT14' },
      F3:  { all: '01NOV15', china: '01NOV15', india: '01NOV15', mexico: '01DEC02', philippines: '22OCT06' },
      F4:  { all: '01NOV12', china: '01NOV12', india: '15AUG07', mexico: '30APR01', philippines: '15NOV09' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C'      , china: '01AUG23', india: '01FEB23', mexico: 'C'      , philippines: 'C' },
      EB2:            { all: '01APR25', china: '01OCT21', india: '01NOV13', mexico: '01APR25', philippines: '01APR25' },
      EB3:            { all: '15JUN24', china: '22JAN22', india: '22JAN14', mexico: '15JUN24', philippines: '15AUG23' },
      EB3_OTHER:      { all: '01JUN22', china: '01OCT19', india: '22JAN14', mexico: '01JUN22', philippines: '01JAN22' },
      EB4:            { all: '15DEC22', china: '15DEC22', india: '15DEC22', mexico: '15DEC22', philippines: '15DEC22' },
      EB4_RELIGIOUS:  { all: '15DEC22', china: '15DEC22', india: '15DEC22', mexico: '15DEC22', philippines: '15DEC22' },
      EB5_UNRESERVED: { all: 'C'      , china: '01JAN17', india: '01DEC23', mexico: 'C'      , philippines: 'C' },
      EB5_RURAL:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_INFRA:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C'      , china: '01JUL24', india: '01JUL24', mexico: 'C'      , philippines: 'C' },
      EB2:            { all: '15MAR26', china: '01JAN23', india: '15JAN15', mexico: '15MAR26', philippines: '15MAR26' },
      EB3:            { all: '01AUG24', china: '01APR24', india: '15JAN15', mexico: '01AUG24', philippines: '01JAN24' },
      EB3_OTHER:      { all: '01JUL22', china: '01OCT20', india: '15JAN15', mexico: '01JUL22', philippines: '01JUN22' },
      EB4:            { all: '01JAN25', china: '01JAN25', india: '01JAN25', mexico: '01JAN25', philippines: '01JAN25' },
      EB4_RELIGIOUS:  { all: '01JAN25', china: '01JAN25', india: '01JAN25', mexico: '01JAN25', philippines: '01JAN25' },
      EB5_UNRESERVED: { all: 'C'      , china: '01MAR21', india: '01MAY24', mexico: 'C'      , philippines: 'C' },
      EB5_RURAL:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_INFRA:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// NOVEMBER 2026 — kept for month-over-month comparison (manual, official page)
// ────────────────────────────────────────────────────────────────────────────
// Number 20, Volume XI (demand cutoff October 5, 2026). Zero retrogressions.
//
// October's Rest-of-World employment retrogression partially reverses on
// Final Action: EB-2 01JAN25 → 01APR25, EB-3 15MAY24 → 15JUN24,
// EB-3 Other Workers 01JAN22 → 01JUN22. Family F1/F2B/F3/F4 (worldwide)
// advance a full year on both charts; F2A Final Action 22SEP26 → 22OCT26
// (still "C" on Dates for Filing). EB-2 and EB-5 Unreserved India hold their
// October Final Action dates (01NOV13 / 01DEC23) — no return to "U".
export const visaBulletinNovember2026 = {
  month: 'November',
  year: 2026,
  label: 'November 2026',
  // The page gives no separate publish date; the October 5 demand cutoff is
  // the date the bulletin itself carries, so it anchors the staleness alarm.
  publishedDate: '2026-10-05',
  // Manually populated from the official travel.state.gov November 2026
  // bulletin, because the automated proxy/archive paths cannot reach
  // Cloudflare-fronted DoS from CI.
  fetchSource: 'manual',
  fetchedAt: '2026-10-27T00:48:45.552Z',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2027/visa-bulletin-for-november-2026.html',
  // USCIS AoS filing-chart designation: carried forward from October
  // (Family → Dates for Filing, Employment → Dates for Filing) pending
  // confirmation at uscis.gov/visabulletininfo.
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'datesForFiling',
  },
  family: {
    finalActionDates: {
      F1:  { all: '22JAN21', china: '22JAN21', india: '22JAN21', mexico: '22SEP08', philippines: '01NOV13' },
      F2A: { all: '22OCT26', china: '22OCT26', india: '22OCT26', mexico: '22APR26', philippines: '22OCT26' },
      F2B: { all: '22AUG20', china: '22AUG20', india: '22AUG20', mexico: '15MAY10', philippines: '01OCT13' },
      F3:  { all: '22OCT15', china: '22OCT15', india: '22OCT15', mexico: '15JUL01', philippines: '22JUL06' },
      F4:  { all: '22OCT12', china: '22OCT12', india: '15DEC06', mexico: '22APR01', philippines: '15MAY08' },
    },
    datesForFiling: {
      F1:  { all: '01FEB21', china: '01FEB21', india: '01FEB21', mexico: '01DEC08', philippines: '22APR15' },
      F2A: { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      F2B: { all: '01SEP20', china: '01SEP20', india: '01SEP20', mexico: '22MAR11', philippines: '01OCT14' },
      F3:  { all: '01NOV15', china: '01NOV15', india: '01NOV15', mexico: '01DEC02', philippines: '22OCT06' },
      F4:  { all: '01NOV12', china: '01NOV12', india: '01FEB07', mexico: '30APR01', philippines: '22MAR09' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C'      , china: '01AUG23', india: '01FEB23', mexico: 'C'      , philippines: 'C' },
      EB2:            { all: '01APR25', china: '01OCT21', india: '01NOV13', mexico: '01APR25', philippines: '01APR25' },
      EB3:            { all: '15JUN24', china: '22JAN22', india: '22JAN14', mexico: '15JUN24', philippines: '15AUG23' },
      EB3_OTHER:      { all: '01JUN22', china: '01OCT19', india: '22JAN14', mexico: '01JUN22', philippines: '01JAN22' },
      EB4:            { all: '15DEC22', china: '15DEC22', india: '15DEC22', mexico: '15DEC22', philippines: '15DEC22' },
      EB4_RELIGIOUS:  { all: '15DEC22', china: '15DEC22', india: '15DEC22', mexico: '15DEC22', philippines: '15DEC22' },
      EB5_UNRESERVED: { all: 'C'      , china: '01DEC16', india: '01DEC23', mexico: 'C'      , philippines: 'C' },
      EB5_RURAL:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_INFRA:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C'      , china: '01JUL24', india: '01JUL24', mexico: 'C'      , philippines: 'C' },
      EB2:            { all: '15MAR26', china: '01JAN23', india: '15JAN15', mexico: '15MAR26', philippines: '15MAR26' },
      EB3:            { all: '01AUG24', china: '01APR24', india: '15JAN15', mexico: '01AUG24', philippines: '01JAN24' },
      EB3_OTHER:      { all: '01JUL22', china: '01OCT20', india: '15JAN15', mexico: '01JUL22', philippines: '01JUN22' },
      EB4:            { all: '01JAN25', china: '01JAN25', india: '01JAN25', mexico: '01JAN25', philippines: '01JAN25' },
      EB4_RELIGIOUS:  { all: '01JAN25', china: '01JAN25', india: '01JAN25', mexico: '01JAN25', philippines: '01JAN25' },
      EB5_UNRESERVED: { all: 'C'      , china: '01MAR21', india: '01MAY24', mexico: 'C'      , philippines: 'C' },
      EB5_RURAL:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
      EB5_INFRA:      { all: 'C'      , china: 'C'      , india: 'C'      , mexico: 'C'      , philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// OCTOBER 2026 — kept for month-over-month comparison (manual, official PDF)
// ────────────────────────────────────────────────────────────────────────────
// First month of FY2027 (Number 19, Volume XI, CA/VO September 4, 2026).
//
// India's split treatment ENDS: EB-2 and EB-5 Unreserved India now carry real
// Final Action cutoffs (01NOV13 / 01DEC23) instead of "U".
//
// Rest-of-World employment RETROGRESSED on Final Action to stay within FY2027
// quarterly limits (stated explicitly in Section B): EB-2 C → 01JAN25,
// EB-3 01SEP24 → 15MAY24, EB-3 Other Workers 01APR22 → 01JAN22.
// F2A Final Action advanced 22AUG26 → 22SEP26 (still "C" on Dates for Filing);
// Philippines advanced notably across F1, F3 and F4.
//
// SR (EB-4 Certain Religious Workers): category extended through
// December 11, 2026 by H.R. 6500. The data model has no per-category notes
// field, so the caveat lives here.
export const visaBulletinOctober2026 = {
  month: 'October',
  year: 2026,
  label: 'October 2026',
  publishedDate: '2026-09-04',
  // Manually populated from the official travel.state.gov October 2026
  // bulletin PDF, because the automated proxy/archive paths cannot reach
  // Cloudflare-fronted DoS from CI.
  fetchSource: 'manual',
  fetchedAt: '2026-10-01T23:59:45.402Z',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2027/visa-bulletin-for-october-2026.html',
  // USCIS AoS filing-chart designation confirmed at uscis.gov/visabulletininfo:
  // Family → Dates for Filing, Employment → Dates for Filing (employment
  // switches away from Final Action Dates this month).
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'datesForFiling',
  },
  family: {
    finalActionDates: {
      F1:  { all: '22JAN20' , china: '22JAN20' , india: '22JAN20' , mexico: '08SEP08' , philippines: '01NOV13' },
      F2A: { all: '22SEP26' , china: '22SEP26' , india: '22SEP26' , mexico: '22MAR26' , philippines: '22SEP26' },
      F2B: { all: '22AUG19' , china: '22AUG19' , india: '22AUG19' , mexico: '15MAY10' , philippines: '01OCT13' },
      F3:  { all: '22OCT14' , china: '22OCT14' , india: '22OCT14' , mexico: '01JUL01' , philippines: '22JUL06' },
      F4:  { all: '22OCT11' , china: '22OCT11' , india: '15DEC06' , mexico: '22APR01' , philippines: '15MAY08' },
    },
    datesForFiling: {
      F1:  { all: '01FEB20' , china: '01FEB20' , india: '01FEB20' , mexico: '01DEC08' , philippines: '22APR15' },
      F2A: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      F2B: { all: '01SEP19' , china: '01SEP19' , india: '01SEP19' , mexico: '22MAR11' , philippines: '01OCT14' },
      F3:  { all: '01NOV14' , china: '01NOV14' , india: '01NOV14' , mexico: '01DEC02' , philippines: '22OCT06' },
      F4:  { all: '01NOV11' , china: '01NOV11' , india: '01FEB07' , mexico: '30APR01' , philippines: '22MAR09' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C'       , china: '01JUL23' , india: '01FEB23' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: '01JAN25' , china: '01OCT21' , india: '01NOV13' , mexico: '01JAN25' , philippines: '01JAN25' },
      EB3:            { all: '15MAY24' , china: '08JAN22' , india: '01JAN14' , mexico: '15MAY24' , philippines: '15AUG23' },
      EB3_OTHER:      { all: '01JAN22' , china: '01OCT19' , india: '01JAN14' , mexico: '01JAN22' , philippines: '01JAN22' },
      EB4:            { all: '15DEC22' , china: '15DEC22' , india: '15DEC22' , mexico: '15DEC22' , philippines: '15DEC22' },
      EB4_RELIGIOUS:  { all: '15DEC22' , china: '15DEC22' , india: '15DEC22' , mexico: '15DEC22' , philippines: '15DEC22' },
      EB5_UNRESERVED: { all: 'C'       , china: '01DEC16' , india: '01DEC23' , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C'       , china: '01JUL24' , india: '01JUL24' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: '15MAR26' , china: '01JAN23' , india: '15JAN15' , mexico: '15MAR26' , philippines: '15MAR26' },
      EB3:            { all: '01AUG24' , china: '01APR24' , india: '15JAN15' , mexico: '01AUG24' , philippines: '01JAN24' },
      EB3_OTHER:      { all: '01JUN22' , china: '01OCT20' , india: '15JAN15' , mexico: '01JUN22' , philippines: '01JUN22' },
      EB4:            { all: '01JAN25' , china: '01JAN25' , india: '01JAN25' , mexico: '01JAN25' , philippines: '01JAN25' },
      EB4_RELIGIOUS:  { all: '01JAN25' , china: '01JAN25' , india: '01JAN25' , mexico: '01JAN25' , philippines: '01JAN25' },
      EB5_UNRESERVED: { all: 'C'       , china: '01MAR21' , india: '01MAY24' , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// SEPTEMBER 2026 — kept for month-over-month comparison (manual, official screenshots)
// ────────────────────────────────────────────────────────────────────────────
// Final month of FY2026: large family-sponsored advances across the board
// (F1 +13mo, F2B +19mo, F3 +29mo, F4 +25mo on Final Action). Employment is
// essentially flat vs. August — only EB-4 and EB-4 Certain Religious Workers
// moved (15OCT22 → 15DEC22).
//
// India keeps its split treatment: "U" (Unavailable) on Final Action for EB-2
// and EB-5 Unreserved, but a real date on Dates for Filing (15JAN15 / 01MAY24).
// The two tables are stored independently — never derive one from the other.
export const visaBulletinSeptember2026 = {
  month: 'September',
  year: 2026,
  label: 'September 2026',
  publishedDate: '2026-08-22',
  // Manually populated from the official travel.state.gov September 2026
  // bulletin, because the automated proxy/archive paths cannot reach
  // Cloudflare-fronted DoS from CI.
  fetchSource: 'manual',
  fetchedAt: '2026-08-22T17:50:04.780Z',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2026/visa-bulletin-for-september-2026.html',
  // USCIS AoS filing-chart designation: default carried forward from August
  // (Family → Dates for Filing, Employment → Final Action Dates). Flip these
  // if uscis.gov/visabulletininfo shows a different September designation.
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'finalActionDates',
  },
  family: {
    finalActionDates: {
      F1:  { all: '22JAN20' , china: '22JAN20' , india: '22JAN20' , mexico: '01JAN08' , philippines: '01MAY13' },
      F2A: { all: '22AUG26' , china: '22AUG26' , india: '22AUG26' , mexico: '22AUG25' , philippines: '22AUG26' },
      F2B: { all: '22AUG19' , china: '22AUG19' , india: '22AUG19' , mexico: '15FEB09' , philippines: '01JUN13' },
      F3:  { all: '22OCT14' , china: '22OCT14' , india: '22OCT14' , mexico: '01JUL01' , philippines: '22FEB06' },
      F4:  { all: '22OCT11' , china: '22OCT11' , india: '01NOV06' , mexico: '08APR01' , philippines: '22AUG07' },
    },
    datesForFiling: {
      F1:  { all: '01FEB20' , china: '01FEB20' , india: '01FEB20' , mexico: '01DEC08' , philippines: '22APR15' },
      F2A: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      F2B: { all: '01SEP19' , china: '01SEP19' , india: '01SEP19' , mexico: '15MAY10' , philippines: '01OCT13' },
      F3:  { all: '01NOV14' , china: '01NOV14' , india: '01NOV14' , mexico: '15JUL01' , philippines: '08AUG06' },
      F4:  { all: '01NOV11' , china: '01NOV11' , india: '15DEC06' , mexico: '30APR01' , philippines: '22MAR08' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C'       , china: '01JUL23' , india: '15OCT22' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: 'C'       , china: '01SEP21' , india: 'U'       , mexico: 'C'       , philippines: 'C' },
      EB3:            { all: '01SEP24' , china: '01JAN22' , india: '01JAN14' , mexico: '01SEP24' , philippines: '01AUG23' },
      EB3_OTHER:      { all: '01APR22' , china: '01MAY19' , india: '01JAN14' , mexico: '01APR22' , philippines: '01DEC21' },
      EB4:            { all: '15DEC22' , china: '15DEC22' , india: '15DEC22' , mexico: '15DEC22' , philippines: '15DEC22' },
      EB4_RELIGIOUS:  { all: '15DEC22' , china: '15DEC22' , india: '15DEC22' , mexico: '15DEC22' , philippines: '15DEC22' },
      EB5_UNRESERVED: { all: 'C'       , china: '01DEC16' , india: 'U'       , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C'       , china: '01DEC23' , india: '01DEC23' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: 'C'       , china: '01JAN22' , india: '15JAN15' , mexico: 'C'       , philippines: 'C' },
      EB3:            { all: 'C'       , china: '08JAN22' , india: '15JAN15' , mexico: 'C'       , philippines: '01JAN24' },
      EB3_OTHER:      { all: '01AUG22' , china: '01OCT19' , india: '15JAN15' , mexico: '01AUG22' , philippines: '01AUG22' },
      EB4:            { all: '01JAN23' , china: '01JAN23' , india: '01JAN23' , mexico: '01JAN23' , philippines: '01JAN23' },
      EB4_RELIGIOUS:  { all: '01JAN23' , china: '01JAN23' , india: '01JAN23' , mexico: '01JAN23' , philippines: '01JAN23' },
      EB5_UNRESERVED: { all: 'C'       , china: '01MAR17' , india: '01MAY24' , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// AUGUST 2026 — kept for month-over-month comparison
// ────────────────────────────────────────────────────────────────────────────
export const visaBulletinAugust2026 = {
  month: 'August',
  year: 2026,
  label: 'August 2026',
  publishedDate: '2026-07-21',
  // Manually populated from the official travel.state.gov August 2026 bulletin,
  // cross-verified cell-by-cell against uscis.gov/visabulletininfo, because the
  // automated proxy/archive paths cannot reach Cloudflare-fronted DoS from CI.
  fetchSource: 'manual',
  fetchedAt: '2026-07-21T00:47:49.119Z',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2026/visa-bulletin-for-august-2026.html',
  // USCIS AoS filing-chart designation confirmed at uscis.gov/visabulletininfo:
  // Family → Dates for Filing, Employment → Final Action Dates.
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'finalActionDates',
  },
  family: {
    finalActionDates: {
      F1:  { all: '15DEC18' , china: '15DEC18' , india: '15DEC18' , mexico: '01DEC07' , philippines: '01MAY13' },
      F2A: { all: '22JUL26' , china: '22JUL26' , india: '22JUL26' , mexico: '22JUL25' , philippines: '22JUL26' },
      F2B: { all: '01JAN18' , china: '01JAN18' , india: '01JAN18' , mexico: '15FEB09' , philippines: '01JUN13' },
      F3:  { all: '15MAY12' , china: '15MAY12' , india: '15MAY12' , mexico: '01JUL01' , philippines: '22FEB06' },
      F4:  { all: '01SEP09' , china: '01SEP09' , india: '01NOV06' , mexico: '08APR01' , philippines: '01AUG07' },
    },
    datesForFiling: {
      F1:  { all: '15JUN19' , china: '15JUN19' , india: '15JUN19' , mexico: '01DEC08' , philippines: '22APR15' },
      F2A: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      F2B: { all: '01JAN19' , china: '01JAN19' , india: '01JAN19' , mexico: '15MAY10' , philippines: '01OCT13' },
      F3:  { all: '01MAR13' , china: '01MAR13' , india: '01MAR13' , mexico: '15JUL01' , philippines: '08AUG06' },
      F4:  { all: '22JUN10' , china: '22JUN10' , india: '15DEC06' , mexico: '30APR01' , philippines: '22MAR08' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C'       , china: '01JUL23' , india: '15OCT22' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: 'C'       , china: '01SEP21' , india: 'U'       , mexico: 'C'       , philippines: 'C' },
      EB3:            { all: '01SEP24' , china: '01JAN22' , india: '01JAN14' , mexico: '01SEP24' , philippines: '01AUG23' },
      EB3_OTHER:      { all: '01APR22' , china: '01MAY19' , india: '01JAN14' , mexico: '01APR22' , philippines: '01DEC21' },
      EB4:            { all: '15OCT22' , china: '15OCT22' , india: '15OCT22' , mexico: '15OCT22' , philippines: '15OCT22' },
      EB4_RELIGIOUS:  { all: '15OCT22' , china: '15OCT22' , india: '15OCT22' , mexico: '15OCT22' , philippines: '15OCT22' },
      EB5_UNRESERVED: { all: 'C'       , china: '01DEC16' , india: 'U'       , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C'       , china: '01DEC23' , india: '01DEC23' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: 'C'       , china: '01JAN22' , india: '15JAN15' , mexico: 'C'       , philippines: 'C' },
      EB3:            { all: 'C'       , china: '08JAN22' , india: '15JAN15' , mexico: 'C'       , philippines: '01JAN24' },
      EB3_OTHER:      { all: '01AUG22' , china: '01OCT19' , india: '15JAN15' , mexico: '01AUG22' , philippines: '01AUG22' },
      EB4:            { all: '01JAN23' , china: '01JAN23' , india: '01JAN23' , mexico: '01JAN23' , philippines: '01JAN23' },
      EB4_RELIGIOUS:  { all: '01JAN23' , china: '01JAN23' , india: '01JAN23' , mexico: '01JAN23' , philippines: '01JAN23' },
      EB5_UNRESERVED: { all: 'C'       , china: '01MAR17' , india: '01MAY24' , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// JULY 2026 — auto-generated by scripts/fetch-visa-bulletin.js
// ────────────────────────────────────────────────────────────────────────────
export const visaBulletinJuly2026 = {
  month: 'July',
  year: 2026,
  label: 'July 2026',
  publishedDate: '2026-06-16',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2026/visa-bulletin-for-july-2026.html',
  // NOTE: USCIS adjustment-of-status filing chart designation is NOT part of
  // the bulletin HTML. Verify at https://www.uscis.gov/visabulletininfo and
  // adjust this block by hand if it differs from the conservative defaults.
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'finalActionDates',
  },
  family: {
    finalActionDates: {
      F1:  { all: '01FEB18' , china: '01FEB18' , india: '01FEB18' , mexico: '08NOV07' , philippines: '01MAY13' },
      F2A: { all: '01JAN25' , china: '01JAN25' , india: '01JAN25' , mexico: '01JAN24' , philippines: '01JAN25' },
      F2B: { all: '22NOV17' , china: '22NOV17' , india: '22NOV17' , mexico: '15FEB09' , philippines: '15MAY13' },
      F3:  { all: '15APR12' , china: '15APR12' , india: '15APR12' , mexico: '01JUN01' , philippines: '22FEB06' },
      F4:  { all: '01JAN09' , china: '01JAN09' , india: '01NOV06' , mexico: '08APR01' , philippines: '01AUG07' },
    },
    datesForFiling: {
      F1:  { all: '01JAN19' , china: '01JAN19' , india: '01JAN19' , mexico: '01OCT08' , philippines: '22APR15' },
      F2A: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      F2B: { all: '08JUN18' , china: '08JUN18' , india: '08JUN18' , mexico: '15MAY10' , philippines: '01OCT13' },
      F3:  { all: '08DEC12' , china: '08DEC12' , india: '08DEC12' , mexico: '15JUL01' , philippines: '08AUG06' },
      F4:  { all: '01MAR10' , china: '01MAR10' , india: '15DEC06' , mexico: '30APR01' , philippines: '22MAR08' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C'       , china: '01JUN23' , india: '15OCT22' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: 'C'       , china: '01SEP21' , india: 'U'       , mexico: 'C'       , philippines: 'C' },
      EB3:            { all: '01AUG24' , china: '22DEC21' , india: '01JAN14' , mexico: '01AUG24' , philippines: '01AUG23' },
      EB3_OTHER:      { all: '01MAR22' , china: '01APR19' , india: '01JAN14' , mexico: '01MAR22' , philippines: '01DEC21' },
      EB4:            { all: '15SEP22' , china: '15SEP22' , india: '15SEP22' , mexico: '15SEP22' , philippines: '15SEP22' },
      EB4_RELIGIOUS:  { all: '15SEP22' , china: '15SEP22' , india: '15SEP22' , mexico: '15SEP22' , philippines: '15SEP22' },
      EB5_UNRESERVED: { all: 'C'       , china: '01DEC16' , india: 'U'       , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C'       , china: '01DEC23' , india: '01DEC23' , mexico: 'C'       , philippines: 'C' },
      EB2:            { all: 'C'       , china: '01JAN22' , india: '15JAN15' , mexico: 'C'       , philippines: 'C' },
      EB3:            { all: 'C'       , china: '01JAN22' , india: '15JAN15' , mexico: 'C'       , philippines: '01JAN24' },
      EB3_OTHER:      { all: '01AUG22' , china: '01OCT19' , india: '15JAN15' , mexico: '01AUG22' , philippines: '01AUG22' },
      EB4:            { all: '01JAN23' , china: '01JAN23' , india: '01JAN23' , mexico: '01JAN23' , philippines: '01JAN23' },
      EB4_RELIGIOUS:  { all: '01JAN23' , china: '01JAN23' , india: '01JAN23' , mexico: '01JAN23' , philippines: '01JAN23' },
      EB5_UNRESERVED: { all: 'C'       , china: '01MAR17' , india: '01MAY24' , mexico: 'C'       , philippines: 'C' },
      EB5_RURAL:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
      EB5_INFRA:      { all: 'C'       , china: 'C'       , india: 'C'       , mexico: 'C'       , philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// JUNE 2026 — current bulletin
// ────────────────────────────────────────────────────────────────────────────
export const visaBulletinJune2026 = {
  month: 'June',
  year: 2026,
  label: 'June 2026',
  publishedDate: '2026-05-04',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2026/visa-bulletin-for-june-2026.html',
  // USCIS designation carried forward from May 2026 (Family → DFF, Employment → FAD).
  // USCIS posts the official June designation at uscis.gov/visabulletininfo — flip
  // these fields if USCIS announces a change.
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'finalActionDates',
  },
  family: {
    finalActionDates: {
      F1:  { all: '01SEP17', china: '01SEP17', india: '01SEP17', mexico: '08NOV07', philippines: '01MAY13' },
      F2A: { all: '01JAN25', china: '01JAN25', india: '01JAN25', mexico: '01JAN24', philippines: '01JAN25' },
      F2B: { all: '22SEP17', china: '22SEP17', india: '22SEP17', mexico: '15FEB09', philippines: '08APR13' },
      F3:  { all: '15FEB12', china: '15FEB12', india: '15FEB12', mexico: '01MAY01', philippines: '22NOV05' },
      F4:  { all: '08NOV08', china: '08NOV08', india: '01NOV06', mexico: '08APR01', philippines: '15JUL07' },
    },
    datesForFiling: {
      F1:  { all: '01OCT18', china: '01OCT18', india: '01OCT18', mexico: '01OCT08', philippines: '22APR15' },
      F2A: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      F2B: { all: '22MAR18', china: '22MAR18', india: '22MAR18', mexico: '15MAY10', philippines: '01OCT13' },
      F3:  { all: '08DEC12', china: '08DEC12', india: '08DEC12', mexico: '15JUL01', philippines: '08AUG06' },
      F4:  { all: '22DEC09', china: '22DEC09', india: '15DEC06', mexico: '30APR01', philippines: '22MAR08' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C',       china: '01APR23', india: '15DEC22', mexico: 'C',       philippines: 'C' },
      EB2:            { all: 'C',       china: '01SEP21', india: '01SEP13', mexico: 'C',       philippines: 'C' },
      EB3:            { all: '01JUN24', china: '01AUG21', india: '15DEC13', mexico: '01JUN24', philippines: '01AUG23' },
      EB3_OTHER:      { all: '01FEB22', china: '01APR19', india: '15DEC13', mexico: '01FEB22', philippines: '01NOV21' },
      EB4:            { all: '15JUL22', china: '15JUL22', india: '15JUL22', mexico: '15JUL22', philippines: '15JUL22' },
      EB4_RELIGIOUS:  { all: '15JUL22', china: '15JUL22', india: '15JUL22', mexico: '15JUL22', philippines: '15JUL22' },
      EB5_UNRESERVED: { all: 'C',       china: '22SEP16', india: '01MAY22', mexico: 'C',       philippines: 'C' },
      EB5_RURAL:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_INFRA:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C',       china: '01DEC23', india: '01DEC23', mexico: 'C',       philippines: 'C' },
      EB2:            { all: 'C',       china: '01JAN22', india: '15JAN15', mexico: 'C',       philippines: 'C' },
      EB3:            { all: 'C',       china: '01JAN22', india: '15JAN15', mexico: 'C',       philippines: '01JAN24' },
      EB3_OTHER:      { all: '01AUG22', china: '01OCT19', india: '15JAN15', mexico: '01AUG22', philippines: '01AUG22' },
      EB4:            { all: '01JAN23', china: '01JAN23', india: '01JAN23', mexico: '01JAN23', philippines: '01JAN23' },
      EB4_RELIGIOUS:  { all: '01JAN23', china: '01JAN23', india: '01JAN23', mexico: '01JAN23', philippines: '01JAN23' },
      EB5_UNRESERVED: { all: 'C',       china: '01MAR17', india: '01MAY24', mexico: 'C',       philippines: 'C' },
      EB5_RURAL:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_INFRA:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// MAY 2026 — kept for month-over-month comparison
// ────────────────────────────────────────────────────────────────────────────
export const visaBulletinMay2026 = {
  month: 'May',
  year: 2026,
  label: 'May 2026',
  publishedDate: '2026-04-09',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2026/visa-bulletin-for-may-2026.html',
  // USCIS designation for adjustment-of-status filing in May 2026:
  //   Family-sponsored → Dates for Filing
  //   Employment-based → Final Action Dates  (notable shift away from DFF)
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'finalActionDates',
  },
  family: {
    finalActionDates: {
      F1:  { all: '01SEP17', china: '01SEP17', india: '01SEP17', mexico: '15AUG07', philippines: '01MAY13' },
      F2A: { all: '01AUG24', china: '01AUG24', india: '01AUG24', mexico: '01AUG23', philippines: '01AUG24' },
      F2B: { all: '22MAY17', china: '22MAY17', india: '22MAY17', mexico: '15FEB09', philippines: '08APR13' },
      F3:  { all: '15FEB12', china: '15FEB12', india: '15FEB12', mexico: '01MAY01', philippines: '22NOV05' },
      F4:  { all: '15SEP08', china: '15SEP08', india: '01NOV06', mexico: '08APR01', philippines: '15JUL07' },
    },
    datesForFiling: {
      F1:  { all: '01OCT18', china: '01OCT18', india: '01OCT18', mexico: '01OCT08', philippines: '22APR15' },
      F2A: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      F2B: { all: '01JAN18', china: '01JAN18', india: '01JAN18', mexico: '15MAY10', philippines: '01OCT13' },
      F3:  { all: '08DEC12', china: '08DEC12', india: '08DEC12', mexico: '15JUL01', philippines: '08AUG06' },
      F4:  { all: '01SEP09', china: '01SEP09', india: '15DEC06', mexico: '30APR01', philippines: '22MAR08' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C',       china: '01APR23', india: '01APR23', mexico: 'C',       philippines: 'C' },
      EB2:            { all: 'C',       china: '01SEP21', india: '15JUL14', mexico: 'C',       philippines: 'C' },
      EB3:            { all: '01JUN24', china: '15JUN21', india: '15NOV13', mexico: '01JUN24', philippines: '01AUG23' },
      EB3_OTHER:      { all: '01FEB22', china: '01FEB19', india: '15NOV13', mexico: '01FEB22', philippines: '01NOV21' },
      EB4:            { all: '15JUL22', china: '15JUL22', india: '15JUL22', mexico: '15JUL22', philippines: '15JUL22' },
      EB4_RELIGIOUS:  { all: '15JUL22', china: '15JUL22', india: '15JUL22', mexico: '15JUL22', philippines: '15JUL22' },
      EB5_UNRESERVED: { all: 'C',       china: '22SEP16', india: '01MAY22', mexico: 'C',       philippines: 'C' },
      EB5_RURAL:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_INFRA:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C',       china: '01DEC23', india: '01DEC23', mexico: 'C',       philippines: 'C' },
      EB2:            { all: 'C',       china: '01JAN22', india: '15JAN15', mexico: 'C',       philippines: 'C' },
      EB3:            { all: 'C',       china: '01JAN22', india: '15JAN15', mexico: 'C',       philippines: '01JAN24' },
      EB3_OTHER:      { all: '01AUG22', china: '01OCT19', india: '15JAN15', mexico: '01AUG22', philippines: '01AUG22' },
      EB4:            { all: '01JAN23', china: '01JAN23', india: '01JAN23', mexico: '01JAN23', philippines: '01JAN23' },
      EB4_RELIGIOUS:  { all: '01JAN23', china: '01JAN23', india: '01JAN23', mexico: '01JAN23', philippines: '01JAN23' },
      EB5_UNRESERVED: { all: 'C',       china: '01MAR17', india: '01MAY24', mexico: 'C',       philippines: 'C' },
      EB5_RURAL:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_INFRA:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
    },
  },
};

// ────────────────────────────────────────────────────────────────────────────
// APRIL 2026 — kept for month-over-month comparison
// ────────────────────────────────────────────────────────────────────────────
export const visaBulletinApril2026 = {
  month: 'April',
  year: 2026,
  label: 'April 2026',
  publishedDate: '2026-03-12',
  sourceUrl: 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/2026/visa-bulletin-for-april-2026.html',
  uscisFilingChart: {
    family: 'datesForFiling',
    employment: 'datesForFiling',
  },
  family: {
    finalActionDates: {
      F1:  { all: '01MAY17', china: '01MAY17', india: '01MAY17', mexico: '15FEB07', philippines: '01MAY13' },
      F2A: { all: '01FEB24', china: '01FEB24', india: '01FEB24', mexico: '01FEB23', philippines: '01FEB24' },
      F2B: { all: '22MAY17', china: '22MAY17', india: '22MAY17', mexico: '15FEB09', philippines: '08APR13' },
      F3:  { all: '22DEC11', china: '22DEC11', india: '22DEC11', mexico: '01MAY01', philippines: '01JUL05' },
      F4:  { all: '08JUN08', china: '08JUN08', india: '01NOV06', mexico: '08APR01', philippines: '01FEB07' },
    },
    datesForFiling: {
      F1:  { all: '01MAR18', china: '01MAR18', india: '01MAR18', mexico: '15APR08', philippines: '22APR15' },
      F2A: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      F2B: { all: '08AUG17', china: '08AUG17', india: '08AUG17', mexico: '15MAY10', philippines: '01OCT13' },
      F3:  { all: '22NOV12', china: '22NOV12', india: '22NOV12', mexico: '01JUL01', philippines: '15JUL06' },
      F4:  { all: '15MAY09', china: '15MAY09', india: '15DEC06', mexico: '30APR01', philippines: '22MAR08' },
    },
  },
  employment: {
    finalActionDates: {
      EB1:            { all: 'C',       china: '01APR23', india: '01APR23', mexico: 'C',       philippines: 'C' },
      EB2:            { all: 'C',       china: '01SEP21', india: '15JUL14', mexico: 'C',       philippines: 'C' },
      EB3:            { all: '01JUN24', china: '15JUN21', india: '15NOV13', mexico: '01JUN24', philippines: '01AUG23' },
      EB3_OTHER:      { all: '01NOV21', china: '01FEB19', india: '15NOV13', mexico: '01NOV21', philippines: '01NOV21' },
      EB4:            { all: '15JUL22', china: '15JUL22', india: '15JUL22', mexico: '15JUL22', philippines: '15JUL22' },
      EB4_RELIGIOUS:  { all: '15JUL22', china: '15JUL22', india: '15JUL22', mexico: '15JUL22', philippines: '15JUL22' },
      EB5_UNRESERVED: { all: 'C',       china: '01SEP16', india: '01MAY22', mexico: 'C',       philippines: 'C' },
      EB5_RURAL:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_INFRA:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
    },
    datesForFiling: {
      EB1:            { all: 'C',       china: '01DEC23', india: '01DEC23', mexico: 'C',       philippines: 'C' },
      EB2:            { all: 'C',       china: '01JAN22', india: '15JAN15', mexico: 'C',       philippines: 'C' },
      EB3:            { all: 'C',       china: '01JAN22', india: '15JAN15', mexico: 'C',       philippines: '01JAN24' },
      EB3_OTHER:      { all: '01AUG22', china: '01OCT19', india: '15JAN15', mexico: '01AUG22', philippines: '01AUG22' },
      EB4:            { all: '01JAN23', china: '01JAN23', india: '01JAN23', mexico: '01JAN23', philippines: '01JAN23' },
      EB4_RELIGIOUS:  { all: '01JAN23', china: '01JAN23', india: '01JAN23', mexico: '01JAN23', philippines: '01JAN23' },
      EB5_UNRESERVED: { all: 'C',       china: '01OCT16', india: '01MAY22', mexico: 'C',       philippines: 'C' },
      EB5_RURAL:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_HIGH_UNEMP: { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
      EB5_INFRA:      { all: 'C',       china: 'C',       india: 'C',       mexico: 'C',       philippines: 'C' },
    },
  },
};

// Newest first.
export const visaBulletinHistory = [visaBulletinDecember2026, visaBulletinNovember2026, visaBulletinOctober2026, visaBulletinSeptember2026];
export const currentVisaBulletin = visaBulletinDecember2026;
export const previousVisaBulletin = visaBulletinNovember2026;
