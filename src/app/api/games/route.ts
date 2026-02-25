import { NextResponse } from "next/server";
import {
  getGames,
  addGame,
  addLocation,
  addPlayer,
  addGameType,
} from "@/lib/db";

export function GET() {
  try {
    const games = getGames();
    return NextResponse.json(games);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to load games" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      date,
      location,
      game_type,
      player1,
      player2,
      player3,
      player4,
      player5,
      player6,
      winner,
    } = body;
    if (!date || !location || !game_type || !winner) {
      return NextResponse.json(
        { error: "date, location, game_type, and winner required" },
        { status: 400 }
      );
    }
    addLocation(location);
    addGameType(game_type);
    const players = [player1, player2, player3, player4, player5, player6].filter(
      (p: unknown) => typeof p === "string" && p.trim()
    );
    players.forEach((p: string) => addPlayer(p));
    addGame({
      date: String(date),
      location: String(location).trim(),
      game_type: String(game_type).trim(),
      player1: players[0] ?? undefined,
      player2: players[1] ?? undefined,
      player3: players[2] ?? undefined,
      player4: players[3] ?? undefined,
      player5: players[4] ?? undefined,
      player6: players[5] ?? undefined,
      winner: String(winner).trim(),
    });
    return NextResponse.json(getGames());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to save game" }, { status: 500 });
  }
}
