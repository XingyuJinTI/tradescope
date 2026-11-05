import type { Metadata } from "next";
import { investigations } from "@/data/cases";
import { Workspace } from "@/components/investigation/Workspace";

export const dynamicParams = false;

export function generateStaticParams() {
  return investigations.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: PageProps<"/investigations/[id]">): Promise<Metadata> {
  const { id } = await params;
  const c = investigations.find((x) => x.id === id);
  return { title: c ? `${c.id} · ${c.scenario} — TradeScope` : "Case not found — TradeScope" };
}

export default async function Page({ params }: PageProps<"/investigations/[id]">) {
  const { id } = await params;
  return <Workspace caseId={id} />;
}
