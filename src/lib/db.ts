import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

let db: Database.Database | null = null;

function getDbPath() {
  return path.join(process.cwd(), "data", "catan.db");
}

export function getDB(): Database.Database {
  if (db) return db;
  const dbPath = getDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  db = new Database(dbPath);
  initSchema(db);
  return db;
}

function initSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS game_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      location TEXT NOT NULL,
      game_type TEXT NOT NULL,
      player1 TEXT,
      player2 TEXT,
      player3 TEXT,
      player4 TEXT,
      player5 TEXT,
      player6 TEXT,
      winner TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    INSERT OR IGNORE INTO game_types (name) VALUES ('Catan'), ('Catan New Energies');
  `);
}

export type GameRow = {
  id: number;
  date: string;
  location: string;
  game_type: string;
  player1: string | null;
  player2: string | null;
  player3: string | null;
  player4: string | null;
  player5: string | null;
  player6: string | null;
  winner: string;
  created_at: string;
};

export function getLocations(): string[] {
  const rows = getDB().prepare("SELECT name FROM locations ORDER BY name").all() as { name: string }[];
  return rows.map((r) => r.name);
}

export function getPlayers(): string[] {
  const rows = getDB().prepare("SELECT name FROM players ORDER BY name").all() as { name: string }[];
  return rows.map((r) => r.name);
}

export function getGameTypes(): string[] {
  const rows = getDB().prepare("SELECT name FROM game_types ORDER BY name").all() as { name: string }[];
  return rows.map((r) => r.name);
}

export function getGames(): GameRow[] {
  return getDB()
    .prepare(
      "SELECT id, date, location, game_type, player1, player2, player3, player4, player5, player6, winner, created_at FROM games ORDER BY date DESC, id DESC"
    )
    .all() as GameRow[];
}

export function addLocation(name: string): void {
  getDB().prepare("INSERT OR IGNORE INTO locations (name) VALUES (?)").run(name.trim());
}

export function addPlayer(name: string): void {
  getDB().prepare("INSERT OR IGNORE INTO players (name) VALUES (?)").run(name.trim());
}

export function addGameType(name: string): void {
  getDB().prepare("INSERT OR IGNORE INTO game_types (name) VALUES (?)").run(name.trim());
}

export function addGame(params: {
  date: string;
  location: string;
  game_type: string;
  player1?: string;
  player2?: string;
  player3?: string;
  player4?: string;
  player5?: string;
  player6?: string;
  winner: string;
}): void {
  const stmt = getDB().prepare(`
    INSERT INTO games (date, location, game_type, player1, player2, player3, player4, player5, player6, winner)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    params.date,
    params.location,
    params.game_type,
    params.player1 ?? null,
    params.player2 ?? null,
    params.player3 ?? null,
    params.player4 ?? null,
    params.player5 ?? null,
    params.player6 ?? null,
    params.winner
  );
}
