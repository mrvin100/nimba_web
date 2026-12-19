import type { FaPilier } from "@/components/modules/analysis-sheet";

/** A scored pillar of the fiche d'analyse with its weight (equal weights for now). */
export interface DrcPillar {
  pilier: FaPilier;
  label: string;
  weightPct: number;
}

export interface DrcScoreLine extends DrcPillar {
  mark: number;
  comment: string | null;
}

/** One scoring by the DRC: never edited, scoring again adds a version. */
export interface DrcScore {
  version: number;
  scoredBy: string;
  scoredAt: string;
  finalScore: number;
  observation: string | null;
  lines: DrcScoreLine[];
}

export interface DrcScoring {
  pillars: DrcPillar[];
  /** Whether the viewer may score now: a DRC member, during the DRC analysis. */
  canScore: boolean;
  /** Newest first. */
  versions: DrcScore[];
}

export interface DrcScoreInput {
  marks: { pilier: FaPilier; mark: number; comment?: string }[];
  observation?: string;
}
