import type { StackedRow } from "@/components/charts/StackedBars";

/** Count of each level 1..4 of `levelKey`, per value of `groupKey` */
export function distribution<T>(rows: T[], groupKey: keyof T, levelKey: keyof T): StackedRow[] {
  const map = new Map<string, number[]>();
  for (const r of rows) {
    const group = String(r[groupKey]);
    const level = Number(r[levelKey]);
    if (!map.has(group)) map.set(group, [0, 0, 0, 0]);
    if (level >= 1 && level <= 4) map.get(group)![level - 1] += 1;
  }
  return [...map.entries()].map(([label, counts]) => ({ label, counts })).sort((a, b) => a.label.localeCompare(b.label));
}

/** Mean of `valueKey` per value of `groupKey`, sorted desc */
export function meanBy<T>(rows: T[], groupKey: keyof T, valueKey: keyof T) {
  const map = new Map<string, { sum: number; n: number }>();
  for (const r of rows) {
    const g = String(r[groupKey]);
    const e = map.get(g) ?? { sum: 0, n: 0 };
    e.sum += Number(r[valueKey]) || 0;
    e.n += 1;
    map.set(g, e);
  }
  return [...map.entries()]
    .map(([label, { sum, n }]) => ({ label, mean: sum / n, n }))
    .sort((a, b) => b.mean - a.mean);
}

/** Attrition rate (%) per group, in the order of `order` (groups not listed are appended) */
export function attritionBy<T extends { Attrition: string }>(rows: T[], groupOf: (r: T) => string, order: string[] = []) {
  const map = new Map<string, { left: number; n: number }>();
  for (const r of rows) {
    const g = groupOf(r);
    const e = map.get(g) ?? { left: 0, n: 0 };
    e.n += 1;
    if (r.Attrition === "Yes") e.left += 1;
    map.set(g, e);
  }
  const keys = [...order.filter((k) => map.has(k)), ...[...map.keys()].filter((k) => !order.includes(k))];
  return keys.map((label) => {
    const { left, n } = map.get(label)!;
    return { label, rate: (left / n) * 100, left, n };
  });
}

export const AGE_GROUPS = ["18–25", "26–35", "36–45", "46–55", "56+"];
export const ageGroup = (age: number) =>
  age <= 25 ? AGE_GROUPS[0] : age <= 35 ? AGE_GROUPS[1] : age <= 45 ? AGE_GROUPS[2] : age <= 55 ? AGE_GROUPS[3] : AGE_GROUPS[4];

/** Attrition rate (%) per job role, sorted desc */
export function attritionByRole<T extends { JobRole: string; Attrition: string }>(rows: T[]) {
  const map = new Map<string, { left: number; n: number }>();
  for (const r of rows) {
    const e = map.get(r.JobRole) ?? { left: 0, n: 0 };
    e.n += 1;
    if (r.Attrition === "Yes") e.left += 1;
    map.set(r.JobRole, e);
  }
  return [...map.entries()]
    .map(([label, { left, n }]) => ({ label, rate: (left / n) * 100, left, n }))
    .sort((a, b) => b.rate - a.rate);
}
