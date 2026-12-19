# Arise

Private, gamifizierte Fitness-App (Android) mit Game-Master-Bereich. Pokémon-Theme zuerst, Engine themefähig.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/engine` | Reine Spielmathematik (XP, Streak, Preise, Körperwerte) mit Tests |
| `src/theme` | Theme-Packs (Trainer-Edition, Clean Sport) und ThemeProvider mit Track-Sub-Themes |
| `src/screens` | Spieler-App: Pass, Training, Team, Markt, Vital, Workout-Player |
| `src/admin` | Game-Master-Bereich: Bestellungen, Shop, Spielerin, Ad-hoc-Quests |
| `content/catalog.ts` | Quests, Dailies, Ränge, Start-Shop aus dem Katalog |
| `supabase/migrations` | Datenbankschema, RLS und Spiellogik (RPC-Funktionen) |
| `supabase/seed.sql` | Aus `content/catalog.ts` erzeugt (`node --experimental-strip-types scripts/gen-seed.ts`) |

Punkte, Serie und Bestellungen laufen ausschließlich über die RPC-Funktionen in der Datenbank. Der Kontostand ist die Summe von `points_ledger`.

## Einrichtung (einmalig, Game Master)

1. **Supabase-Projekt** anlegen (Region EU).
2. **Repo-Secrets** unter GitHub › Settings › Secrets and variables › Actions anlegen:
   - `SUPABASE_URL` und `SUPABASE_ANON_KEY` (Supabase › Project Settings › API)
   - `SUPABASE_PROJECT_REF` (die ID in der Projekt-URL)
   - `SUPABASE_DB_PASSWORD` (beim Anlegen des Projekts vergeben)
   - `SUPABASE_ACCESS_TOKEN` (supabase.com › Account › Access Tokens)
3. Workflow **Supabase-Datenbank aktualisieren** manuell starten (Actions-Tab). Er spielt Schema und Inhalte ein.
4. **Konten anlegen** in Supabase › Authentication › Users › „Add user“ (Haken bei „Auto confirm“):
   zuerst das eigene Konto (wird automatisch Game Master), danach das Konto der Spielerin.
   Danach unter Authentication › Sign In / Providers neue Registrierungen deaktivieren.
5. Workflow **Android APK** starten. Die APK liegt danach als Artefakt `arise-apk` am Workflow-Lauf.

## Entwicklung

```bash
npm install
cp .env.example .env.local   # Supabase-URL und anon key eintragen
npm run dev
npm test                     # Engine-Tests
./supabase/tests/run.sh -h localhost -U postgres   # DB-Tests gegen lokales Postgres 16
```
