# Arise – Hinweise für Claude

- Sprache in UI und Doku: Deutsch. Nutzer will knappe, ehrliche Antworten.
- Spiellogik mit Punkten/Serie/Bestellungen nur in SQL-RPCs (`supabase/migrations`), nie im Client berechnen und schreiben.
- Neue Schema-Änderungen immer als neue Migration, alte Migrationen nicht ändern, sobald sie eingespielt sind.
- Inhalte (Quests, Dailies, Ränge) in `content/catalog.ts` pflegen, danach `node --experimental-strip-types scripts/gen-seed.ts` ausführen; CI prüft, dass `supabase/seed.sql` aktuell ist.
- Vor Commit: `npx tsc -b`, `npm test`, und DB-Tests mit `supabase/tests/run.sh`.
- Begriffe in der Oberfläche über `useTheme().t(key)` und `trackName(id)`, keine Theme-Begriffe hart codieren.
- Capacitor 8 (Node 22). Kein window.alert/confirm, stattdessen `Modal`.
