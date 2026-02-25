"use client";

import { useCallback, useEffect, useState } from "react";
import { useGoogleLogin } from "@react-oauth/google";
import {
  createSpreadsheet,
  getValues,
  appendRow,
  ensureSheetWithHeaders,
  GAMES_HEADERS,
} from "@/lib/sheets";

const SPREADSHEET_ID_KEY = "catan-spreadsheet-id";
const STORAGE_MODE_KEY = "catan-storage-mode";

type StorageMode = "local" | "sheets" | null;

// Unified row for display: [date, location, game_type, ..., winner]
type GameRowDisplay = string[];

export default function Home() {
  const [storageMode, setStorageModeState] = useState<StorageMode>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [spreadsheetId, setSpreadsheetIdState] = useState("");
  const [locations, setLocations] = useState<string[]>([]);
  const [players, setPlayers] = useState<string[]>([]);
  const [gameTypes, setGameTypes] = useState<string[]>([]);
  const [games, setGames] = useState<GameRowDisplay[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setStorageMode = useCallback((mode: StorageMode) => {
    setStorageModeState(mode);
    if (typeof window !== "undefined" && mode) {
      window.localStorage.setItem(STORAGE_MODE_KEY, mode);
    }
  }, []);

  const setSpreadsheetId = useCallback((id: string) => {
    setSpreadsheetIdState(id);
    if (typeof window !== "undefined") window.localStorage.setItem(SPREADSHEET_ID_KEY, id);
  }, []);

  const login = useGoogleLogin({
    onSuccess: (res) => setAccessToken(res.access_token),
    onError: () => setError("Sign-in failed."),
    scope: "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file",
  });

  const loadFromApi = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [locRes, playerRes, typeRes, gamesRes] = await Promise.all([
        fetch("/api/locations"),
        fetch("/api/players"),
        fetch("/api/game-types"),
        fetch("/api/games"),
      ]);
      if (!locRes.ok || !playerRes.ok || !typeRes.ok || !gamesRes.ok) throw new Error("Failed to load");
      const [locData, playerData, typeData, gamesData] = await Promise.all([
        locRes.json(),
        playerRes.json(),
        typeRes.json(),
        gamesRes.json(),
      ]);
      setLocations(Array.isArray(locData) ? locData : []);
      setPlayers(Array.isArray(playerData) ? playerData : []);
      setGameTypes(Array.isArray(typeData) ? typeData : []);
      const rows: GameRowDisplay[] = (Array.isArray(gamesData) ? gamesData : []).map(
        (g: { date: string; location: string; game_type: string; player1?: string; player2?: string; player3?: string; player4?: string; player5?: string; player6?: string; winner: string }) =>
          [g.date, g.location, g.game_type, g.player1 ?? "", g.player2 ?? "", g.player3 ?? "", g.player4 ?? "", g.player5 ?? "", g.player6 ?? "", g.winner]
      );
      setGames(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFromSheet = useCallback(async () => {
    if (!accessToken || !spreadsheetId) return;
    setLoading(true);
    setError(null);
    try {
      const [locRows, playerRows, gameTypeRows, gameRows] = await Promise.all([
        getValues(spreadsheetId, "Locations!A2:A", accessToken),
        getValues(spreadsheetId, "Players!A2:A", accessToken),
        getValues(spreadsheetId, "GameTypes!A2:A", accessToken),
        getValues(spreadsheetId, "Games!A2:J", accessToken),
      ]);
      setLocations(locRows.map((r) => r[0] ?? "").filter(Boolean));
      setPlayers(playerRows.map((r) => r[0] ?? "").filter(Boolean));
      setGameTypes(gameTypeRows.map((r) => r[0] ?? "").filter(Boolean));
      setGames(gameRows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load sheet.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, spreadsheetId]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const mode = window.localStorage.getItem(STORAGE_MODE_KEY) as StorageMode | null;
      if (mode === "local" || mode === "sheets") setStorageModeState(mode);
      const id = window.localStorage.getItem(SPREADSHEET_ID_KEY);
      if (id) setSpreadsheetIdState(id);
    }
  }, []);

  useEffect(() => {
    if (storageMode === "local") loadFromApi();
  }, [storageMode, loadFromApi]);

  useEffect(() => {
    if (storageMode === "sheets" && accessToken && spreadsheetId) loadFromSheet();
  }, [storageMode, accessToken, spreadsheetId, loadFromSheet]);

  // Storage mode picker (no mode chosen yet)
  if (!storageMode) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <div className="card text-center">
          <h1 className="text-2xl font-bold text-[var(--accent)]">Catan Tracker</h1>
          <p className="mt-2 text-[var(--foreground)]/80">
            Choose where to store your games:
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setStorageMode("local")}
              className="btn-primary"
            >
              Use local database (SQLite)
            </button>
            <p className="text-sm text-[var(--foreground)]/70">
              Saves to a file on this computer. No sign-in. Best for personal use.
            </p>
            <button
              type="button"
              onClick={() => login()}
              className="rounded-lg border-2 border-[var(--accent)] bg-transparent px-4 py-2 font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)]/10"
            >
              Sign in with Google (Sheets)
            </button>
            <p className="text-sm text-[var(--foreground)]/70">
              Uses a Google Sheet in your Drive. Sync across devices.
            </p>
          </div>
        </div>
      </main>
    );
  }

  // Sheets: need spreadsheet ID
  if (storageMode === "sheets" && !spreadsheetId) {
    return (
      <SpreadsheetSetup
        accessToken={accessToken!}
        onSetId={setSpreadsheetId}
        onCreateNew={async () => {
          setLoading(true);
          setError(null);
          try {
            const id = await createSpreadsheet("Catan Games", accessToken!);
            setSpreadsheetId(id);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Failed to create sheet.");
          } finally {
            setLoading(false);
          }
        }}
        loading={loading}
        error={error}
      />
    );
  }

  // Sheets flow requires sign-in
  if (storageMode === "sheets" && !accessToken) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <div className="card text-center">
          <h1 className="text-2xl font-bold text-[var(--accent)]">Catan Tracker</h1>
          <p className="mt-2 text-[var(--foreground)]/80">Sign in with Google to use Sheets.</p>
          <button type="button" onClick={() => login()} className="btn-primary mt-6">
            Sign in with Google
          </button>
        </div>
      </main>
    );
  }

  const loadData = storageMode === "local" ? loadFromApi : loadFromSheet;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--accent)]">Catan Tracker</h1>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[var(--foreground)]/60">
            {storageMode === "local" ? "Local (SQLite)" : "Google Sheets"}
          </span>
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading}
            className="text-sm text-[var(--accent)] hover:underline disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-lg bg-red-100 px-4 py-2 text-red-800">
          {error}
        </div>
      )}

      <GameForm
        storageMode={storageMode}
        accessToken={storageMode === "sheets" ? accessToken ?? undefined : undefined}
        spreadsheetId={storageMode === "sheets" ? spreadsheetId : undefined}
        locations={locations}
        players={players}
        gameTypes={gameTypes}
        onSuccess={() => {
          setError(null);
          loadData();
        }}
        onError={setError}
      />

      <GameHistory games={games} loading={loading} />
    </main>
  );
}

