"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { PageTitle } from "@/components/States";

const DEFAULTS = {
  auto_id: true,
  id: 1,
  Age: 30,
  Gender: "Male",
  MaritalStatus: "Single",
  Education: 3,
  EducationField: "Life Sciences",
  DistanceFromHome: 5,
  Department: "Sales",
  JobRole: "Sales Executive",
  JobLevel: 1,
  BusinessTravel: "Travel_Rarely",
  OverTime: "No",
  StandardHours: 80,
  Attrition: "No",
  MonthlyIncome: 3000,
  DailyRate: 500,
  HourlyRate: 50,
  MonthlyRate: 10000,
  PercentSalaryHike: 10,
  StockOptionLevel: 0,
  NumCompaniesWorked: 1,
  TotalWorkingYears: 5,
  TrainingTimesLastYear: 2,
  YearsAtCompany: 0,
  YearsInCurrentRole: 0,
  YearsSinceLastPromotion: 0,
  YearsWithCurrManager: 0,
  EnvironmentSatisfaction: 3,
  JobSatisfaction: 3,
  RelationshipSatisfaction: 3,
  WorkLifeBalance: 3,
  JobInvolvement: 3,
  PerformanceRating: 3,
};

type FormState = typeof DEFAULTS;
type NumKey = { [K in keyof FormState]: FormState[K] extends number ? K : never }[keyof FormState];
type StrKey = { [K in keyof FormState]: FormState[K] extends string ? K : never }[keyof FormState];

/** Job roles that exist in each department of the IBM dataset */
const ROLES_BY_DEPT: Record<string, string[]> = {
  Sales: ["Sales Executive", "Sales Representative", "Manager"],
  "Research & Development": [
    "Research Scientist",
    "Laboratory Technician",
    "Manufacturing Director",
    "Healthcare Representative",
    "Research Director",
    "Manager",
  ],
  "Human Resources": ["Human Resources", "Manager"],
};

interface Added {
  id: number;
  JobRole: string;
  Department: string;
  MonthlyIncome: number;
  Age: number;
}

