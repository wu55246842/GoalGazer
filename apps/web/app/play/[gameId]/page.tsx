import React from "react";
import { notFound } from "next/navigation";
import { GAMES, getGameById } from "@/lib/catalog";
import { PlayArenaClient } from "@/components/PlayArenaClient";

export function generateStaticParams() {
  return GAMES.map((g) => ({ gameId: g.id }));
}

export default function PlayGamePage({
  params,
}: {
  params: { gameId: string };
}) {
  const game = getGameById(params.gameId);
  if (!game) {
    notFound();
  }

  return <PlayArenaClient key={game.id} game={game} />;
}
