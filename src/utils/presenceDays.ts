export interface StayDates { entryDate: string; exitDate: string }
const DAY = 86400000;
function day(value: string): number {
  const date = value.slice(0,10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const ms = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === date ? ms / DAY : NaN;
}
function intervals(stays: StayDates[]) {
  return stays.map(s => [day(s.entryDate), day(s.exitDate)]).filter(([a,b]) => Number.isFinite(a) && Number.isFinite(b) && a <= b);
}
function countAt(ranges: number[][], end: number) {
  if (!Number.isFinite(end)) return 0;
  let n=0;
  for (let d=end-179; d<=end; d++) if (ranges.some(([a,b]) => a<=d && d<=b)) n++;
  return n;
}
export function countRollingDays(stays: StayDates[], referenceDate: string): number {
  return countAt(intervals(stays), day(referenceDate));
}
export function firstProjectedConflict(history: StayDates[], planned: StayDates[], referenceDate: string): string | null {
  const start = day(referenceDate), future = intervals(planned);
  if (!Number.isFinite(start) || !future.length) return null;
  const all = [...intervals(history), ...future];
  const candidates = new Set<number>();
  for (const [a,b] of future) for(let d=Math.max(a,start);d<=Math.min(b,Math.max(a,start)+90);d++) candidates.add(d);
  for (const d of [...candidates].sort((a,b)=>a-b)) if (countAt(all,d)>90) return new Date(d*DAY).toISOString().slice(0,10);
  return null;
}
