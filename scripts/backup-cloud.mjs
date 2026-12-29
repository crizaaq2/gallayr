#!/usr/bin/env node
/* Backup cloud app_state → backups/cloud-<timestamp>.json  (read-only, safe to run anytime) */
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const REF = 'https://jotmokrlfagimoaucmts.supabase.co';
const KEY = process.env.SB_PUBLISHABLE_KEY || 'sb_publishable_chn52B2z-3YE3cvKUO2qHw_Mj9a-HYI';

const res = await fetch(`${REF}/rest/v1/app_state?id=eq.main`, {
  headers: { apikey: KEY, Authorization: `Bearer ${KEY}` }
});
if (!res.ok) {
  console.error(`FAIL: HTTP ${res.status} ${await res.text()}`);
  process.exit(1);
}
const rows = await res.json();
if (!Array.isArray(rows) || rows.length === 0) {
  console.error('FAIL: app_state row "main" not found');
  process.exit(1);
}
const row = rows[0];
const dir = new URL('.', import.meta.url).pathname.replace(/scripts\/$/, '');
const outDir = path.join(process.cwd(), 'backups');
if (!existsSync(outDir)) await mkdir(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const file = path.join(outDir, `cloud-${stamp}.json`);
await writeFile(file, JSON.stringify({ backed_up_at: new Date().toISOString(), row }, null, 2));

let school = row.school;
if (typeof school === 'string') { try { school = JSON.parse(school); } catch {} }
const s = school && typeof school === 'object' ? school : {};
console.log(`OK  ${file}`);
console.log(`    updated_at=${row.updated_at}  students=${(s.students||[]).length} teachers=${(s.teachers||[]).length} results=${(s.results||[]).length} classes=${(s.classes||[]).length} gone=${(s.gone||[]).length}`);
