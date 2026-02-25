/**
 * Google Sheets API v4 client (browser).
 * Uses the user's OAuth access token from @react-oauth/google.
 */

const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

export type SheetNames = "Games" | "Locations" | "Players" | "GameTypes";

const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
};

function authHeaders(accessToken: string) {
  return {
    ...DEFAULT_HEADERS,
    Authorization: `Bearer ${accessToken}`,
  };
}

/** Get values from a range (e.g. "Games!A2:Z" or "Locations!A:A"). */
export async function getValues(
  spreadsheetId: string,
  range: string,
  accessToken: string
): Promise<string[][]> {
  const url = `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;
  const res = await fetch(url, { headers: authHeaders(accessToken) });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Sheets API error: ${res.status}`);
  }
  const data = await res.json();
  return (data.values ?? []) as string[][];
}

/** Append a row to a sheet. */
export async function appendRow(
  spreadsheetId: string,
  sheetName: SheetNames,
  row: string[],
  accessToken: string
): Promise<void> {
  const url = `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(sheetName + "!A:A")}:append?valueInputOption=USER_ENTERED`;
  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ values: [row] }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Sheets API error: ${res.status}`);
  }
}

/** Ensure sheet exists and has headers. Creates sheet and headers if missing. */
export async function ensureSheetWithHeaders(
  spreadsheetId: string,
  sheetName: SheetNames,
  headers: string[],
  accessToken: string
): Promise<void> {
  const info = await fetch(
    `${SHEETS_BASE}/${spreadsheetId}?fields=sheets.properties`,
    { headers: authHeaders(accessToken) }
  ).then((r) => r.json());
  const sheets = (info.sheets ?? []) as { properties: { title: string } }[];
  const exists = sheets.some((s) => s.properties.title === sheetName);
  if (exists) return;

  const addRes = await fetch(
    `${SHEETS_BASE}/${spreadsheetId}:batchUpdate`,
    {
      method: "POST",
      headers: authHeaders(accessToken),
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: { title: sheetName },
            },
          },
        ],
      }),
    }
  ).then((r) => r.json());
  if (addRes.error) throw new Error(addRes.error.message);

  const newSheetId = addRes.replies?.[0]?.addSheet?.properties?.sheetId;
  if (newSheetId === undefined) return;

  await fetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(sheetName + "!A1:Z1")}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: authHeaders(accessToken),
      body: JSON.stringify({ values: [headers] }),
    }
  );
}

/** Create a new spreadsheet with our sheet structure. */
export async function createSpreadsheet(
  title: string,
  accessToken: string
): Promise<string> {
  const res = await fetch(SHEETS_BASE, {
    method: "POST",
    headers: authHeaders(accessToken),
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: "Games" } },
        { properties: { title: "Locations" } },
        { properties: { title: "Players" } },
        { properties: { title: "GameTypes" } },
      ],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  const id = data.spreadsheetId as string;

  const put = async (range: string, values: string[][]) => {
    const r = await fetch(
      `${SHEETS_BASE}/${id}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
      {
        method: "PUT",
        headers: authHeaders(accessToken),
        body: JSON.stringify({ values }),
      }
    );
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.error?.message || "Failed to set sheet data");
    }
  };

  await put("Games!A1:J1", [GAMES_HEADERS]);
  await put("Locations!A1", [["Name"]]);
  await put("Players!A1", [["Name"]]);
  await put("GameTypes!A1:A3", [["Name"], ["Catan"], ["Catan New Energies"]]);

  return id;
}

export const GAMES_HEADERS = [
  "Date",
  "Location",
  "Game Type",
  "Player 1",
  "Player 2",
  "Player 3",
  "Player 4",
  "Player 5",
  "Player 6",
  "Winner",
];
