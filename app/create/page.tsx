import { getSiteConfig } from "@/lib/site-config";
import { publicConfig } from "@/lib/site-config-shared";
import CreateForm from "@/components/CreateForm";

export const revalidate = 15;

export default async function CreatePage() {
  const cfg = publicConfig(await getSiteConfig(), "en");
  return <CreateForm locale="en" config={cfg} />;
}
