"use client";

import Image from "next/image";
import { useI18n } from "@/lib/i18n";
import { PageTitle } from "@/components/States";

const TEAM = [
  {
    name: "Hippolyte SODJINOU",
    role: "Data Scientist / Developer",
    linkedin: "https://www.linkedin.com/in/hippolyte-sodjinou/",
    avatar: "/team/hippo.jpg",
  },
  {
    name: "Nercy Chancelle Nisabwe",
    role: "Data Scientist / Data Analyst",
    linkedin: "https://www.linkedin.com/in/nercy-chancelle-nisabwe-84572728a/",
    avatar: "/team/nercy.jpg",
  },
  {
    name: "Danélius D. ADJENIA",
    role: "Data Scientist / Frontend Developer",
    linkedin: "https://www.linkedin.com/in/dan%C3%A9lius-d-adjenia/",
    avatar: "/team/danelius.jpg",
  },
];

export default function HelpPage() {
  const { t } = useI18n();
  return (
    <div className="space-y-8">
      <PageTitle title={t("helpTitle")} />

      <section>
        <h2 className="text-lg font-semibold">{t("team")}</h2>
        <p className="mb-5 mt-1 max-w-2xl text-muted">{t("teamIntro")}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {TEAM.map((m) => (
            <article key={m.name} className="flex flex-col items-center rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
              <Image src={m.avatar} alt={m.name} width={96} height={96} className="size-24 rounded-full object-cover ring-4 ring-accent-soft" />
              <h3 className="mt-4 font-semibold">{m.name}</h3>
              <p className="text-sm text-muted">{m.role}</p>
              <a
                href={m.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="btn mt-4 w-full bg-[#0a66c2] text-white hover:opacity-90"
              >
                LinkedIn ↗
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <h2 className="font-semibold">{t("support")}</h2>
        <p className="mt-1 text-muted">{t("supportText")}</p>
      </section>
    </div>
  );
}
