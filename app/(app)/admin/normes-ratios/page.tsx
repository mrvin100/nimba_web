import { PageHeader } from "@/components/shared/page-header";
import { FaRatioNormsCard } from "@/components/modules/analysis-sheet";

export default function AdminRatioNormsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      <PageHeader
        title="Normes des ratios"
        description="Les seuils de la synthèse des ratios de la fiche d'analyse"
      />
      <FaRatioNormsCard />
    </div>
  );
}
