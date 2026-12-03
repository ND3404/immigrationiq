#!/usr/bin/env node
/**
 * Staleness alarm for the Visa Bulletin data.
 *
 * Every bulletin is currently populated by hand (the automated fetcher can't
 * get past Cloudflare from CI), so this is the only thing that notices when a
 * monthly update has been missed.
 *
 * The rule is based on the month the current bulletin COVERS, not on its
 * publishedDate (which is the demand-cutoff date, ~3 weeks before the
 * coverage month starts):
 *
 *   - FAIL    once today is past the last day of the coverage month — we are
 *             serving a bulletin for a month that has ended.
 *             e.g. December 2026 bulletin → fails from January 1, 2027.
 *   - WARNING during the 7 days before that (::warning::, exit 0) — a heads-up
 *             that the next bulletin is due. e.g. December 25–31.
 *   - OK      otherwise.
 *
 * Noise control: the hard fail fires on the FIRST run of each calendar month
 * in which the data is stale. Later runs that month downgrade it to a
 * ::warning:: and exit 0, so a missed update costs one red run (one email) per
 * month instead of one per day. "Already alerted" is read from this
 * workflow's earlier runs via the GitHub API (needs GITHUB_TOKEN with
 * actions: read). If that lookup is unavailable — e.g. running locally — the
 * check fails rather than risk staying silent.
 *
 * Usage:
 *   node scripts/check-bulletin-freshness.js
 *   node scripts/check-bulletin-freshness.js --warn-only        # never fails
 *   node scripts/check-bulletin-freshness.js --today=2027-01-01 # simulate a date
 *
 * Exit codes:
 *   0  fresh, inside the warning window, stale-but-already-alerted, or --warn-only
 *   1  stale (first run this month), or the bulletin's month/year is missing
 */

import { currentVisaBulletin } from '../src/data/visaBulletin.js';

const WARNING_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december'];

const args = process.argv.slice(2);
const warnOnly = args.includes('--warn-only');
const todayArg = args.find((a) => a.startsWith('--today='))?.split('=')[1];

function utcDay(d) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
const fmt = (ms) => new Date(ms).toISOString().slice(0, 10);

const today = todayArg ? new Date(`${todayArg}T00:00:00Z`) : new Date();
if (Number.isNaN(today.getTime())) {
  console.error(`::error::Invalid --today value: ${todayArg}`);
  process.exit(1);
}
const todayUtc = utcDay(today);

const label = currentVisaBulletin?.label ?? '(unlabelled)';
const monthIndex = MONTHS.indexOf(String(currentVisaBulletin?.month ?? '').toLowerCase());
const year = Number(currentVisaBulletin?.year);
if (monthIndex < 0 || !Number.isInteger(year)) {
  console.error(`::error::currentVisaBulletin "${label}" has no valid month/year — cannot assess freshness.`);
  process.exit(1);
}

// Day 0 of the next month = last day of the coverage month.
const lastDayUtc = Date.UTC(year, monthIndex + 1, 0);
const failFromUtc = lastDayUtc + MS_PER_DAY;
const warnFromUtc = failFromUtc - WARNING_DAYS * MS_PER_DAY;

/**
 * True if another run of this workflow, started earlier in the current
 * calendar month, already failed. Returns null when it can't tell.
 */
async function alreadyAlertedThisMonth() {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY || !GITHUB_RUN_ID) return null;
  const api = (path) => fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${path}`, {
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
  }).then((r) => {
    if (!r.ok) throw new Error(`GitHub API ${r.status} for ${path}`);
    return r.json();
  });
  try {
    const run = await api(`/actions/runs/${GITHUB_RUN_ID}`);
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const { workflow_runs: runs = [] } = await api(
      `/actions/workflows/${run.workflow_id}/runs?per_page=100&created=${encodeURIComponent(`>=${monthStart.toISOString()}`)}`,
    );
    const thisRunStart = new Date(run.created_at).getTime();
    return runs.some((r) =>
      r.id !== run.id &&
      r.conclusion === 'failure' &&
      new Date(r.created_at).getTime() < thisRunStart);
  } catch (err) {
    console.log(`[check-bulletin-freshness] Could not read earlier runs (${err.message}).`);
    return null;
  }
}

const coverage = `"${label}" covers ${fmt(Date.UTC(year, monthIndex, 1))} to ${fmt(lastDayUtc)}`;

if (todayUtc >= failFromUtc) {
  const message =
    `Visa bulletin data is STALE: ${coverage}, and today is ${fmt(todayUtc)}. ` +
    'The site is serving a bulletin for a month that has ended — populate the ' +
    'next bulletin in src/data/visaBulletin.js.';
  // process.exitCode rather than process.exit() from here on: exiting
  // abruptly right after fetch() can crash Node on Windows.
  if (warnOnly) {
    console.log(`::warning::${message}`);
  } else if (await alreadyAlertedThisMonth()) {
    console.log(`::warning::${message} (Already failed once this month — not failing again.)`);
  } else {
    console.error(`::error::${message}`);
    process.exitCode = 1;
  }
} else if (todayUtc >= warnFromUtc) {
  const daysLeft = Math.round((failFromUtc - todayUtc) / MS_PER_DAY);
  console.log(
    `::warning::Next visa bulletin is due: ${coverage}. The staleness alarm ` +
    `fails on ${fmt(failFromUtc)} (${daysLeft} day${daysLeft === 1 ? '' : 's'} from ${fmt(todayUtc)}).`,
  );
} else {
  console.log(`[check-bulletin-freshness] OK — ${coverage}; alarm fails on ${fmt(failFromUtc)}.`);
}
