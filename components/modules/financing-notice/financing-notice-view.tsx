"use client";

import { GUARANTEE_CONVENTION_LABELS } from "@/components/modules/credit-case";
import { GUARANTEE_KIND_LABELS } from "@/components/modules/guarantee";
import { formatAmount, formatDate, formatPercent, orDash } from "@/lib/format";
import type { FinancingNotice } from "./schema";

function Row({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div className="flex items-center justify-between gap-4 border-b py-2 last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{orDash(children)}</span>
    </div>
  );
}

/** What the generated letter says, section by section, as the Word export prints it. */
export function FinancingNoticeView({ notice }: Readonly<{ notice: FinancingNotice }>) {
  const { articulation, conditionsDeBanque, currency } = notice;
  const civilite = notice.destinataireCivilite === "Madame" ? "La" : "Le";

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-1 text-sm font-medium">Lettre</p>
        <Row label="Référence">{notice.reference ?? "À compléter à la main"}</Row>
        <Row label="Date">{formatDate(notice.noticeDate, "long")}</Row>
        <Row label="Destinataire">{`${notice.clientName}, ATTN : ${civilite} ${notice.destinataireFonction}`}</Row>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">I. Articulation des concours</p>
        <Row label="Crédit-bail">{formatAmount(articulation.loanAmount, currency)}</Row>
        <Row label="Objet">{notice.objetFinancement ?? "—"}</Row>
        <Row label="Durée">{`${articulation.durationMonths} mois`}</Row>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">II et III. Garanties</p>
        <Row label="Convention">
          {notice.conventionGaranties ? GUARANTEE_CONVENTION_LABELS[notice.conventionGaranties] : "—"}
        </Row>
        {notice.garanties.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune garantie.</p>
        ) : (
          notice.garanties.map((garantie, index) => (
            <Row key={index} label={GUARANTEE_KIND_LABELS[garantie.kind]}>
              {garantie.description}
            </Row>
          ))
        )}
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">IV. Conditions de banque</p>
        <Row label="Taux">{formatPercent(conditionsDeBanque.tauxInteretPct)}</Row>
        <Row label="Premier loyer TTC">{formatAmount(articulation.premierLoyerTtc, currency)}</Row>
        <Row label="Loyer mensuel HT">{formatAmount(articulation.loyerMensuelHt, currency)}</Row>
        <Row label="Frais de mise en place">{formatPercent(conditionsDeBanque.fraisMiseEnPlacePct)}</Row>
        <Row label="Commission d'engagement">{formatPercent(conditionsDeBanque.comEngagementPct)}</Row>
        <Row label="Frais d'études">{formatPercent(conditionsDeBanque.fraisEtudesPct)}</Row>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">Signataires</p>
        <Row label={notice.signataire1.titre}>{notice.signataire1.nom}</Row>
        <Row label={notice.signataire2.titre}>{notice.signataire2.nom}</Row>
      </div>
    </div>
  );
}
