import { NextResponse } from "next/server";
import { getGameTypes, addGameType } from "@/lib/db";

export function GET() {
  try {
    const names = getGameTypes();
    return NextResponse.json(names);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to load game types" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
    addGameType(name);
    return NextResponse.json(getGameTypes());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to add game type" }, { status: 500 });
  }
}
