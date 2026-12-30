import { GameNotes } from "@/components/Readers";
import React from "react";
import { notFound } from "next/navigation";
import { GAMES, getGameById } from "@/lib/catalog";
import { PlayArenaClient } from "@/components/PlayArenaClient";

import { soloPages, pageMetadata, pageAt } from "@/lib/discovery";
import { PageSchema } from "@/components/PageSchema";
export function generateMetadata({ params }: { params: { gameId: string } }) {
  const page = soloPages.find((p) => p.path === "/play/" + params.gameId);
  if (!page) notFound();
  return pageMetadata(page);
}

export function generateStaticParams() {
  return GAMES.map((g) => ({ gameId: g.id }));
}

export default function PlayGamePage({ params }: { params: { gameId: string } }) {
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
