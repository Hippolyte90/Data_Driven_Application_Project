"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { AGE_GROUPS, ageGroup, attritionBy, distribution, meanBy } from "@/lib/aggregate";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Employee } from "@/lib/types";
import { useFetch } from "@/lib/useFetch";
import { BarList } from "@/components/charts/BarList";
import { ChartCard, Legend } from "@/components/charts/ChartCard";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { ORDINAL, StackedBars } from "@/components/charts/StackedBars";
import { Icon, type IconName } from "@/components/Icon";
import { ErrorBox, Loading } from "@/components/States";
import { attritionStatus, satisfactionStatus, StatTile, type Status } from "@/components/StatTile";

const DEPTS: { name: string; key: MessageKey; href: string; icon: IconName }[] = [
  { name: "Sales", key: "sales", href: "/dashboard/sales", icon: "sales" },
  { name: "Research & Development", key: "rd", href: "/dashboard/rd", icon: "flask" },
  { name: "Human Resources", key: "hr", href: "/dashboard/hr", icon: "heart" },
];

const STATUS_INK: Record<Status, string> = {
  good: "text-good-ink",
  warning: "text-warning-ink",
  critical: "text-critical-ink",
};

function summarize(rows: Employee[]) {
  const n = rows.length || 1;
  const left = rows.filter((r) => r.Attrition === "Yes").length;
  return {
    total: rows.length,
    attrition: (left / n) * 100,
    satisfaction: rows.reduce((s, r) => s + r.JobSatisfaction, 0) / n,
    income: rows.reduce((s, r) => s + r.MonthlyIncome, 0) / n,
  };
}

