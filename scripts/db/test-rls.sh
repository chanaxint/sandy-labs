#!/usr/bin/env bash
# Applies db/migrations/ to a throwaway local PostgreSQL 16 (with minimal Supabase stubs)
# and runs the row-level security tests in scripts/db/rls-test.sql, the launch integration
# tests in scripts/db/launch-test.sql (0003), the business bots' (bots-test.sql, 0004), billing (billing-test.sql, 0006 and 0007), the call list (calls-test.sql, 0009) and two concurrency races (two connections).
#
#   bash scripts/db/test-rls.sh
#
# Needs PostgreSQL 16 server binaries (/usr/lib/postgresql/16/bin, or PG_BIN=...).
# pgvector is used when installed (apt-get install -y postgresql-16-pgvector); without it
# a stand-in `vector` type is created and the output says so. Exits non-zero on any failure.
# Nothing here touches a real Supabase project.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PORT="${PGTEST_PORT:-54329}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/sandy-rls.XXXXXX")"
chmod 755 "$WORK"

for bin in initdb pg_ctl postgres; do
  [[ -x "$PG_BIN/$bin" ]] || { echo "Missing $PG_BIN/$bin (install postgresql-16 or set PG_BIN)." >&2; exit 2; }
done
PSQL="$(command -v psql || echo "$PG_BIN/psql")"

# initdb refuses to run as root: use the postgres system user then.
if [[ "$(id -u)" == "0" ]]; then
  id postgres >/dev/null 2>&1 || { echo "Running as root needs a 'postgres' system user." >&2; exit 2; }
  chown postgres "$WORK"
  as_db() { runuser -u postgres -- "$@"; }
else
  as_db() { "$@"; }
fi

