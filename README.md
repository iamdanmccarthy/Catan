# Catan Tracker

Track your weekly Catan games with friends. You can store data in either:

- **Local (SQLite)** – Saves to a file on your computer (`data/catan.db`). No sign-in, no cloud. Best for personal use on one machine.
- **Google Sheets** – Uses a Google Sheet in your Drive. Requires sign-in; good for syncing across devices.

## Features

- **Date** – When you played
- **Location** – Dropdown of saved locations + type a new one
- **Players** – 3–6 players; dropdown of saved names + add new
- **Game type** – Catan, Catan New Energies, or add more
- **Winner** – Picked from the players in that game
- **History** – Recent games loaded from your sheet

## Using the app

1. Run `npm run dev` and open [http://localhost:3000](http://localhost:3000).
2. Choose **Use local database (SQLite)** or **Sign in with Google (Sheets)**.
3. If local: the app creates `data/catan.db` on first use. No further setup.
4. If Sheets: complete the Google Cloud setup below, then sign in and create or paste a spreadsheet ID.

## Google Cloud setup (only for Sheets)

### 1. Google Cloud (one-time)

The app uses the **Google Sheets API** (free, [quotas](https://developers.google.com/sheets/api/limits) are generous for personal use).

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. **Enable APIs:**  
   **APIs & Services → Library** → enable **Google Sheets API** and **Google Drive API** (for creating new spreadsheets).
4. **OAuth consent screen:**  
   **APIs & Services → OAuth consent screen** → choose **External** (so you and friends with any Google account can sign in).  
   Fill in app name and support email → add **Scopes**: `.../auth/spreadsheets`, `.../auth/drive.file` (or use “Add or remove scopes” and add those).  
   Add **Test users**: your Gmail and any friends who will use the app (no verification needed while in testing mode).
5. **Create credentials:**  
   **APIs & Services → Credentials** → **Create credentials** → **OAuth client ID**  
   - Application type: **Web application**  
   - **Authorized JavaScript origins:** `http://localhost:3000` (and your production URL if you deploy)  
   - Copy the **Client ID**.

### 2. App

```bash
cd Catan
cp .env.example .env.local
```

Edit `.env.local` and set:

```env
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Then:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in with Google, then either **Create new spreadsheet** or paste an existing sheet ID (from the URL: `docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit`).

## Sheet layout

The app uses one spreadsheet with four sheets:

| Sheet      | Purpose                                      |
|-----------|-----------------------------------------------|
| **Games** | One row per game: Date, Location, Game Type, Player 1–6, Winner |
| **Locations** | List of location names (dropdown source)   |
| **Players**   | List of player names (dropdown source)     |
| **GameTypes** | Catan, Catan New Energies, plus any you add |

You can edit these sheets in Google Sheets; the app will read and use the updated lists.

## Tech

- **Next.js 14** (App Router), **React**, **TypeScript**, **Tailwind**
- **@react-oauth/google** for sign-in
- **Google Sheets API v4** from the browser (no backend DB)
