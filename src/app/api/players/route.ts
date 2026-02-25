import { NextResponse } from "next/server";
import { getPlayers, addPlayer } from "@/lib/db";

export function GET() {
  try {
    const names = getPlayers();
    return NextResponse.json(names);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to load players" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
    addPlayer(name);
    return NextResponse.json(getPlayers());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to add player" }, { status: 500 });
  }
}
