#!/usr/bin/env bash
# Lokaler DB-Test: ./supabase/tests/run.sh <psql-Verbindungsoptionen>
set -euo pipefail
cd "$(dirname "$0")/../.."
P="psql $* -v ON_ERROR_STOP=1 -q"
$P -d postgres -c 'drop database if exists arise_test' -c 'create database arise_test'
for f in supabase/tests/supabase_stubs.sql supabase/migrations/*.sql supabase/seed.sql supabase/tests/approval_test.sql supabase/tests/game_logic_test.sql supabase/seed.sql supabase/tests/reseed_test.sql supabase/tests/pokemon_test.sql supabase/tests/missions_test.sql supabase/tests/feedback_test.sql supabase/tests/wishes_test.sql; do
  $P -d arise_test -f "$f"
done
echo "DB-Tests ok"
