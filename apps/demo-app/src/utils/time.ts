/** Millisecond units, shared by the seed data and the date labels. */
export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const WEEK_MS = 7 * DAY_MS;

/** Whole calendar days from `timestamp` to today; negative in the future. */
function daysAgo(timestamp: number) {
  const day = new Date(timestamp);
  const today = new Date();
  const startOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOf(today) - startOf(day)) / DAY_MS);
}

/** "Today", "Yesterday", "Tomorrow", or a short date such as "Oct 14". */
export function formatDay(timestamp: number) {
  const diffDays = daysAgo(timestamp);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays === -1) return "Tomorrow";
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/** Words for the last few days; older completions show the date instead. */
const RECENT_DAYS: Record<number, string> = {
  0: "today",
  1: "yesterday",
  2: "two days ago",
};

/**
 * When a task was completed, for the Done tab: "Today", "Yesterday",
 * "Two days ago", "N days ago", or a short date once it is a week old.
 */
export function formatCompleted(timestamp: number) {
  const diffDays = daysAgo(timestamp);
  if (diffDays >= 7) return formatDay(timestamp);
  const words = RECENT_DAYS[diffDays] ?? `${diffDays} days ago`;
  return words[0].toUpperCase() + words.slice(1);
}
