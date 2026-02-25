import { NextResponse } from "next/server";
import { getLocations, addLocation } from "@/lib/db";

export function GET() {
  try {
    const names = getLocations();
    return NextResponse.json(names);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to load locations" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
    addLocation(name);
    return NextResponse.json(getLocations());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to add location" }, { status: 500 });
  }
}
