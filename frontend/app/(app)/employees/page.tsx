"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Employee } from "@/lib/types";
import { useFetch } from "@/lib/useFetch";
import { AttritionBadge, DataTable, type Column } from "@/components/DataTable";
import { Icon } from "@/components/Icon";
import { ErrorBox, Loading, PageTitle } from "@/components/States";

const DEPT_FILTERS: { value: string; key: MessageKey }[] = [
  { value: "", key: "all" },
  { value: "Sales", key: "sales" },
  { value: "Research & Development", key: "rd" },
  { value: "Human Resources", key: "hr" },
];

export default function EmployeesPage() {
  const { t, fmt } = useI18n();
  const { data, error, loading, reload } = useFetch(() => api.employees());
  const [dept, setDept] = useState("");
  const [status, setStatus] = useState<"" | "No" | "Yes">("");

  const rows = useMemo(
    () => (data ?? []).filter((e) => (!dept || e.Department === dept) && (!status || e.Attrition === status)),
    [data, dept, status],
  );

  const deptLabel = (name: string) => {
    const f = DEPT_FILTERS.find((d) => d.value === name);
    return f ? t(f.key) : name;
  };

  const columns: Column<Employee>[] = [
    { key: "id", label: "ID", numeric: true },
    { key: "Department", label: t("department"), render: (r) => deptLabel(r.Department) },
    { key: "JobRole", label: t("role") },
    { key: "Age", label: t("age"), numeric: true },
    { key: "YearsAtCompany", label: t("yearsAtCompany"), numeric: true },
    { key: "MonthlyIncome", label: t("monthlyIncome"), numeric: true, render: (r) => `${fmt(r.MonthlyIncome)} €` },
    { key: "JobSatisfaction", label: t("jobSatisfaction"), numeric: true, render: (r) => `${r.JobSatisfaction} / 4` },
    { key: "PerformanceRating", label: t("performanceRating"), numeric: true, render: (r) => `${r.PerformanceRating} / 4` },
    {
      key: "evaluation_note",
      label: t("evaluation"),
      numeric: true,
      render: (r) => (r.evaluation_note != null ? `${fmt(r.evaluation_note, 1)} / 10` : <span className="text-muted">—</span>),
    },
    { key: "Attrition", label: t("status"), render: (r) => <AttritionBadge value={r.Attrition} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle title={t("directory")} subtitle={t("directorySub")} />
        <Link href="/employees/new" className="btn btn-primary">
          <Icon name="userPlus" size={16} />
          {t("addEmployee")}
        </Link>
      </div>

      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {data && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <DataTable
            rows={rows}
            columns={columns}
            exportName="employees"
            toolbar={
              <>
                <div role="group" aria-label={t("department")} className="flex flex-wrap gap-1 rounded-lg bg-surface-2 p-1">
                  {DEPT_FILTERS.map((d) => (
                    <button
                      key={d.value}
                      onClick={() => setDept(d.value)}
                      aria-pressed={dept === d.value}
                      className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                        dept === d.value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
                      }`}
                    >
                      {t(d.key)}
                    </button>
                  ))}
                </div>
                <label htmlFor="status-filter" className="sr-only">
                  {t("status")}
                </label>
                <select
                  id="status-filter"
                  className="input w-auto py-1.5 text-sm"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "" | "No" | "Yes")}
                >
                  <option value="">{t("allStatuses")}</option>
                  <option value="No">{t("active")}</option>
                  <option value="Yes">{t("left")}</option>
                </select>
              </>
            }
          />
        </section>
      )}
    </div>
  );
}
