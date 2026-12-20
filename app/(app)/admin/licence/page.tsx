import { PageHeader } from "@/components/shared/page-header";
import { LicenceCard } from "@/components/modules/licence";

export default function AdminLicencePage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      <PageHeader title="Licence" description="Ce que couvre la licence de l’établissement, et son installation" />
      <LicenceCard />
    </div>
  );
}
