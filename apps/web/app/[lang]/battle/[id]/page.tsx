import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/translate";
import { notFound } from "next/navigation";
import Battle from "@/components/Battle";
import { GameNotes } from "@/components/Readers";
import { PageSchema } from "@/components/PageSchema";
import { duelIds, type GameID } from "@/lib/duel-catalog";
import { pageAt } from "@/lib/discovery";

export function generateStaticParams() {
  return duelIds.map((id) => ({ id }));
}
type Props = { params: { lang?: Locale; id: GameID } };
function getPage(id: GameID) {
  if (!duelIds.includes(id)) notFound();
  return pageAt("/battle/" + id);
}
export function generateMetadata({ params }: Props) {
  return pageMetadata(getPage(params.id), params.lang);
}
export default function DuelPage({ params }: Props) {
  const page = getPage(params.id);
  return (
    <>
      <PageSchema page={page} />
      <Battle key={params.id} gameId={params.id} />
      <GameNotes page={page} />
    </>
  );
}
