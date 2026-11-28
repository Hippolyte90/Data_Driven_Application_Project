"use client";

import { api, type DeptKey } from "@/lib/api";
import { attritionByRole, distribution } from "@/lib/aggregate";
import { useI18n } from "@/lib/i18n";
import { parseNumber, type DeptEmployee } from "@/lib/types";
import { useFetch } from "@/lib/useFetch";
import { BarList } from "@/components/charts/BarList";
import { ChartCard, Legend } from "@/components/charts/ChartCard";
import { ORDINAL, StackedBars } from "@/components/charts/StackedBars";
import { AttritionBadge, DataTable, type Column } from "@/components/DataTable";
import { ErrorBox, Loading, PageTitle } from "@/components/States";
import { attritionStatus, satisfactionStatus, StatTile } from "@/components/StatTile";

export function DepartmentDashboard({ dept }: { dept: DeptKey }) {
  const { t, fmt } = useI18n();
  const { data, error, loading, reload } = useFetch(() => Promise.all([api.deptStats(dept), api.deptEmployees(dept)]), [dept]);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;

  const columns: Column<DeptEmployee>[] = [
    { key: "id", label: "ID", numeric: true },
    { key: "Age", label: t("age"), numeric: true },
    { key: "Education", label: t("education"), numeric: true },
    { key: "JobRole", label: t("role") },
    { key: "MonthlyIncome", label: t("monthlyIncome"), numeric: true },
    { key: "EnvironmentSatisfaction", label: t("envSatisfaction"), numeric: true },
    { key: "JobInvolvement", label: t("involvement"), numeric: true },
    { key: "RelationshipSatisfaction", label: t("relSatisfaction"), numeric: true },
    { key: "PerformanceRating", label: t("performanceRating"), numeric: true },
    { key: "JobSatisfaction", label: t("jobSatisfaction"), numeric: true },
    { key: "WorkLifeBalance", label: t("workLifeBalance"), numeric: true },
    { key: "Attrition", label: t("status"), render: (r) => <AttritionBadge value={r.Attrition} /> },
  ];

  const [stats, rows] = data;
  const attrition = parseNumber(stats.attrition_rate);
  const satisfaction = parseNumber(stats.average_job_satisfaction);
  const byRole = attritionByRole(rows);
  const maxRate = Math.max(...byRole.map((r) => r.rate), 1);
  const satLevels = [t("sat1"), t("sat2"), t("sat3"), t("sat4")];
  const satByRole = distribution(rows, "JobRole", "JobSatisfaction");
  const avgIncome = rows.reduce((s, r) => s + r.MonthlyIncome, 0) / (rows.length || 1);

  return (
    <div className="space-y-6">
      <PageTitle title={t(dept)} subtitle={t("performanceHub")} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label={t("totalEmployees")} value={fmt(stats.total_employees)} />
        <StatTile label={t("avgIncome")} value={`${fmt(avgIncome)} €`} />
        <StatTile
          label={t("attritionRate")}
          value={`${fmt(attrition, 1)} %`}
          hint={t("attritionHint")}
          status={attritionStatus(attrition)}
        />
        <StatTile
          label={t("avgSatisfaction")}
          value={`${fmt(satisfaction, 2)} / 4`}
          hint={t("satisfactionHint")}
          status={satisfactionStatus(satisfaction)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={t("attritionByRole")}
          subtitle={t("attritionByRoleSub")}
          table={{
            columns: [t("role"), t("attritionRate"), t("employees")],
            rows: byRole.map((r) => [r.label, `${fmt(r.rate, 1)} %`, `${fmt(r.left)} / ${fmt(r.n)}`]),
          }}
        >
          <BarList
            max={maxRate}
            data={byRole.map((r) => ({
              label: r.label,
              value: r.rate,
              valueLabel: `${fmt(r.rate, 1)} %`,
              tip: {
                title: r.label,
                rows: [
                  { label: t("attritionRate"), value: `${fmt(r.rate, 1)} %` },
                  { label: t("employees"), value: `${fmt(r.left)} / ${fmt(r.n)}` },
                ],
              },
            }))}
          />
        </ChartCard>

        <ChartCard
          title={t("satisfactionByRole")}
          subtitle={t("satisfactionByRoleSub")}
          legend={<Legend items={satLevels.map((l, i) => ({ label: `${i + 1} · ${l}`, color: ORDINAL[i] }))} />}
          table={{
            columns: [t("role"), ...satLevels],
            rows: satByRole.map((r) => {
              const total = r.counts.reduce((a, b) => a + b, 0) || 1;
              return [r.label, ...r.counts.map((c) => `${fmt((c / total) * 100, 1)} %`)];
            }),
          }}
        >
          <StackedBars rows={satByRole} levels={satLevels} />
        </ChartCard>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <h2 className="mb-4 font-semibold">
          {t("deptData")} · {t(dept)}
        </h2>
        <DataTable rows={rows} columns={columns} exportName={`employees-${dept}`} />
      </section>
    </div>
  );
}
