#!/usr/bin/env bash
# Disposable PostgreSQL only: never accepts a production connection string.
set -euo pipefail
cd "$(dirname "$0")/.."
container="spawt-payment-tests-${RANDOM}-$$"
cleanup() { docker rm -f "$container" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run --detach --name "$container" --network none \
  -e POSTGRES_HOST_AUTH_METHOD=trust -v "$PWD:/repo:ro" \
  postgres:15-alpine >/dev/null
for attempt in {1..60}; do
  # The image starts a temporary Unix-socket server during initdb. Wait for
  # TCP, enabled only by the final server, to avoid racing its shutdown.
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
database=postgres
sql() { docker exec "$container" psql -X -U postgres -v ON_ERROR_STOP=1 -d "$database" "$@"; }
bootstrap() {
  local migration filename last_version="$1"
  for migration in supabase/migrations/*.sql; do
    filename="${migration##*/}"
    [[ "$filename" == *.down.sql || "${filename:0:4}" > "$last_version" ]] && continue
    sql -f "/repo/$migration"
    # The commercial catalog must exist before the payment migrations.
    if [[ "$filename" == 0002_* ]]; then
      sql -f /repo/supabase/seed/0001_seed_currencies_plans.sql
    fi
  done
}
checks() {
  for test in gold_lieu_prix_final manual_payments admin_audit_actions provider_payment_atomic app_feedback public_unrated_places public_collections place_contributions outing_presence public_place_recency guet_cartographic_locations guet_cartographic_batch abidjan_pilot saved_catalogue_metrics place_practical; do
    sql -f "/repo/supabase/tests/$test.sql"
  done
}
sql -f /repo/supabase/tests/fixtures/full_schema_bootstrap.sql
docker exec "$container" createdb -U postgres --template=postgres spawt_historical_rollback
bootstrap 9999
checks
sql -f /repo/supabase/tests/review_author_marks.sql
sql -f /repo/supabase/tests/directory_place_links.sql
sql -f /repo/supabase/tests/directory_reimport.sql
sql -f /repo/supabase/migrations/0118_directory_reimport.down.sql
sql -f /repo/supabase/migrations/0117_directory_place_links.down.sql
sql -f /repo/supabase/migrations/0117_directory_place_links.sql
sql -f /repo/supabase/tests/directory_place_links.sql
sql -f /repo/supabase/migrations/0118_directory_reimport.sql
sql -f /repo/supabase/tests/directory_reimport.sql
sql -f /repo/supabase/tests/fetes_abidjan.sql
sql -f /repo/supabase/migrations/0110_fetes_abidjan.down.sql
sql -f /repo/supabase/migrations/0110_fetes_abidjan.sql
sql -f /repo/supabase/tests/fetes_abidjan.sql

# The historical rollbacks are a separate test. Later reviews and Fêtes
# legitimately depend on the old catalogue tables.
database=spawt_historical_rollback
bootstrap 0098
# Receipts depend on the pilot install and journey tables. Undo newest first.
sql -f /repo/supabase/migrations/0098_public_place_practical.down.sql
sql -f /repo/supabase/migrations/0097_saved_catalogue_metrics.down.sql
sql -f /repo/supabase/migrations/0096_pilot_funnel_receipts.down.sql
sql -f /repo/supabase/migrations/0095_admin_pilot_funnel.down.sql
sql -f /repo/supabase/migrations/0094_abidjan_pilot_reports.down.sql
sql -f /repo/supabase/migrations/0093_abidjan_pilot.down.sql
sql -f /repo/supabase/migrations/0092_guet_cartographic_locations.down.sql
sql -f /repo/supabase/migrations/0091_public_place_recency.down.sql
sql -c "DO \$\$ BEGIN
  IF to_regprocedure('public.last_spawt_at(public.places)') IS NOT NULL
    OR to_regclass('public.spawt_checkin_verified_recency_idx') IS NOT NULL THEN
    RAISE EXCEPTION 'Place recency rollback incomplete';
  END IF;
END \$\$;"
sql -f /repo/supabase/migrations/0091_public_place_recency.sql
sql -f /repo/supabase/tests/public_place_recency.sql
sql -f /repo/supabase/migrations/0089_outing_engagement.down.sql
sql -f /repo/supabase/migrations/0088_visit_presence.down.sql
sql -f /repo/supabase/migrations/0087_guet_location_evidence.down.sql
sql -f /repo/supabase/migrations/0086_outing_intents.down.sql
sql -f /repo/supabase/migrations/0086_outing_intents.sql
sql -f /repo/supabase/migrations/0085_moderated_place_contributions.down.sql
sql -f /repo/supabase/migrations/0085_moderated_place_contributions.sql
sql -f /repo/supabase/tests/place_contributions.sql
sql -f /repo/supabase/migrations/0087_guet_location_evidence.sql
sql -f /repo/supabase/migrations/0088_visit_presence.sql
sql -f /repo/supabase/migrations/0089_outing_engagement.sql
sql -f /repo/supabase/migrations/0092_guet_cartographic_locations.sql
sql -f /repo/supabase/migrations/0084_public_collections.down.sql
sql -f /repo/supabase/migrations/0084_public_collections.sql
sql -f /repo/supabase/tests/public_collections.sql
sql -f /repo/supabase/migrations/0083_public_unrated_places.down.sql
sql -f /repo/supabase/migrations/0083_public_unrated_places.sql
sql -f /repo/supabase/tests/public_unrated_places.sql
sql -f /repo/supabase/migrations/0082_app_feedback.down.sql
sql -f /repo/supabase/migrations/0082_app_feedback.sql
sql -f /repo/supabase/tests/app_feedback.sql
# Exercise rollback in reverse dependency order, then upgrade again.
for version in 0081 0080 0079; do
  for migration in supabase/migrations/"$version"_*.down.sql; do sql -f "/repo/$migration"; done
done
sql -c "DO \$\$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='plans' AND column_name='price_ttc')
    OR to_regprocedure('public.confirm_provider_payment(text,text,integer,text,timestamptz)') IS NOT NULL
    OR (SELECT price_ht FROM plans WHERE code='b2b_gold') IS DISTINCT FROM 65000 THEN
    RAISE EXCEPTION 'Payment rollback incomplete';
  END IF;
END \$\$;"
for version in 0079 0080 0081; do
  for migration in supabase/migrations/"$version"_*.sql; do
    [[ "$migration" == *.down.sql ]] && continue
    sql -f "/repo/$migration"
  done
done
sql -f /repo/supabase/migrations/0093_abidjan_pilot.sql
sql -f /repo/supabase/migrations/0094_abidjan_pilot_reports.sql
sql -f /repo/supabase/migrations/0095_admin_pilot_funnel.sql
sql -f /repo/supabase/migrations/0096_pilot_funnel_receipts.sql
sql -f /repo/supabase/migrations/0097_saved_catalogue_metrics.sql
sql -f /repo/supabase/migrations/0098_public_place_practical.sql
checks
echo 'Payment SQL: fresh schema, permissions, invoices, rollback and upgrade passed.'
