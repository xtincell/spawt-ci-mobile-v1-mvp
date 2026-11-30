// Print the one-time SQL addition for the existing private demo, after a readback.
// Usage: node scripts/seed-dashboard.mjs <expected-workspace-version>
import { demoActivity } from "../src/demoActivity.js";
const version = Number(process.argv[2]);
if (!Number.isSafeInteger(version) || version < 1) throw new Error("Provide the workspace version observed immediately before this operation.");
const payload = JSON.stringify(demoActivity).replaceAll("'", "''");
console.log(`BEGIN;
DO $seed$
DECLARE affected integer;
BEGIN
 UPDATE public.pro_workspaces
 SET data = jsonb_set(data, '{activity}', '${payload}'::jsonb), version = version + 1, updated_at = now()
 WHERE id = '978b45c8-4523-4897-b9a7-ba9a46a3a7ae' AND slug = 'le-jardin-demo'
 AND is_demo AND version = ${version} AND NOT data ? 'activity';
 GET DIAGNOSTICS affected = ROW_COUNT;
 IF affected <> 1 THEN RAISE EXCEPTION 'Demo workspace changed or activity already exists; inspect before retrying'; END IF;
END $seed$;
COMMIT;`);
