import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/translate";
import { GameNotes } from "@/components/Readers";
import React from "react";
import { notFound } from "next/navigation";
import { GAMES, getGameById } from "@/lib/catalog";
import { PlayArenaClient } from "@/components/PlayArenaClient";

import { soloPages, pageAt } from "@/lib/discovery";
import { PageSchema } from "@/components/PageSchema";
export function generateMetadata({ params }: { params: { lang?: Locale; gameId: string } }) {
  const page = soloPages.find((p) => p.path === "/play/" + params.gameId);
  if (!page) notFound();
  return pageMetadata(page, params.lang);
}

export function generateStaticParams() {
  return GAMES.map((g) => ({ gameId: g.id }));
}

export default function PlayGamePage({ params }: { params: { lang?: Locale; gameId: string } }) {
  const game = getGameById(params.gameId);
  if (!game) {
    notFound();
  }

  const page = pageAt("/play/" + game.id);
  return (
    <>
      <PageSchema page={page} />
      <PlayArenaClient key={game.id} game={game} />
      <GameNotes page={page} />
    </>
  );
}
