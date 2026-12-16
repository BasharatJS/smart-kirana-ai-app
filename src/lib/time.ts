/** "abhi", "12 min pehle", "3 ghante pehle", "kal", "4 din pehle" */
export function timeAgo(ts: number, now = Date.now()) {
  const m = Math.floor((now - ts) / 60_000);
  if (m < 1) return 'abhi';
  if (m < 60) return `${m} min pehle`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ghante pehle`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'kal' : `${d} din pehle`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Suprabhat';
  if (h < 17) return 'Namaste';
  return 'Shubh sandhya';
}

const DAY_SHORT = ['Ra', 'So', 'Ma', 'Bu', 'Gu', 'Sh', 'Sha'];
export const dayShort = (ts: number) => DAY_SHORT[new Date(ts).getDay()];