function SpreadsheetSetup({
  accessToken,
  onSetId,
  onCreateNew,
  loading,
  error,
}: {
  accessToken: string;
  onSetId: (id: string) => void;
  onCreateNew: () => Promise<void>;
  loading: boolean;
  error: string | null;
}) {
  const [inputId, setInputId] = useState("");

  return (
    <div className="card mx-auto max-w-lg">
      <h2 className="text-xl font-semibold text-[var(--accent)]">
        Connect your Google Sheet
      </h2>
      <p className="mt-2 text-sm text-[var(--foreground)]/80">
        Create a new spreadsheet (we’ll set up the tabs) or paste the ID of an
        existing one. Find the ID in the sheet URL:{" "}
        <code className="rounded bg-[var(--border)] px-1">
          docs.google.com/spreadsheets/d/<strong>SPREADSHEET_ID</strong>/edit
        </code>
      </p>
      {error && (
        <div className="mt-4 rounded-lg bg-red-100 px-4 py-2 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Paste spreadsheet ID"
          value={inputId}
          onChange={(e) => setInputId(e.target.value.trim())}
          className="input-field flex-1 min-w-[200px]"
        />
        <button
          type="button"
          onClick={() => inputId && onSetId(inputId)}
          disabled={!inputId || loading}
          className="btn-primary"
        >
          Use this sheet
        </button>
      </div>
      <button
        type="button"
        onClick={onCreateNew}
        disabled={loading}
        className="btn-primary mt-4"
      >
        {loading ? "Creating…" : "Create new spreadsheet"}
      </button>
    </div>
  );
}

function GameForm({
  storageMode,
  accessToken,
  spreadsheetId,
  locations,
  players,
  gameTypes,
  onSuccess,
  onError,
}: {
  storageMode: "local" | "sheets";
  accessToken?: string;
  spreadsheetId?: string;
  locations: string[];
  players: string[];
  gameTypes: string[];
  onSuccess: () => void;
  onError: (msg: string) => void;
}) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [playerCount, setPlayerCount] = useState(4);
  const [playerNames, setPlayerNames] = useState<string[]>(["", "", "", ""]);
  const [newPlayer, setNewPlayer] = useState("");
  const [gameType, setGameType] = useState("");
  const [newGameType, setNewGameType] = useState("");
  const [winner, setWinner] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const effectiveLocations = [...locations];
  if (newLocation.trim()) effectiveLocations.push(newLocation.trim());

  const effectiveGameTypes = [...gameTypes];
  if (newGameType.trim()) effectiveGameTypes.push(newGameType.trim());

  const addNewPlayer = () => {
    const name = newPlayer.trim();
    if (!name) return;
    const next = [...playerNames];
    while (next.length < 6) next.push("");
    const idx = next.findIndex((p) => !p.trim());
    if (idx !== -1) next[idx] = name;
    else next[next.length - 1] = name;
    setPlayerNames(next.slice(0, 6));
    setNewPlayer("");
  };

  const effectivePlayers = [...players];
  playerNames.forEach((p) => {
    const t = p.trim();
    if (t && !effectivePlayers.includes(t)) effectivePlayers.push(t);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const loc = newLocation.trim() || location;
    const gt = newGameType.trim() || gameType;
    if (!loc || !gt) {
      onError("Please choose or enter Location and Game Type.");
      return;
    }
    const filled = playerNames.map((p) => p.trim()).filter(Boolean);
    if (filled.length < 3 || filled.length > 6) {
      onError("Please enter between 3 and 6 players.");
      return;
    }
    if (!winner || !filled.includes(winner)) {
      onError("Please select the winner from the players in this game.");
      return;
    }
    setSubmitting(true);
    onError("");
    try {
      if (storageMode === "local") {
        const res = await fetch("/api/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date,
            location: loc,
            game_type: gt,
            player1: filled[0] ?? "",
            player2: filled[1] ?? "",
            player3: filled[2] ?? "",
            player4: filled[3] ?? "",
            player5: filled[4] ?? "",
            player6: filled[5] ?? "",
            winner,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to save");
        }
      } else if (accessToken && spreadsheetId) {
        await ensureSheetWithHeaders(
          spreadsheetId,
          "Games",
          GAMES_HEADERS,
          accessToken
        );
        const row = [
          date,
          loc,
          gt,
          filled[0] ?? "",
          filled[1] ?? "",
          filled[2] ?? "",
          filled[3] ?? "",
          filled[4] ?? "",
          filled[5] ?? "",
          winner,
        ];
        await appendRow(spreadsheetId, "Games", row, accessToken);
        if (newLocation.trim() && !locations.includes(newLocation.trim())) {
          await appendRow(spreadsheetId, "Locations", [newLocation.trim()], accessToken);
        }
        for (const p of filled) {
          if (!players.includes(p)) {
            await appendRow(spreadsheetId, "Players", [p], accessToken);
          }
        }
        if (newGameType.trim() && !gameTypes.includes(newGameType.trim())) {
          await appendRow(spreadsheetId, "GameTypes", [newGameType.trim()], accessToken);
        }
      }

      setDate(new Date().toISOString().slice(0, 10));
      setLocation("");
      setNewLocation("");
      setPlayerNames(["", "", "", ""]);
      setNewGameType("");
      setGameType("");
      setWinner("");
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save game.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card mb-8">
      <h2 className="mb-4 text-lg font-semibold text-[var(--accent)]">
        Log a game
      </h2>

      <label className="mb-2 block text-sm font-medium">Date</label>
      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="input-field mb-4"
        required
      />

      <label className="mb-2 block text-sm font-medium">Location</label>
      <div className="mb-4 flex flex-wrap gap-2">
        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="input-field max-w-[200px]"
        >
          <option value="">Select or add below</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Or type new location"
          value={newLocation}
          onChange={(e) => setNewLocation(e.target.value)}
          className="input-field flex-1 min-w-[180px]"
        />
      </div>

      <label className="mb-2 block text-sm font-medium">Game type</label>
      <div className="mb-4 flex flex-wrap gap-2">
        <select
          value={gameType}
          onChange={(e) => setGameType(e.target.value)}
          className="input-field max-w-[200px]"
        >
          <option value="">Select or add below</option>
          {gameTypes.map((gt) => (
            <option key={gt} value={gt}>
              {gt}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Or type new game (e.g. Catan, Catan New Energies)"
          value={newGameType}
          onChange={(e) => setNewGameType(e.target.value)}
          className="input-field flex-1 min-w-[200px]"
        />
      </div>

      <div className="mb-2 flex items-center gap-2">
        <label className="text-sm font-medium">Number of players (3–6)</label>
        <select
          value={playerCount}
          onChange={(e) => {
            const n = Number(e.target.value);
            setPlayerCount(n);
            setPlayerNames((prev) => {
              const next = prev.slice(0, n);
              while (next.length < n) next.push("");
              return next;
            });
          }}
          className="input-field w-20"
        >
          {[3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Add player by name"
          value={newPlayer}
          onChange={(e) => setNewPlayer(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addNewPlayer())}
          className="input-field w-44"
        />
        <button type="button" onClick={addNewPlayer} className="btn-primary">
          Add player
        </button>
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {Array.from({ length: playerCount }, (_, i) => (
          <div key={i} className="flex gap-2">
            <select
              value={playerNames[i] ?? ""}
              onChange={(e) => {
                const next = [...playerNames];
                next[i] = e.target.value;
                setPlayerNames(next);
              }}
              className="input-field flex-1"
            >
              <option value="">Select player</option>
              {effectivePlayers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Or type name"
              value={playerNames[i] ?? ""}
              onChange={(e) => {
                const next = [...playerNames];
                next[i] = e.target.value;
                setPlayerNames(next);
              }}
              className="input-field w-32"
            />
          </div>
        ))}
      </div>

      <label className="mb-2 block text-sm font-medium">Winner</label>
      <select
        value={winner}
        onChange={(e) => setWinner(e.target.value)}
        className="input-field mb-6"
        required
      >
        <option value="">Select winner</option>
        {playerNames
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
      </select>

      <button type="submit" disabled={submitting} className="btn-primary">
        {submitting ? "Saving…" : "Save game"}
      </button>
    </form>
  );
}

function GameHistory({ games, loading }: { games: GameRowDisplay[]; loading: boolean }) {
  if (loading && games.length === 0) return null;
  return (
    <section className="card">
      <h2 className="mb-4 text-lg font-semibold text-[var(--accent)]">
        Recent games
      </h2>
      {games.length === 0 ? (
        <p className="text-[var(--foreground)]/70">No games logged yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left">
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Location</th>
                <th className="py-2 pr-4">Game</th>
                <th className="py-2 pr-4">Winner</th>
              </tr>
            </thead>
            <tbody>
              {games.slice(0, 20).map((row, i) => (
                <tr key={i} className="border-b border-[var(--border)]/60">
                  <td className="py-2 pr-4">{row[0] ?? "—"}</td>
                  <td className="py-2 pr-4">{row[1] ?? "—"}</td>
                  <td className="py-2 pr-4">{row[2] ?? "—"}</td>
                  <td className="py-2 pr-4 font-medium">{row[9] ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