export default function DashboardPage() {
  const { t, fmt, lang } = useI18n();
  const { user } = useAuth();
  const { data: employees, error, loading, reload } = useFetch(() => api.employees());

  if (loading && !employees) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!employees) return null;

  const deptKey = (name: string) => DEPTS.find((d) => d.name === name)?.key;
  const deptLabel = (name: string) => {
    const k = deptKey(name);
    return k ? t(k) : name;
  };

  const all = summarize(employees);
  const perf = meanBy(employees, "Department", "PerformanceRating");
  const wlbLevels = [t("wlb1"), t("wlb2"), t("wlb3"), t("wlb4")];
  const wlb = distribution(employees, "Department", "WorkLifeBalance").map((r) => ({ ...r, label: deptLabel(r.label) }));
  const byOvertime = attritionBy(employees, (r) => (r.OverTime === "Yes" ? t("withOvertime") : t("withoutOvertime")), [
    t("withOvertime"),
    t("withoutOvertime"),
  ]);
  const byAge = attritionBy(employees, (r) => ageGroup(r.Age), AGE_GROUPS);
  const ageMax = Math.max(10, Math.ceil(Math.max(...byAge.map((a) => a.rate)) / 10) * 10);
  const watchlist = employees
    .filter((e) => e.Attrition === "No" && e.JobSatisfaction <= 2 && e.WorkLifeBalance === 1)
    .sort((a, b) => a.JobSatisfaction - b.JobSatisfaction || b.YearsAtCompany - a.YearsAtCompany);

  const firstName = user ? user.split("@")[0].split(/[._-]/)[0] : "";
  const today = new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm capitalize text-muted">{today}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {t("hello")}
            {firstName && <span className="capitalize">, {firstName}</span>}
          </h1>
          <p className="mt-1 text-muted">{t("welcomeSub")}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/employees" className="btn btn-ghost">
            <Icon name="users" size={16} />
            {t("directoryNav")}
          </Link>
          <Link href="/employees/new" className="btn btn-primary">
            <Icon name="userPlus" size={16} />
            {t("addEmployee")}
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label={t("totalEmployees")} value={fmt(all.total)} hint={`${DEPTS.length} ${t("departments").toLowerCase()}`} />
        <StatTile
          label={t("attritionRate")}
          value={`${fmt(all.attrition, 1)} %`}
          hint={t("attritionHint")}
          status={attritionStatus(all.attrition)}
        />
        <StatTile
          label={t("avgSatisfaction")}
          value={`${fmt(all.satisfaction, 2)} / 4`}
          hint={t("satisfactionHint")}
          status={satisfactionStatus(all.satisfaction)}
        />
        <StatTile label={t("avgIncome")} value={`${fmt(all.income)} €`} hint={t("incomeHint")} />
      </div>

      {/* Departments at a glance */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">{t("deptAtGlance")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {DEPTS.map((d) => {
            const s = summarize(employees.filter((e) => e.Department === d.name));
            const aStatus = attritionStatus(s.attrition);
            const sStatus = satisfactionStatus(s.satisfaction);
            return (
              <Link
                key={d.name}
                href={d.href}
                className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-accent/40 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Icon name={d.icon} />
                    </span>
                    <h3 className="font-semibold">{t(d.key)}</h3>
                  </div>
                  <Icon name="arrowRight" size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted">{t("employees")}</dt>
                    <dd className="tabular mt-0.5 text-lg font-semibold">{fmt(s.total)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("attrition")}</dt>
                    <dd className={`tabular mt-0.5 text-lg font-semibold ${STATUS_INK[aStatus]}`}>{fmt(s.attrition, 1)} %</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("jobSatisfaction")}</dt>
                    <dd className={`tabular mt-0.5 text-lg font-semibold ${STATUS_INK[sStatus]}`}>{fmt(s.satisfaction, 2)}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-xs font-semibold text-accent">{t("viewDetails")} →</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={t("perfByDept")}
          subtitle={t("perfByDeptSub")}
          table={{
            columns: [t("department"), t("performanceRating"), t("employees")],
            rows: perf.map((p) => [deptLabel(p.label), fmt(p.mean, 2), fmt(p.n)]),
          }}
        >
          <ColumnChart
            max={4}
            ticks={[0, 1, 2, 3, 4]}
            data={perf.map((p) => ({
              label: deptLabel(p.label),
              value: p.mean,
              valueLabel: fmt(p.mean, 2),
              tip: {
                title: deptLabel(p.label),
                rows: [
                  { label: t("performanceRating"), value: `${fmt(p.mean, 2)} / 4` },
                  { label: t("employees"), value: fmt(p.n) },
                ],
              },
            }))}
          />
        </ChartCard>

        <ChartCard
          title={t("wlbByDept")}
          subtitle={t("wlbByDeptSub")}
          legend={<Legend items={wlbLevels.map((l, i) => ({ label: `${i + 1} · ${l}`, color: ORDINAL[i] }))} />}
          table={{
            columns: [t("department"), ...wlbLevels],
            rows: wlb.map((r) => {
              const total = r.counts.reduce((a, b) => a + b, 0) || 1;
              return [r.label, ...r.counts.map((c) => `${fmt((c / total) * 100, 1)} %`)];
            }),
          }}
        >
          <StackedBars rows={wlb} levels={wlbLevels} />
        </ChartCard>

        <ChartCard
          title={t("attritionByAge")}
          subtitle={t("attritionByAgeSub")}
          table={{
            columns: [t("ageGroup"), t("attritionRate"), t("employees")],
            rows: byAge.map((a) => [a.label, `${fmt(a.rate, 1)} %`, `${fmt(a.left)} / ${fmt(a.n)}`]),
          }}
        >
          <ColumnChart
            max={ageMax}
            ticks={Array.from({ length: ageMax / 10 + 1 }, (_, i) => i * 10)}
            data={byAge.map((a) => ({
              label: a.label,
              value: a.rate,
              valueLabel: `${fmt(a.rate, 1)} %`,
              tip: {
                title: `${t("ageGroup")} ${a.label}`,
                rows: [
                  { label: t("attritionRate"), value: `${fmt(a.rate, 1)} %` },
                  { label: t("employees"), value: `${fmt(a.left)} / ${fmt(a.n)}` },
                ],
              },
            }))}
          />
        </ChartCard>

        <ChartCard
          title={t("attritionByOvertime")}
          subtitle={t("attritionByOvertimeSub")}
          table={{
            columns: [t("overtime"), t("attritionRate"), t("employees")],
            rows: byOvertime.map((o) => [o.label, `${fmt(o.rate, 1)} %`, `${fmt(o.left)} / ${fmt(o.n)}`]),
          }}
        >
          <div className="flex h-full flex-col justify-center py-6">
            <BarList
              max={Math.max(...byOvertime.map((o) => o.rate), 1)}
              data={byOvertime.map((o) => ({
                label: o.label,
                value: o.rate,
                valueLabel: `${fmt(o.rate, 1)} %`,
                tip: {
                  title: o.label,
                  rows: [
                    { label: t("attritionRate"), value: `${fmt(o.rate, 1)} %` },
                    { label: t("employees"), value: `${fmt(o.left)} / ${fmt(o.n)}` },
                  ],
                },
              }))}
            />
          </div>
        </ChartCard>
      </div>

      {/* Watchlist */}
      <section className="rounded-2xl border border-line bg-surface shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 items-center justify-center rounded-lg bg-warning/15 text-warning-ink">
              <Icon name="alert" size={16} />
            </span>
            <div>
              <h2 className="font-semibold">
                {t("watchlist")} <span className="tabular text-muted">({fmt(watchlist.length)})</span>
              </h2>
              <p className="text-sm text-muted">{t("watchlistSub")}</p>
            </div>
          </div>
          <Link href="/employees" className="text-sm font-semibold text-accent hover:underline">
            {t("viewAll")} →
          </Link>
        </header>
        {watchlist.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted">{t("noWatch")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabular w-full text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">ID</th>
                  <th className="px-3 py-2.5 font-medium">{t("role")}</th>
                  <th className="px-3 py-2.5 font-medium">{t("department")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("yearsAtCompany")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("jobSatisfaction")}</th>
                  <th className="px-5 py-2.5 text-right font-medium">{t("workLifeBalance")}</th>
                </tr>
              </thead>
              <tbody>
                {watchlist.slice(0, 8).map((e) => (
                  <tr key={e.id} className="border-t border-line hover:bg-surface-2">
                    <td className="px-5 py-2.5">
                      <Link href={`/employees/${e.id}`} className="font-semibold text-accent hover:underline">
                        {e.id}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">{e.JobRole}</td>
                    <td className="px-3 py-2.5 text-muted">{deptLabel(e.Department)}</td>
                    <td className="px-3 py-2.5 text-right">{e.YearsAtCompany}</td>
                    <td className="px-3 py-2.5 text-right">{e.JobSatisfaction} / 4</td>
                    <td className="px-5 py-2.5 text-right">{e.WorkLifeBalance} / 4</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
