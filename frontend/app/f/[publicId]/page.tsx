import { PublicFormExperience } from "@/components/public-form/public-form-experience";

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <PublicFormExperience publicId={publicId} />;
}