export default function AddEmployeePage() {
  const { t, fmt } = useI18n();
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; id?: number } | null>(null);
  const [added, setAdded] = useState<Added[]>([]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const num = (key: NumKey, label: MessageKey, opts: { min?: number; max?: number; disabled?: boolean } = {}) => (
    <Field id={key} label={t(label)}>
      <input
        id={key}
        type="number"
        className="input tabular"
        min={opts.min ?? 0}
        max={opts.max}
        disabled={opts.disabled}
        value={form[key]}
        onChange={(e) => set(key, Number(e.target.value))}
      />
    </Field>
  );

  const select = (key: StrKey | NumKey, label: MessageKey, options: (string | number | [string | number, string])[]) => (
    <Field id={key} label={t(label)}>
      <select
        id={key}
        className="input"
        value={form[key]}
        onChange={(e) => {
          const raw = e.target.value;
          set(key, (typeof DEFAULTS[key] === "number" ? Number(raw) : raw) as never);
        }}
      >
        {options.map((o) => {
          const [value, text] = Array.isArray(o) ? o : [o, String(o)];
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </Field>
  );

  const rating = (key: NumKey, label: MessageKey) => (
    <Field id={key} label={t(label)}>
      <div className="flex items-center gap-3">
        <input
          id={key}
          type="range"
          min={1}
          max={4}
          step={1}
          value={form[key]}
          onChange={(e) => set(key, Number(e.target.value))}
          className="flex-1"
        />
        <output htmlFor={key} className="tabular w-8 text-right font-bold">
          {form[key]}
        </output>
      </div>
    </Field>
  );

  const yesNo: [string, string][] = [
    ["No", t("no")],
    ["Yes", t("yes")],
  ];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await api.addEmployee({ ...form, id: form.auto_id ? 0 : form.id });
      setResult({ ok: true, text: `${t("registered")} ${res.id}`, id: res.id });
      setAdded((list) => [
        { id: res.id, JobRole: form.JobRole, Department: form.Department, MonthlyIncome: form.MonthlyIncome, Age: form.Age },
        ...list,
      ]);
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle title={t("registerTitle")} subtitle={t("registerHint")} />

      {result && (
        <div
          role={result.ok ? "status" : "alert"}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
            result.ok ? "bg-good/10 text-good-ink" : "bg-critical/10 text-critical-ink"
          }`}
        >
          <span>{result.text}</span>
          {result.id && (
            <Link href={`/employees/${result.id}`} className="font-semibold underline">
              {t("viewProfile")}
            </Link>
          )}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        <Section title={`1. ${t("secIdentity")}`}>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={form.auto_id} onChange={(e) => set("auto_id", e.target.checked)} className="size-4" />
              {t("autoId")}
            </label>
            {num("id", "manualId", { min: 1, disabled: form.auto_id })}
          </div>
          {num("Age", "age", { min: 18, max: 80 })}
          {select("Gender", "gender", ["Male", "Female"])}
          {select("MaritalStatus", "maritalStatus", ["Single", "Married", "Divorced"])}
          {select("Education", "education", [1, 2, 3, 4, 5].map((n) => [n, `${n} · ${t(`edu${n}` as MessageKey)}`]))}
          {select("EducationField", "educationField", ["Life Sciences", "Medical", "Marketing", "Technical Degree", "Human Resources", "Other"])}
          {num("DistanceFromHome", "distance")}
        </Section>

        <Section title={`2. ${t("secJob")}`}>
          <Field id="Department" label={t("department")}>
            <select
              id="Department"
              className="input"
              value={form.Department}
              onChange={(e) => {
                const dept = e.target.value;
                setForm((f) => ({
                  ...f,
                  Department: dept,
                  JobRole: ROLES_BY_DEPT[dept].includes(f.JobRole) ? f.JobRole : ROLES_BY_DEPT[dept][0],
                }));
              }}
            >
              <option value="Sales">{t("sales")}</option>
              <option value="Research & Development">{t("rd")}</option>
              <option value="Human Resources">{t("hr")}</option>
            </select>
          </Field>
          {select("JobRole", "role", ROLES_BY_DEPT[form.Department])}
          {select("JobLevel", "jobLevel", [1, 2, 3, 4, 5])}
          {select("BusinessTravel", "businessTravel", ["Non-Travel", "Travel_Rarely", "Travel_Frequently"])}
          {select("OverTime", "overtime", yesNo)}
          {num("StandardHours", "standardHours", { disabled: true })}
          {select("Attrition", "attritionStatus", yesNo)}
        </Section>

        <Section title={`3. ${t("secComp")}`}>
          {num("MonthlyIncome", "monthlyIncome")}
          {num("DailyRate", "dailyRate")}
          {num("HourlyRate", "hourlyRate")}
          {num("MonthlyRate", "monthlyRate")}
          {num("PercentSalaryHike", "percentHike")}
          {select("StockOptionLevel", "stockLevel", [0, 1, 2, 3])}
        </Section>

        <Section title={`4. ${t("secHistory")}`}>
          {num("NumCompaniesWorked", "numCompanies")}
          {num("TotalWorkingYears", "totalWorkingYears")}
          {num("TrainingTimesLastYear", "trainingTimes")}
          {num("YearsAtCompany", "yearsAtCompany")}
          {num("YearsInCurrentRole", "yearsInRole")}
          {num("YearsSinceLastPromotion", "yearsSincePromotion")}
          {num("YearsWithCurrManager", "yearsWithManager")}
        </Section>

        <Section title={`5. ${t("secRatings")}`}>
          {rating("EnvironmentSatisfaction", "envSatisfaction")}
          {rating("JobSatisfaction", "jobSatisfaction")}
          {rating("RelationshipSatisfaction", "relSatisfaction")}
          {rating("WorkLifeBalance", "workLifeBalance")}
          {rating("JobInvolvement", "involvement")}
          {rating("PerformanceRating", "performanceRating")}
        </Section>

        <button type="submit" className="btn btn-primary w-full py-3" disabled={busy}>
          {busy ? t("saving") : t("registerBtn")}
        </button>
      </form>

      {added.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">{t("recentlyAdded")}</h2>
          <ul className="divide-y divide-line">
            {added.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="tabular font-semibold">#{a.id}</span> · {a.JobRole} ({a.Department})
                </span>
                <span className="tabular flex items-center gap-4 text-muted">
                  <span>{fmt(a.MonthlyIncome)} €</span>
                  <span>
                    {a.Age} {t("years")}
                  </span>
                  <Link href={`/employees/${a.id}`} className="font-semibold text-accent hover:underline">
                    {t("viewProfile")}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <legend className="sr-only">{title}</legend>
      <h2 className="mb-4 font-semibold" aria-hidden="true">
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
    </div>
  );
}
