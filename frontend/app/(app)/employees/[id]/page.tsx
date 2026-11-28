"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useFetch } from "@/lib/useFetch";
import { ErrorBox, Loading, PageTitle } from "@/components/States";

export default function EmployeePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t, fmt } = useI18n();
  const { data: emp, error, loading, reload } = useFetch(() => api.employee(id), [id]);

  const back = (
    <Link href="/dashboard" className="btn btn-ghost">
      ← {t("backHome")}
    </Link>
  );

  if (loading && !emp) return <Loading />;

  if (error) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="space-y-4">
        <PageTitle title={t("searchResult")} />
        {notFound ? (
          <div role="alert" className="rounded-2xl border border-warning/40 bg-warning/10 p-5 font-semibold">
            {t("notFound")} <span className="tabular">{params.id}</span>.
          </div>
        ) : (
          <ErrorBox error={error} onRetry={reload} />
        )}
        {back}
      </div>
    );
  }

  if (!emp) return null;

  const left = emp.Attrition === "Yes";
  const facts: { label: string; value: string }[] = [
    { label: t("department"), value: emp.Department },
    { label: t("role"), value: emp.JobRole },
    { label: t("monthlyIncome"), value: `${fmt(emp.MonthlyIncome)} €` },
    { label: t("yearsAtCompany"), value: `${fmt(emp.YearsAtCompany)} ${t("years")}` },
    { label: t("age"), value: `${emp.Age}` },
    { label: t("jobSatisfaction"), value: `${emp.JobSatisfaction} / 4` },
    { label: t("involvement"), value: `${emp.JobInvolvement} / 4` },
    { label: t("envSatisfaction"), value: `${emp.EnvironmentSatisfaction} / 4` },
    { label: t("workLifeBalance"), value: `${emp.WorkLifeBalance} / 4` },
    { label: t("performanceRating"), value: `${emp.PerformanceRating} / 4` },
    { label: t("evaluation"), value: emp.evaluation_note != null ? `${fmt(emp.evaluation_note, 1)} / 10` : t("notRated") },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle title={`${t("employee")} #${emp.id}`} subtitle={`${emp.JobRole} · ${emp.Department}`} />
        {back}
      </div>

      <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <span className="text-sm font-medium text-muted">{t("attrition")}</span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${
              left ? "bg-critical/10 text-critical-ink" : "bg-good/10 text-good-ink"
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
              {left ? <path d="M8 8l8 8M16 8l-8 8" /> : <path d="M5 12.5l4.5 4.5L19 7.5" />}
            </svg>
            {left ? t("yes") : t("no")}
          </span>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="rounded-xl bg-surface-2 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">{f.label}</dt>
              <dd className="mt-1 text-lg font-semibold">{f.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-3 rounded-xl bg-surface-2 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{t("comment")}</p>
          <p className={`mt-1 whitespace-pre-wrap ${emp.comment ? "" : "text-muted"}`}>{emp.comment || t("noComment")}</p>
        </div>
      </section>

      <EvaluationForm
        key={emp.id}
        id={emp.id}
        initialNote={emp.evaluation_note ?? 5}
        initialComment={emp.comment ?? ""}
        onSaved={reload}
      />
    </div>
  );
}

/** Rating + comment form; remounted (key) per employee so its state starts from the saved values */
function EvaluationForm({
  id,
  initialNote,
  initialComment,
  onSaved,
}: {
  id: number;
  initialNote: number;
  initialComment: string;
  onSaved: () => void;
}) {
  const { t, fmt } = useI18n();
  const [note, setNote] = useState(initialNote);
  const [comment, setComment] = useState(initialComment);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api.updateEvaluation(id, Math.round(note * 10) / 10);
      await api.updateComment(id, comment);
      setMessage({ ok: true, text: t("saved") });
      onSaved();
    } catch (err) {
      setMessage({ ok: false, text: `${t("saveError")}: ${(err as Error).message}` });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
      <h2 className="text-lg font-semibold">{t("evalTitle")}</h2>
      <p className="mb-5 mt-1 text-sm text-muted">{t("evalHint")}</p>

      <form onSubmit={onSave} className="grid gap-6 md:grid-cols-2">
        <div>
          <label htmlFor="note" className="field-label">
            {t("evalSlider")}
          </label>
          <div className="flex items-center gap-4">
            <input
              id="note"
              type="range"
              min={0}
              max={10}
              step={0.1}
              value={note}
              onChange={(e) => setNote(Number(e.target.value))}
              className="flex-1"
            />
            <output htmlFor="note" className="tabular w-16 text-right text-2xl font-bold">
              {fmt(note, 1)}
            </output>
          </div>
        </div>
        <div>
          <label htmlFor="comment" className="field-label">
            {t("comment")}
          </label>
          <textarea id="comment" rows={4} className="input" value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>

        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? t("saving") : t("save")}
          </button>
          {message && (
            <p role="status" className={`text-sm font-medium ${message.ok ? "text-good-ink" : "text-critical-ink"}`}>
              {message.text}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
