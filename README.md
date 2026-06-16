# Cadence

A calm, minimalist calendar for **Outlook / Microsoft 365** (including shared &
team calendars) and **Google Calendar** — the companion to Plume.

Week view, multi-timezone rail, drag-to-create, drag-to-move, and resize handles.

## Quick start

```bash
npm install
cp .env.example .env   # then fill in the IDs below
npm run dev            # http://localhost:5173
```

## Configuration

### Microsoft (required)

1. Azure Portal → **App registrations** → your app (you can reuse Plume's).
2. **Authentication** → add a **Single-page application** redirect URI:
   `http://localhost:5173`
3. **API permissions** → add delegated Microsoft Graph scopes:
   `Calendars.ReadWrite`, `Calendars.ReadWrite.Shared`, `User.Read`,
   `offline_access`. (You'll be asked to consent on first sign-in.)
4. Put the **Application (client) ID** in `.env`:
   ```
   VITE_AZURE_CLIENT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   VITE_AZURE_AUTHORITY=organizations
   ```

### Google (optional)

1. Google Cloud Console → **APIs & Services** → enable **Google Calendar API**.
2. **Credentials** → create an **OAuth 2.0 Client ID** of type **Web
   application**. Add Authorized JavaScript origin `http://localhost:5173`.
3. Put the client ID in `.env`:
   ```
   VITE_GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
   ```
4. Sign in with Microsoft, then **Connect Google** from the account menu.

Leave `VITE_GOOGLE_CLIENT_ID` blank to run Microsoft-only.

## How it works

- **Auth** (`src/auth`): MSAL redirect flow for Microsoft; Google Identity
  Services token client for Google. Tokens live only in this browser.
- **Providers** (`src/providers`): a small `CalendarProvider` interface with a
  Microsoft Graph adapter and a Google Calendar adapter, normalizing both into a
  single `CalEvent` / `Calendar` shape (times are absolute UTC instants).
- **Data** (`src/data/hooks.ts`): TanStack Query aggregates calendars and events
  across every connected account, plus create / move-resize / delete mutations.
- **Timezones** (`src/lib/time.ts`): pure `Intl` + UTC math — no heavy deps. The
  grid is drawn in the primary (left-most) zone; the rail labels the same hour
  lines in every other zone.

## Features

- Week view with a configurable, nicknameable **multi-timezone rail**
- **Mini month** above a show/hide **calendar list** (Outlook + Google grouped)
- **Click-drag** an empty slot → title popup with calendar picker
- **Drag** events to reschedule; **top/bottom handles** to change start/end
- Now-line, today highlight, all-day strip

### Planned (architected for, not yet built)

Single-key shortcuts · Teams meeting toggle · contacts autocomplete ·
multi-slot selection → meeting-time suggestions to clipboard · Calendly-style
bookable office hours.

## License

MIT © 2026 Tristan Vouga — see [LICENSE](LICENSE).
