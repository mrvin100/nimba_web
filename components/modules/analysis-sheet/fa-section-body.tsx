"use client";

import { FinancingDetailsCard } from "@/components/modules/credit-case";
import { FaObservationsSection } from "./fa-observations-section";
import { FaRatiosSection } from "./fa-ratios-section";
import { FaBoundSection } from "./fa-bound-section";
import { FaComputedSection } from "./fa-computed-section";
import { FaFinancialSection } from "./fa-financial-section";
import { FaFlexTableSection } from "./fa-flex-table-section";
import { FaImageSection } from "./fa-image-section";
import { FaKeyValueSection } from "./fa-key-value-section";
import { FaNarrativeSection } from "./fa-narrative-section";
import { FaTableSection } from "./fa-table-section";
import type { FaSection, ScheduleSummary } from "./schema";

/** Dispatches one section to its type-specific renderer — the only place that switches on [FaSection.type]. */
export function FaSectionBody({
  caseId,
  section,
  locked,
  taSummary,
}: Readonly<{ caseId: string; section: FaSection; locked: boolean; taSummary: ScheduleSummary | null }>) {
  switch (section.type) {
    case "NARRATIVE":
      return <FaNarrativeSection caseId={caseId} section={section} locked={locked} />;
    case "TABLE":
      return <FaTableSection caseId={caseId} section={section} locked={locked} />;
    case "KEY_VALUE":
      // The cover's « Équipement » is the dossier's objet du financement: one entry,
      // shown here next to the request's other fields rather than retyped.
      return section.key === "COVER_INFOS_DEMANDE" ? (
        <div className="space-y-4">
          <FaKeyValueSection caseId={caseId} section={section} locked={locked} />
          <FinancingDetailsCard caseId={caseId} />
        </div>
      ) : (
        <FaKeyValueSection caseId={caseId} section={section} locked={locked} />
      );
    case "FLEX_TABLE":
      return <FaFlexTableSection caseId={caseId} section={section} locked={locked} />;
    case "FINANCIAL":
      return <FaFinancialSection caseId={caseId} section={section} locked={locked} />;
    case "IMAGE":
      return <FaImageSection caseId={caseId} section={section} locked={locked} />;
    case "COMPUTED":
      return <FaComputedSection caseId={caseId} sectionKey={section.key} taSummary={taSummary} />;
    case "BOUND":
      return <FaBoundSection caseId={caseId} sectionKey={section.key} taSummary={taSummary} />;
    case "RATIOS":
      return <FaRatiosSection caseId={caseId} section={section} locked={locked} />;
    case "OBSERVATIONS":
      return <FaObservationsSection caseId={caseId} section={section} locked={locked} />;
  }
}