cleanup() {
  as_db "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

echo "== Local PostgreSQL 16 in $WORK (port $PORT)"
as_db "$PG_BIN/initdb" -D "$WORK/data" -U postgres -A trust --no-sync >"$WORK/initdb.log" 2>&1 \
  || { cat "$WORK/initdb.log"; exit 1; }
as_db "$PG_BIN/pg_ctl" -D "$WORK/data" -l "$WORK/server.log" -w \
  -o "-p $PORT -k $WORK -c listen_addresses=''" start >/dev/null

run_sql() {
  # $1: file. Stops at the first error; NOTICE lines are the test output.
  "$PSQL" -X -q -h "$WORK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -f "$1"
}

echo "== Supabase stubs"
run_sql "$ROOT/scripts/db/supabase-stubs.sql"

if [[ -z "${FORCE_VECTOR_STUB:-}" && -f "$("$PG_BIN/pg_config" --sharedir 2>/dev/null || echo /usr/share/postgresql/16)/extension/vector.control" ]]; then
  echo "== pgvector: installed, using the real extension"
else
  echo "== pgvector: NOT installed - using a stand-in 'vector' type (embedding column not really tested)"
  cat >"$WORK/vector-stub.sql" <<'SQL'
create domain extensions.vector as real[];
SQL
  run_sql "$WORK/vector-stub.sql"
  VECTOR_STUB=1
fi

shopt -s nullglob
for migration in "$ROOT"/db/migrations/*.sql; do
  echo "== Migration $(basename "$migration")"
  if [[ "${VECTOR_STUB:-0}" == "1" ]]; then
    sed -e 's/^create extension if not exists vector with schema extensions;$/-- vector: stub in use/' \
        -e 's/extensions\.vector(1024)/extensions.vector/' "$migration" >"$WORK/migration.sql"
    run_sql "$WORK/migration.sql"
  else
    run_sql "$migration"
  fi
done

echo "== RLS tests"
set +e
run_sql "$ROOT/scripts/db/rls-test.sql" 2>&1 | tee "$WORK/test.log" | sed -e 's/^psql:[^ ]*: NOTICE:  //'
status=${PIPESTATUS[0]}
if [[ "$status" == "0" ]]; then
  echo "== Launch integration tests (0003)"
  run_sql "$ROOT/scripts/db/launch-test.sql" 2>&1 | tee -a "$WORK/test.log" | sed -e 's/^psql:[^ ]*: NOTICE:  //'
  status=${PIPESTATUS[0]}
fi
if [[ "$status" == "0" ]]; then
  echo "== Business bots tests (0004)"
  run_sql "$ROOT/scripts/db/bots-test.sql" 2>&1 | tee -a "$WORK/test.log" | sed -e 's/^psql:[^ ]*: NOTICE:  //'
  status=${PIPESTATUS[0]}
fi
if [[ "$status" == "0" ]]; then
  echo "== Billing tests (0006)"
  run_sql "$ROOT/scripts/db/billing-test.sql" 2>&1 | tee -a "$WORK/test.log" | sed -e 's/^psql:[^ ]*: NOTICE:  //'
  status=${PIPESTATUS[0]}
fi
if [[ "$status" == "0" ]]; then
  echo "== Call list tests (0009)"
  run_sql "$ROOT/scripts/db/calls-test.sql" 2>&1 | tee -a "$WORK/test.log" | sed -e 's/^psql:[^ ]*: NOTICE:  //'
  status=${PIPESTATUS[0]}
fi
set -e

# Concurrency: two connections at once, as the app's servers would make them.
pass() { echo "PASS: $1"; echo "NOTICE:  PASS: $1" >>"$WORK/test.log"; }
fail() { echo "FAIL: $1" >&2; status=1; }
psql_at() { "$PSQL" -X -q -A -t -h "$WORK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }

if [[ "$status" == "0" ]]; then
  echo "== Concurrency tests"
  race_ws="$(psql_at -c "select t.id('ws_race')")"
  user_c="$(psql_at -c "select t.id('user_c')")"

  # Two servers reserve the last allowance (1000 tokens; 600 each) at the same moment:
  # the limits row lock lets exactly one through.
  for i in 1 2; do
    psql_at >"$WORK/reserve-$i.out" 2>&1 <<SQL &
begin;
set local role service_role;
select 'reserved ' || public.reserve_usage('$race_ws', 600, 0);
select pg_sleep(1);
commit;
SQL
    sleep 0.2
  done
  wait || true
  ok=$(cat "$WORK"/reserve-*.out | grep -c '^reserved ' || true)
  refused=$(cat "$WORK"/reserve-*.out | grep -c 'ERROR:  limit:tokens' || true)
  if [[ "$ok" == "1" && "$refused" == "1" ]]; then
    pass "concurrency: two connections reserving the last allowance, exactly one succeeds"
  else
    fail "concurrency: reserve gave $ok success(es), $refused refusal(s)"; cat "$WORK"/reserve-*.out >&2
  fi
  held="$(psql_at -c "select count(*) from public.usage_reservations where workspace_id = '$race_ws'")"
  [[ "$held" == "1" ]] && pass "concurrency: one reservation held after the race" || fail "concurrency: $held reservations held"

  # The same draft imported twice at once (double click, two tabs): one workspace.
  payload="$(psql_at -c "select t.draft('{\"brand\": {\"name\": \"Race Tea\", \"needsName\": false}}')")"
  for i in 1 2; do
    psql_at >"$WORK/import-$i.out" 2>&1 <<SQL &
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '$user_c', true) is not null;
select 'imported ' || public.import_start_draft('$payload'::jsonb, 'key-race-000001');
select pg_sleep(1);
commit;
SQL
    sleep 0.1
  done
  wait || true
  ids=$(grep -h '^imported ' "$WORK"/import-*.out | sort -u | wc -l)
  calls=$(grep -h '^imported ' "$WORK"/import-*.out | wc -l)
  made="$(psql_at -c "select count(*) from public.workspaces where brand_name = 'Race Tea'")"
  if [[ "$calls" == "2" && "$ids" == "1" && "$made" == "1" ]]; then
    pass "concurrency: the same draft imported twice at once gives one workspace, the same id to both"
  else
    fail "concurrency: import gave $calls result(s), $ids distinct id(s), $made workspace(s)"; cat "$WORK"/import-*.out >&2
  fi
fi

passed=$(grep -c 'NOTICE:  PASS: ' "$WORK/test.log" || true)
if [[ "$status" != "0" ]]; then
  echo "== FAILED after $passed passing checks" >&2
  exit 1
fi
echo "== All $passed checks passed${VECTOR_STUB:+ (with the pgvector stand-in)}"
