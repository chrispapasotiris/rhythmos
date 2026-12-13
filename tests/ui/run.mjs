// Ρυθμός — UI tests that actually run (node, no browser needed).
// Run: node tests/ui/run.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const UI = path.join(ROOT, 'ui');
let failures = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log('PASS', name);
  else { failures++; console.error('FAIL', name, extra); }
};

// 1. every JS file parses
const jsDir = path.join(UI, 'js');
for (const f of readdirSync(jsDir).filter(f => f.endsWith('.js'))) {
  const r = spawnSync(process.execPath, ['--check', path.join(jsDir, f)], { encoding: 'utf8' });
  ok(`syntax ${f}`, r.status === 0, r.stderr);
}

// 2. offline-first invariants: no CDN, no service worker, no remote code
const html = readFileSync(path.join(UI, 'index.html'), 'utf8');
ok('no CDN references', !/cdn\.jsdelivr|unpkg|googleapis/.test(html));
ok('no service worker registration', !/serviceWorker/.test(html));
ok('no manifest.webmanifest link', !/manifest\.webmanifest/.test(html));
let allJs = '';
for (const f of readdirSync(jsDir)) allJs += readFileSync(path.join(jsDir, f), 'utf8');
ok('no document.write', !allJs.includes('document.write'));
ok('no sw.js / good/ machinery', !/sw\.js|good\/index/.test(allJs));
ok('no eval / new Function outside the inline-rescue shim', !/\beval\(|new Function\(/.test(readdirSync(jsDir).filter(f=>f.endsWith('.js')&&f!=='00-inline-shim.js').map(f=>readFileSync(path.join(jsDir,f),'utf8')).join('\n')));
const jsNoWiki = readdirSync(jsDir).filter(f=>f.endsWith('.js')&&f!=='61-wiki.js').map(f=>readFileSync(path.join(jsDir,f),'utf8')).join('\n');
const urls = jsNoWiki.match(/https?:\/\/[^"'\s)<>]+/g) || [];
const nonSvg = urls.filter(u => !u.startsWith('http://www.w3.org'));
ok('no external URLs in JS', nonSvg.length === 0, nonSvg.join(','));
const wikiUrls = (readFileSync(path.join(jsDir,'61-wiki.js'),'utf8').match(/https?:\/\/[^"'\s)<>]+/g)||[]).filter(u=>!u.startsWith('http://www.w3.org'));
ok('wiki module talks only to wikipedia hosts', wikiUrls.every(u=>/^https:\/\/([a-z]+\.)?wikipedia\.org\//.test(u)||u.startsWith('https://upload.wikimedia.org/')), wikiUrls.join(','));

// 3. themes: exactly the 7 flat ones, worlds removed
const themes = readFileSync(path.join(jsDir, '22-themes.js'), 'utf8');
const rhBlock = themes.slice(themes.indexOf('var RH_THEMES=['), themes.indexOf('];', themes.indexOf('var RH_THEMES=[')));
const ids = [...rhBlock.matchAll(/\{id:'([a-z0-9]+)',n:'/g)].map(m => m[1]);
ok('7 flat themes', ids.length === 7 && ids.join(',') === 'light,paper,nature,butterflies,blue,dusk,dark', ids.join(','));
ok('world3d/blackhole gone from themes', !/world3d|blackhole/.test(themes));
ok('single theme group', !/Κόσμοι/.test(themes));

// 4. repairs module restores the dead-block functions
const repairs = readFileSync(path.join(jsDir, '46-repairs.js'), 'utf8');
for (const fn of ['sleepSleep', 'sleepCardHTML', 'logDel', 'rateDay', 'setExam', 'examCardHTML']) {
  ok(`repairs define ${fn}`, repairs.includes(`function ${fn}(`));
}

// 5. import guard behaves (run the real module in a sandbox)
const stab = readFileSync(path.join(jsDir, '41-stability.js'), 'utf8');
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(stab, ctx);
const good = { logs: [{ type: 'fixed', id: 'a', start: 1, end: 2, dur: 1 }], fixedDefs: [], monthlyDefs: [], courses: [], reminders: [] };
ok('guard accepts good backup', ctx.rhValidateBackup(good).ok === true);
ok('guard rejects missing arrays', ctx.rhValidateBackup({ logs: [] }).ok === false);
ok('guard rejects bad log times', ctx.rhValidateBackup({ ...good, logs: [{ type: 'fixed', id: 'a', start: 'x', end: 2, dur: 1 }] }).ok === false);
ok('guard rejects giant string', ctx.rhValidateBackup({ ...good, note: 'x'.repeat(20001) }).ok === false);
ok('guard rejects non-finite number', ctx.rhValidateBackup({ ...good, logs: [{ type: 'fixed', id: 'a', start: 1, end: 2, dur: null }] }).ok === false);

// 6. audio placeholders documented
ok('audio README present', existsSync(path.join(UI, 'audio', 'README.md')));

// 6b. crash guard: file tracks must load via fetch->blob, never direct src
const resilient = readFileSync(path.join(jsDir, '09-audio-resilient.js'), 'utf8');
ok('file tracks use blob guard', !/audStartUrl\(tr\.url/.test(resilient) && /fetch\(tr\.url\)/.test(resilient));

// 6c. scanner: edge mode added WITHOUT removing 4-point mode
const scanner = readFileSync(path.join(jsDir, '45-tools-scanner.js'), 'utf8');
ok('scanner rigid edges present', /function dragEdge\(/.test(scanner) && /q0\[k\]\.x\+dx/.test(scanner) && /scQe/.test(scanner));
ok('scanner 4-point mode intact', /function dragCorner\(/.test(scanner) && /scQhtl/.test(scanner));
ok('scanner no confusing toggle', !/edgeToggle/.test(scanner) && !/scEdge/.test(scanner));

// 6d. activities: 3x3 grid view + compact metrics, list default untouched
const acts = readFileSync(path.join(jsDir, '39-activities.js'), 'utf8');
const actCss = readFileSync(path.join(ROOT, 'ui/css/21-activities.css'), 'utf8');
ok('activities grid view present', /function rhActSetView\(/.test(acts) && /act-grid3/.test(actCss) && /repeat\(3,minmax\(0,1fr\)\)/.test(actCss));
ok('activities compact metrics', /\.activity \.metric\{padding:4px 7px/.test(actCss));
ok('grid class cannot leak to other tabs', /g&&currentTab==='activities'/.test(acts));
ok('grid minimal cards 1:1.25 + play', /aspect-ratio:1\/1\.25/.test(actCss) && /content:'▶'/.test(actCss));

// 6f. hold&drag on touch + live color input + thin panel handle

// 6e. desktop shell: single-document panels, no iframes, mobile path untouched
const shell = readFileSync(path.join(jsDir, '50-desktop-shell.js'), 'utf8');
const idxHtml = readFileSync(path.join(UI, 'index.html'), 'utf8');
ok('desktop shell wired', idxHtml.includes('js/50-desktop-shell.js') && idxHtml.includes('css/24-desktop.css'));
ok('desktop shell single-doc', !/iframe/i.test(shell) && /renderAllPanels/.test(shell) && /IS_DESKTOP/.test(shell));
ok('desktop shell early-return on mobile', /if\(!IS_DESKTOP\)return;/.test(shell));
ok('desktop shell drag swap + toggle', /rh_panel_order/.test(shell) && /rh_ui_mode/.test(shell) && /rhModeToggle/.test(shell));

// 6f. hold&drag on touch + live color input + thin panel handle
const gm = readFileSync(path.join(jsDir, '47-grid-minimal.js'), 'utf8');
ok('tile tap + live color sync module', /rhTileTap/.test(acts) && /input\[type=color\]/.test(gm) && idxHtml.includes('js/47-grid-minimal.js'));
ok('thin center panel handle', /rh-bar/.test(shell) && !/⠿/.test(shell));
ok('view toggle icons right-aligned below +Νέα', /RH_VICON_GRID/.test(acts) && /justify-content:flex-end/.test(actCss));
ok('grid mini buttons scoped to cards only', /\.act-grid3 \.card\.activity \.actions \.btn-primary/.test(actCss));

// 7. SYNC CORE: migration / merge / envelope — real unit tests in a VM sandbox
const syncSrc = readFileSync(path.join(jsDir, '48-sync-core.js'), 'utf8');
const sandbox = { window: {}, btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  atob: (s) => Buffer.from(s, 'base64').toString('binary'), escape, unescape,
  Date, JSON, Math, Object, Array, String, Number, Promise, Error, isFinite, console };
vm.createContext(sandbox);
vm.runInContext(syncSrc, sandbox);
const S = sandbox.window.rhSync;
ok('sync core exposed', !!S && typeof S.merge === 'function');
const base = () => ({ fixedDefs: [{ id: 'a', name: 'x', updatedAt: 100 }], courses: [], monthlyDefs: [], reminders: [],
  logs: [{ id: 'l1', start: 1, end: 2 }], deleted: {}, metaUpdatedAt: 0, settings: { theme: 'light' },
  dailyPlans: {}, weeklyReviews: [], active: null });
let A = base(), B = base();
B.fixedDefs[0].updatedAt = 200; B.fixedDefs[0].name = 'y';
let M = S.merge(A, B);
ok('merge newest-wins', M.fixedDefs[0].name === 'y');
A = base(); B = base(); B.deleted = { a: 300 };
M = S.merge(A, B);
ok('merge tombstone removes', M.fixedDefs.length === 0);
A = base(); B = base(); B.fixedDefs = [{ id: 'a', name: 'z', updatedAt: 400 }]; B.deleted = { a: 300 };
M = S.merge(A, B);
ok('merge resurrection after tombstone', M.fixedDefs.length === 1 && M.fixedDefs[0].name === 'z');
A = base(); B = base(); B.logs = [{ id: 'l1', start: 1, end: 2 }, { id: 'l2', start: 3, end: 4 }];
M = S.merge(A, B);
ok('merge logs union dedupe', M.logs.length === 2);
M = S.merge(base(), base());
ok('merge identical idempotent', JSON.stringify(M.fixedDefs) === JSON.stringify(base().fixedDefs));
const env = S.makeEnvelope('192.168.1.5', 43210, 't'.repeat(43), Date.now() + 60000);
ok('envelope roundtrip', S.parseEnvelope(env) && S.parseEnvelope(env).h === '192.168.1.5');
ok('envelope rejects public ip', S.parseEnvelope(S.makeEnvelope('8.8.8.8', 43210, 't'.repeat(43), Date.now() + 60000)) === null);
ok('envelope rejects expired', S.parseEnvelope(S.makeEnvelope('10.0.0.2', 43210, 't'.repeat(43), Date.now() - 1)) === null);
ok('envelope rejects bad token', S.parseEnvelope(S.makeEnvelope('10.0.0.2', 43210, 'short', Date.now() + 60000)) === null);
ok('envelope rejects garbage', S.parseEnvelope('RHYTHMOSLINK1.!!!!') === null && S.parseEnvelope('X'.repeat(3000)) === null);
const mig = S.migrate({ fixedDefs: [{ id: 'q' }] });
ok('migration stamps updatedAt + deleted', mig.fixedDefs[0].updatedAt === 0 && !!mig.deleted);

// 8. S2: vendored libs + sync UI + PDF tools wiring
for (const v of ['jsqr-1.4.0.js','qrcode-generator-1.4.4.js','pdf-lib-1.17.1.min.js']) {
  ok('vendored ' + v, readFileSync(path.join(UI, 'vendor', v), 'utf8').length > 10000);
}
ok('vendor licenses recorded', /Apache-2.0/.test(readFileSync(path.join(UI,'vendor','LICENSES.md'),'utf8')));
const sy = readFileSync(path.join(jsDir, '49-sync-ui.js'), 'utf8');
const pd = readFileSync(path.join(jsDir, '51-pdf-tools.js'), 'utf8');
ok('sync ui: both roles, jsQR attemptBoth, icon torch (photo fallback removed by owner)', /syHost/.test(sy) && /syScan/.test(sy) && /attemptBoth/.test(sy) && /syTorch/.test(sy) && !/syPhoto/.test(sy));
ok('sync ui: merge on both sides + escape cleanup', /rhSync\.merge/.test(sy) && /Escape/.test(sy) && /sync_host_take/.test(sy));
ok('pdf tools: merge + split with caps', /PDFDocument\.create/.test(pd) && /copyPages/.test(pd) && /32\*1024\*1024/.test(pd) && /MAX_PAGES=2000/.test(pd));
ok('s2 wired in index', idxHtml.includes('vendor/jsqr-1.4.0.js') && idxHtml.includes('js/49-sync-ui.js') && idxHtml.includes('js/51-pdf-tools.js'));
ok('rust host receives peer state', /sync_host_take/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')));
ok('toggle hidden inside tools', /rh-in-tool/.test(shell) && /TOOL_ROOTS/.test(shell));
ok('crop and quad are separate modes; corners always, edges crop-only', /scModeCrop/.test(scanner) && /scModeQuad/.test(scanner) && /h\.style.display='';h\.classList\.toggle\('sc-qh-crop',cropMode==='crop'\)/.test(scanner) && /cropMode==='crop'\?'':'none'/.test(scanner));
ok('side-panel main queries scoped', /\\bmain\\b/.test(shell) && /rhBody_'\+ctx/.test(shell));
const up = readFileSync(path.join(jsDir, '52-update-ui.js'), 'utf8');
const upRs = readFileSync(path.join(ROOT, 'src-tauri', 'src', 'updater.rs'), 'utf8');
ok('update UI: consent + progress + cancel + rollback', /set_internet_consent/.test(up) && /update-progress/.test(up) && /cancel_update/.test(up) && /rollback_update/.test(up));
ok('updater: consent fail-closed + digest cross-check + part rename', /unwrap_or\(false\)/.test(upRs) && /cross_check_digest/.test(upRs) && /with_extension\("part"\)/.test(upRs) && /api.github.com/.test(upRs));
const rel = readFileSync(path.join(ROOT, '.github', 'workflows', 'release.yml'), 'utf8');
ok('handles laid out every render', /layoutQuad\(\)\{[\s\S]{0,1400}?layoutEdges\(\);/.test(scanner));
ok('shell does not swallow header', /pointer-events:none/.test(readFileSync(path.join(UI,'css','24-desktop.css'),'utf8')));
ok('toolbar injection tab-gated', /if\(currentTab!=='activities'\)return;/.test(readFileSync(path.join(jsDir,'27-polish.js'),'utf8')));
ok('pdf full-screen viewer present', /pd-full/.test(pd) && /renderCurrent/.test(pd) && !/renderGrid/.test(pd) && /pdfjsLib/.test(pd) && idxHtml.includes('vendor/pdfjs-3.11.174.min.js'));
ok('compact scanner toolbar, neutral Τέλος', /sc-mode/.test(scanner) && !/sc-btn pri" id="scDone/.test(scanner));
ok('sync button own class, gear menu untouched', /className='sync-btn'/.test(sy) && !/className='gear-btn'/.test(sy));
ok('previous sync icon restored', /M4 12a8 8 0 0 1 14-5/.test(sy));
ok('brief contract: IDENTICAL + focus + dedupe + isolation', /resp\.IDENTICAL/.test(sy) && /focusDistance:0\.72/.test(sy) && /lastData/.test(sy) && /AP\/client isolation/.test(sy));
ok('commitEdit restored (Τέλος/back/X alive)', /function commitEdit\(\)/.test(scanner));
ok('crop shows corners AND edges, thin handles', /h\.style.display='';h\.classList\.toggle\('sc-qh-crop',cropMode==='crop'\)/.test(scanner) && /width:16px;height:16px/.test(readFileSync(path.join(UI,'css','23-tools.css'),'utf8')) && /width:26px;height:7px/.test(readFileSync(path.join(UI,'css','23-tools.css'),'utf8')));
ok('grid icon-like: no info, bare play', /\.act-grid3 \.metrics,/.test(actCss) && /content:'▶';font-size:1\.6rem/.test(actCss));
ok('list thin bar handle + shorter metrics', /\.card\.activity \.rh-grip\{position:absolute/.test(actCss) && /padding:4px 7px;gap:2px/.test(actCss));
ok('sync popover opaque sheet + anchored under button', /\.sy-card\{position:absolute;background:var\(--sheet-bg\)/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')) && /function place\(\)/.test(sy) && /syncBtn/.test(sy));
ok('QR canvas explicit px + quiet zone', /function qrCanvas\(text,avail\)/.test(sy) && /cv\.style\.width=S\+'px'/.test(sy) && /q=4,N=n\+q\*2/.test(sy));
ok('crop: corner = two edge handles, edges axis-locked', /if\(cropMode==='crop'\)\{if\(which==='L'\|\|which==='R'\)dy=0;else dx=0;\}/.test(scanner) && /var vp=\(k===0\|\|k===3\)\?\[0,3\]:\[1,2\]/.test(scanner));
ok('crop corners are brackets not dots', /\.sc-qh-crop#scQhtl\{border-left:3px solid/.test(readFileSync(path.join(UI,'css','23-tools.css'),'utf8')));
ok('filter preview-only (no DB.put in setFilter)', /function setFilter\(f\)\{\nvar pg=S\.pages\[S\.idx\];if\(!pg\)return;\n\/\* Προεπισκόπηση μόνο/.test(scanner));
ok('withGlobalTauri enabled (native bridge exists)', /"withGlobalTauri": true/.test(readFileSync(path.join(ROOT,'src-tauri','tauri.conf.json'),'utf8')));
ok('sync invoke guarded + Orbit-like chrome', /Το sync απαιτεί native build/.test(sy) && /Συγχρονισμός/.test(sy) && /sy-banner/.test(sy) && /Κωδικός: /.test(sy) && /sy-old/.test(sy) && /Κλείσιμο/.test(sy));
ok('no stuck placeholder text', !/Δημιουργία QR/.test(sy));
ok('offline file transfer merge', /syExpFile/.test(sy) && /rhSync\.merge\(state,obj\)/.test(sy));
ok('client: numbered steps, cam on/off, code placeholder, sync button', /syCamStop/.test(sy) && /π\.χ\. ABCD-2345/.test(sy) && /Συγχρονισμός και των δύο συσκευών/.test(sy) && /sy-sync/.test(sy) && /sync_resolve_code/.test(sy));
ok('mobile safe: delegation gated by shellOn; live mode switch', /rhShellIsOn&&window.rhShellIsOn\(\)/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /function switchMode/.test(readFileSync(path.join(jsDir,'50-desktop-shell.js'),'utf8')) && !/location.reload/.test(readFileSync(path.join(jsDir,'50-desktop-shell.js'),'utf8')));
ok('note live = colour only, no border', /\.rh-note-btn\.live\{color:var\(--primary\)\}/.test(readFileSync(path.join(UI,'css','10-budget.css'),'utf8')));
ok('android post-init: icons, camera permission, install handoff, label', /cp -r src-tauri\/icons\/android\/\./.test(rel) && /android-camera.py/.test(rel) && /android.permission.CAMERA/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /REQUEST_INSTALL_PACKAGES/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /FileProvider/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /Ρυθμός/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && !/requestPermissions/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')));
ok('icon v2 coral accent, no amber', /CORAL = \(255, 106, 61\)/.test(readFileSync(path.join(ROOT,'scripts','make_app_icon.py'),'utf8')) && !/AMBER/.test(readFileSync(path.join(ROOT,'scripts','make_app_icon.py'),'utf8')));
ok('petrol icon set + android adaptive + safe-area header', readFileSync(path.join(ROOT,'scripts','make_app_icon.py'),'utf8').includes('PETROL')||readFileSync(path.join(ROOT,'scripts','make_app_icon.py'),'utf8').includes('DEEP') && existsSync(path.join(ROOT,'src-tauri','icons','android','mipmap-anydpi-v26','ic_launcher.xml')) && readFileSync(path.join(ROOT,'src-tauri','icons','icon.png')).length>1000 && /env\(safe-area-inset-top/.test(readFileSync(path.join(UI,'css','01-base.css'),'utf8')));
ok('brand meta + README current', /content="#0A5560"/.test(idxHtml) && /content="3\.0\.37"/.test(idxHtml) && /3\.0\.37/.test(readFileSync(path.join(ROOT,'README.md'),'utf8')) && /Συγχρονισμός LAN/.test(readFileSync(path.join(ROOT,'README.md'),'utf8')));
/* --- functional regression: sync merge (audit tickets 1,3,7) --- */
{
  const vm = await import('node:vm');
  const src = readFileSync(path.join(jsDir, '48-sync-core.js'), 'utf8');
  const sandbox = { window: {}, JSON, Date, Math, Object, Array, String, Number,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    escape, unescape, console };
  sandbox.window = sandbox; vm.createContext(sandbox); vm.runInContext(src, sandbox);
  const S = sandbox.rhSync;
  const L = (id, start) => ({ type: 'fixed', id, start, end: start + 60000, dur: 1, updatedAt: start });
  const base = { logs: [], fixedDefs: [], courses: [], monthlyDefs: [], reminders: [], deleted: {}, logDeleted: {}, planDeleted: {}, dailyPlans: {}, metaUpdatedAt: 0 };
  const a = JSON.parse(JSON.stringify(base)); a.logs = [L('gym', 1000), L('gym', 2000), L('gym', 3000)];
  const b = JSON.parse(JSON.stringify(base)); b.logs = [L('gym', 2000), L('gym', 4000)];
  const m = S.merge(a, b);
  ok('regression: same-activity sessions survive merge (ticket 1)', m.logs.length === 4);
  const m2 = S.merge(a, JSON.parse(JSON.stringify(a)));
  ok('regression: identical logs dedupe (ticket 1)', m2.logs.length === 3);
  const c = JSON.parse(JSON.stringify(base)); c.logs = [L('gym', 2000)];
  const d = JSON.parse(JSON.stringify(base)); d.logs = []; d.logDeleted = { 'fixed|gym|2000|62000': 9999 };
  ok('regression: deleted log stays deleted (ticket 3)', S.merge(c, d).logs.length === 0);
  const e = JSON.parse(JSON.stringify(base)); e.dailyPlans = { '2026-12-06': { slots: [], updatedAt: 10 } };
  const f = JSON.parse(JSON.stringify(base)); f.dailyPlans = { '2026-12-06': { slots: [1], updatedAt: 20 } };
  ok('regression: newer dailyPlan wins (ticket 7)', S.merge(e, f).dailyPlans['2026-12-06'].slots.length === 1);
}
ok('audit fixes wired: tombstones, plans stamp, undo, native import, boot restore', /shadowPlans/.test(readFileSync(path.join(jsDir,'48-sync-core.js'),'utf8')) && /tombLogs/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /untombLogs\(state,u.logs\)/.test(readFileSync(path.join(jsDir,'11-undo.js'),'utf8')) && /invoke\('save_state',\{json:payload\}\)/.test(readFileSync(path.join(jsDir,'40-data.js'),'utf8')) && /load_state/.test(readFileSync(path.join(jsDir,'41-stability.js'),'utf8')));
ok('audit sync.rs: code+expiry bind, bool serve_one, schema guard, offline lan', /fn resolve_accepts/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /forged_envelope_wrong_code_rejected/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /fn serve_one\(mut stream: TcpStream\) -> bool/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /if serve_one\(stream\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /validate_json\(&incoming\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /192\.168\.255\.255:80/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')));
ok('audit storage: real write path tested, throttled + retained backups', /pub fn write_state_locked/.test(readFileSync(path.join(ROOT,'src-tauri','src','storage.rs'),'utf8')) && /real_write_path_throttles_backups/.test(readFileSync(path.join(ROOT,'src-tauri','src','storage.rs'),'utf8')) && /retention_keeps_daily_points/.test(readFileSync(path.join(ROOT,'src-tauri','src','storage.rs'),'utf8')));
ok('audit updater: consent TTL, NSIS /S, streamed manifest cap, locked rollback', /fn consent_fresh/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /600_000/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /\.arg\("\/S"\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /resp\.chunk\(\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /write_state_locked\(&store, &txt\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')));
ok('editors without example placeholders', !/π\.χ\. Γυμναστήριο/.test(acts+readFileSync(path.join(jsDir,'27-polish.js'),'utf8')+readFileSync(path.join(jsDir,'26-courses.js'),'utf8')) && !/π\.χ\. Κβαντική/.test(acts+readFileSync(path.join(jsDir,'27-polish.js'),'utf8')));
ok('explanatory notes removed', !/Το υπόλοιπο βασίζεται/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && !/Άλλαξε τις τιμές επιτόπου/.test(readFileSync(path.join(jsDir,'30-pomodoro.js'),'utf8')) && !/λίγες φορές τον μήνα/.test(acts) && !/Καμία μηνιαία επιλογή\. Πάτα/.test(acts+readFileSync(path.join(jsDir,'26-courses.js'),'utf8')));
ok('tiles: square color tiles, tap toggle, no controls in grid', /rh-tile-tag/.test(actCss) && /aspect-ratio:1\/1/.test(actCss) && /function rhTileTap/.test(acts) && /\.act-grid3 \.card\.activity>\*\{display:none!important\}/.test(actCss) && /rh-tile-tag/.test(readFileSync(path.join(jsDir,'27-polish.js'),'utf8')));
ok('color swatch without gray seam', /::-webkit-color-swatch\{border:0/.test(actCss));
ok('android compile: desktop-gated single instance + ndk-context bridge', /#\[cfg\(desktop\)\]/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && !/run_on_android_context/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')) && /ndk-context = "0\.1"/.test(readFileSync(path.join(ROOT,'src-tauri','Cargo.toml'),'utf8')) && /attach_current_thread_permanently/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')));
ok('onboarding overlay created once, not rebuilt by render', /var rhObLive=null;/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /if\(state.onboardingComplete\|\|rhObLive\)return;/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')));
ok('toast bottom of screen above every overlay', /#toast\{top:auto!important/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')) && /z-index:5000/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')));
ok('mobile update panel = bottom sheet', /@media\(max-width:700px\)\{\n\.up-card\{position:fixed/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')) && /window.innerWidth<=700/.test(up));
ok('updater messages friendly, no raw urls in toast', /api-rate-limit\|rate limit/.test(up) && /replace\(\/url=/.test(up));
ok('android install handoff: unknown-sources flow + FileProvider + installer', /canRequestPackageInstalls/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /getUriForFile/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /MANAGE_UNKNOWN_APP_SOURCES/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')));
ok('android CI: rust-cache, prebuilt CLI, 4 ABIs, thin LTO', /Swatinem\/rust-cache@/.test(rel) && /npm install -g @tauri-apps\/cli/.test(rel) && /i686-linux-android/.test(rel) && /CARGO_PROFILE_RELEASE_LTO: thin/.test(rel) && /tauri android build --apk/.test(rel));
ok('bridge never runs JNI at boot; null VM guard', /var probed=false;/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && /if\(p\)probe\(\)/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && /ctx.vm\(\).is_null\(\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')));
ok('splash covers first paint; teardown fail-safe', idxHtml.includes('id="rhSplash"') && /function rhSplashBye/.test(readFileSync(path.join(jsDir,'31-boot.js'),'utf8')) && /setTimeout\(rhSplashBye,2500\)/.test(readFileSync(path.join(jsDir,'31-boot.js'),'utf8')));
ok('onboarding buttons use real listeners, stable step geometry', /bNext.addEventListener\('click'/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && !/onclick="nextOb/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /min-height:430px/.test(readFileSync(path.join(UI,'css','01-base.css'),'utf8')));
ok('launcher label forced to app_name string', /android:label="\(\?!@\)/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')));
ok('post-publish 404 step removed', !/post_publish_check/.test(rel));
ok('inline-handler rescue shim first + unsafe-eval for it', idxHtml.indexOf('js/00-inline-shim.js')<idxHtml.indexOf('js/01-core.js') && /window.__rhInlineShim=true/.test(readFileSync(path.join(jsDir,'00-inline-shim.js'),'utf8')) && /unsafe-eval/.test(readFileSync(path.join(ROOT,'src-tauri','tauri.conf.json'),'utf8')));
ok('one clock design everywhere', /window.rhClockSVG=function/.test(readFileSync(path.join(jsDir,'00-brand.js'),'utf8')) && /rhClockSVG\(64\)/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /rhClockSVG\(48\)/.test(readFileSync(path.join(jsDir,'31-boot.js'),'utf8')) && /#0f766e/.test(idxHtml));
ok('boot diagnostic fully removed', !existsSync(path.join(jsDir,'00-diag.js')) && !idxHtml.includes('00-diag.js') && !/rhDiag|RH-DIAG/.test(allJs));
ok('onboarding finish survives saveState throw; single-box clock', /try\{saveState\(\);\}catch\(e\)\{\}ov.remove/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /has-svg/.test(readFileSync(path.join(UI,'css','01-base.css'),'utf8')));
ok('tap retarget + bands, no eval dependency', /window.__rhTapFix=true/.test(readFileSync(path.join(jsDir,'00-tapfix.js'),'utf8')) && /elementsFromPoint/.test(readFileSync(path.join(jsDir,'00-tapfix.js'),'utf8')) && idxHtml.indexOf('js/00-tapfix.js')<idxHtml.indexOf('js/01-core.js'));
ok('tauri CSP modification disabled so our CSP applies verbatim', /"dangerousDisableAssetCspModification": true/.test(readFileSync(path.join(ROOT,'src-tauri','tauri.conf.json'),'utf8')));
ok('onboarding without compositor animation', /\.onboarding-overlay\{position:fixed;inset:0;z-index:140;background:var\(--body-bg\);display:block/.test(readFileSync(path.join(UI,'css','01-base.css'),'utf8')));
ok('wellness: opt-in consent, event-only bridge, camera iframe', /rhWellConsent/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /ev.source!==f.contentWindow/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /allow="camera"/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && !/fetch\(|XMLHttpRequest/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')));
ok('wellness: ortho bundled, sim-first, parent-command bridge', existsSync(path.join(UI,'wellness','ortho.html')) && /ortho-wellness/.test(readFileSync(path.join(UI,'wellness','ortho.html'),'utf8')) && /rhythmos-wellness/.test(readFileSync(path.join(UI,'wellness','ortho.html'),'utf8')) && /vendor\/vision_bundle/.test(readFileSync(path.join(UI,'wellness','ortho.html'),'utf8')));
ok('wellness card in settings + overlay css', /rhWellnessCardHTML\(\)/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /#rhWellRoot\{position:fixed;inset:0;z-index:1200/.test(readFileSync(path.join(UI,'css','26-wellness.css'),'utf8')));
ok('wellness hub: LAN-only, code auth, rate limit, numbers-only', /is_rfc1918\(&peer\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','wellness.rs'),'utf8')) && /FAILS_PER_MIN/.test(readFileSync(path.join(ROOT,'src-tauri','src','wellness.rs'),'utf8')) && /MAX_CMD/.test(readFileSync(path.join(ROOT,'src-tauri','src','wellness.rs'),'utf8')) && /\/wellness\/state/.test(readFileSync(path.join(ROOT,'src-tauri','src','wellness.rs'),'utf8')));
ok('wellness commands registered', /mod wellness;/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && (readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8').match(/wellness::wellness_/g)||[]).length===8);
ok('wellness remote relay validates peer/port/code', /fn valid_peer/.test(readFileSync(path.join(ROOT,'src-tauri','src','wellness.rs'),'utf8')) && /RFC1918/.test(readFileSync(path.join(ROOT,'src-tauri','src','wellness.rs'),'utf8')) && /wellness_remote_poll/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')));
ok('wellness UI: source select + >=7 live remote controls', /rhWellSetSource/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && ['rwPause','rwCal','rwBreak','rwPreset','rwTh','rwEye','rwSound','rwLink2','rwDisc'].every(id=>readFileSync(path.join(jsDir,'60-wellness.js'),'utf8').includes(id)));
ok('vision pack build-time only, android skips', /fetch-wellness-vendor\.py/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && /tasks-vision@0\.10\.14/.test(readFileSync(path.join(ROOT,'scripts','fetch-wellness-vendor.py'),'utf8')) && /ui\/wellness\/vendor\/\*/.test(readFileSync(path.join(ROOT,'.gitignore'),'utf8')));
ok('wiki: CSP allowlist wikipedia + upload only', /https:\/\/\*\.wikipedia\.org/.test(readFileSync(path.join(ROOT,'src-tauri','tauri.conf.json'),'utf8')) && /https:\/\/upload\.wikimedia\.org/.test(readFileSync(path.join(ROOT,'src-tauri','tauri.conf.json'),'utf8')));
ok('wiki: sanitizer kills script/on-events/javascript, keeps upload images', /script,style,link,meta,iframe/.test(readFileSync(path.join(jsDir,'61-wiki.js'),'utf8')) && /nm.indexOf\('on'\)===0/.test(readFileSync(path.join(jsDir,'61-wiki.js'),'utf8')) && /data-wiki/.test(readFileSync(path.join(jsDir,'61-wiki.js'),'utf8')) && /upload\.wikimedia\.org/.test(readFileSync(path.join(jsDir,'61-wiki.js'),'utf8')));
ok('wiki: end-of-cycle/session hooks + settings toggle + logo', /rhEndSheet\('cycle'\)/.test(readFileSync(path.join(jsDir,'30-pomodoro.js'),'utf8')) && /rhEndSheet\('session'\)/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /rhToggleEndSheet/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /viewBox="0 0 48 48"/.test(readFileSync(path.join(jsDir,'61-wiki.js'),'utf8')));
ok('jni region read + clippy-clean respond/range', /get_byte_array_region/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')) && !/convert_byte_array/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')) && !/let _ = responder\.respond/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && !/let mut end: u64 = 0;/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')));
ok('rhmedia protocol replaces content:// in WebView', /register_asynchronous_uri_scheme_protocol\("rhmedia"/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && /rhmedia:\/\/stream\//.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')) && /rhmedia:\/\/stream\//.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && !/src="\'\+esc\(it\.streamUri\)/.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')));
ok('update handoff: relaunch receiver + minSdk floor + live poll', /UpdateRelaunchReceiver\.kt/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /MY_PACKAGE_REPLACED/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /minSdk/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /package_version/.test(readFileSync(path.join(jsDir,'52-update-ui.js'),'utf8')));
ok('phone wellness = opt-in + eye only, eye opens desktop UI', /gp-eye/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /function rhWellEye\(\)/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /open-ui/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /rhWellEyeSheet/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')));
ok('strict alerts toggle + session review with suggestion', /rhWellToggleStrict/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /function rhWellReview\(\)/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /rhWellSuggestion/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')) && /rhWellReviewAuto/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')));
ok('standalone companion hub (no Rhythmos on desktop)', existsSync(path.join(ROOT,'companion','rhythmos-wellness-host.py')) && existsSync(path.join(ROOT,'companion','host.html')) && /rhythmos-wellness-discover/.test(readFileSync(path.join(ROOT,'companion','rhythmos-wellness-host.py'),'utf8')) && /open-ui/.test(readFileSync(path.join(ROOT,'companion','rhythmos-wellness-host.py'),'utf8')) && /OPENED = False/.test(readFileSync(path.join(ROOT,'companion','rhythmos-wellness-host.py'),'utf8')) && (readFileSync(path.join(ROOT,'companion','rhythmos-wellness-host.py'),'utf8').match(/webbrowser\.open/g)||[]).length===1);
ok('mobile entry point attribute binds to run()', /#\[cfg_attr\(mobile, tauri::mobile_entry_point\)\]\npub fn run\(\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')));
ok('android orientation follows system rotation setting', /screenOrientation="unspecified"/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')) && /configChanges/.test(readFileSync(path.join(ROOT,'scripts','android-camera.py'),'utf8')));
ok('wiki: reader css + native relay fallback', /\.wk-content\{font-family:Georgia/.test(readFileSync(path.join(UI,'css','27-wiki.css'),'utf8')) && /wiki_fetch/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && /catch\(viaNative\)/.test(readFileSync(path.join(jsDir,'61-wiki.js'),'utf8')));
ok('gear panel carries wellness add-on + knowledge sections', /gpWellBody/.test(readFileSync(path.join(jsDir,'13-health.js'),'utf8')) && /gpKnowBody/.test(readFileSync(path.join(jsDir,'13-health.js'),'utf8')) && /gpWellRefresh/.test(readFileSync(path.join(jsDir,'60-wellness.js'),'utf8')));
ok('focus overlay proposal/break shows wiki+brainstorm chips', /foChoices/.test(idxHtml) && /fo-chip/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /p.phase==='focus'\)\{ch.innerHTML=''/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')));
ok('activities grid is 3 columns on mobile too', /@media\(max-width:700px\)\{\.act-grid3\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(readFileSync(path.join(UI,'css','21-activities.css'),'utf8')));
ok('brainstorm theater: break-gated intranet streaming + auto-close', /62-brain-theater\.js/.test(idxHtml) && /function inBreak\(\)/.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')) && /streamUri/.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')) && /endSession/.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')) && /close\(true\)/.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')) && /btMute/.test(readFileSync(path.join(jsDir,'62-brain-theater.js'),'utf8')));
ok('bridge v2 response shapes unwrapped per contract', /r\.categories/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && /r\.items/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && /r\.artists/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')));
ok('intranet bridge: authority, signature error, no network in module', /app\.intranet\.mobile\.bridge/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')) && /SecurityException/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')) && !/reqwest/.test(readFileSync(path.join(ROOT,'src-tauri','src','intranet.rs'),'utf8')));
ok('intranet ui: v2 gate, endSession, report, prefs-only persistence', /h\.bridge!==2/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && /endSession/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && /rh_intranet_prefs/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')) && !/fetch\(/.test(readFileSync(path.join(jsDir,'53-intranet.js'),'utf8')));
ok('intranet wired: commands, android-only jni, pomodoro suggest, script tag', /intranet::intranet_detect/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && /jni = "0\.21"/.test(readFileSync(path.join(ROOT,'src-tauri','Cargo.toml'),'utf8')) && /rhIntranet\.suggest/.test(readFileSync(path.join(jsDir,'30-pomodoro.js'),'utf8')) && /53-intranet\.js/.test(idxHtml));
ok('audit hardening: single instance + strict CSP', /tauri_plugin_single_instance::init/.test(readFileSync(path.join(ROOT,'src-tauri','src','lib.rs'),'utf8')) && /tauri-plugin-single-instance = "2"/.test(readFileSync(path.join(ROOT,'src-tauri','Cargo.toml'),'utf8')) && !/"csp": null/.test(readFileSync(path.join(ROOT,'src-tauri','tauri.conf.json'),'utf8')));
ok('release chain: private-only jobs, mirror non-blocking, public verified, post-check resilient', ((rel.match(/if: github.event.repository.private \|\| github.repository == 'chrispapasotiris\/rhythmos-dev'/g)||[]).length===3 || (rel.match(/if: github.repository == 'chrispapasotiris\/rhythmos-dev'/g)||[]).length===3) && /continue-on-error: true/.test(rel) && /--target native/.test(rel) && /public release verified/.test(rel) && /for attempt in range\(4\)/.test(readFileSync(path.join(ROOT,'scripts','post_publish_check.py'),'utf8')));
ok('attest skipped on private (GitHub feature limit) + provenance notice', /if: \$\{\{ !github.event.repository.private \}\}/.test(rel) && /Provenance notice/.test(rel));
ok('publish: multiline attest subjects, flattened dist, idempotent releases, public post-check', /subject-path: \|/.test(rel) && !/dist\/\*.deb, dist/.test(rel) && /Flatten bundles to dist root/.test(rel) && (rel.match(/--clobber/g)||[]).length===2 && /--repo chrispapasotiris\/rhythmos/.test(rel));
ok('seed recovery helper + guarded rotation + file output', /MATCH/.test(readFileSync(path.join(ROOT,'scripts','verify_seed.py'),'utf8')) && /--force-rotate/.test(readFileSync(path.join(ROOT,'scripts','gen_update_keys.py'),'utf8')) && /--seed-out/.test(readFileSync(path.join(ROOT,'scripts','gen_update_keys.py'),'utf8')));
ok('updater keypair generator present, fail-closed signer', /secrets.token_bytes\(32\)/.test(readFileSync(path.join(ROOT,'scripts','gen_update_keys.py'),'utf8')) && /Never ship unsigned/.test(readFileSync(path.join(ROOT,'scripts','sign_release.py'),'utf8')) && /secrets.RHYTHMOS_SIGN_SEED/.test(rel));
ok('signing uses configureEach + guarantees debug entry', readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8').includes('buildTypes.configureEach') && readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8').includes('getByName("debug")') && !/'    buildTypes \{/.test(readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8')));
ok('android signing in main script; single Build APK step', /signingConfigs \{/.test(readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8')) && !/apply\(from/.test(readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8')) && (rel.match(/name: Build APK/g)||[]).length===1);
ok('panels: nav synced per tab + reentrancy guard + order v2', /b.classList.toggle\('active',b.getAttribute\('data-tab'\)===tab\)/.test(readFileSync(path.join(jsDir,'50-desktop-shell.js'),'utf8')) && /__rhBuilding/.test(readFileSync(path.join(jsDir,'50-desktop-shell.js'),'utf8')) && /rh_panel_order_v2/.test(readFileSync(path.join(jsDir,'50-desktop-shell.js'),'utf8')));
ok('next-slot card lives in schedule, not day', /label.indexOf\('Πρόγραμμα'\)<0\)return/.test(readFileSync(path.join(jsDir,'08-schedule-defer.js'),'utf8')));
ok('manifest 404 = up-to-date, single-step consent', /NoChannel/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && !/askCheck/.test(up) && !/askInstall/.test(up));
ok('toast constrained', /#toast\{max-width:min\(340px,calc\(100vw - 28px\)\)!important/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')));
ok('toggle below overlays + opaque', /z-index:60;display:flex/.test(readFileSync(path.join(UI,'css','24-desktop.css'),'utf8')) && /background:var\(--sheet-bg\);box-shadow:0 2px 10px/.test(readFileSync(path.join(UI,'css','24-desktop.css'),'utf8')));
ok('renderView delegates to shell (no cross-panel tangle)', /rhRenderAllPanels/.test(readFileSync(path.join(jsDir,'01-core.js'),'utf8')) && /window.rhRenderAllPanels=renderAllPanels/.test(readFileSync(path.join(jsDir,'50-desktop-shell.js'),'utf8')));
ok('update ui: fixed popover, temp consent, pill, toast-only errors', /up-card\{height:200px/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')) && /withConsent/.test(up) && /up-pill/.test(readFileSync(path.join(UI,'css','25-sync-pdf.css'),'utf8')) && !/upConsent/.test(up) && !/sy-err/.test(up) && /updateBtn/.test(up));
ok('note button focus ring removed', /\.rh-note-btn:focus,\.rh-note-btn:focus-visible\{outline:none/.test(readFileSync(path.join(UI,'css','10-budget.css'),'utf8')));
ok('state referenced as global binding, not window.state', !/window\.state/.test(sy));
ok('client: centered code card, icon torch, no photo/foot buttons', /sy-step-col/.test(sy) && /sy-ico/.test(sy) && !/syPhoto/.test(sy) && !/syBack2/.test(sy) && !/syCloseScan/.test(sy));
ok('role labels say what they do', /Σκάναρε QR ή βάλε κωδικό άλλης συσκευής/.test(sy) && /Δείξε QR και κωδικό επαλήθευσης σε αυτή τη συσκευή/.test(sy));
ok('rust: UDP code discovery local-only + source binding', /DISCOVERY_PORT: u16 = 43211/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /pub fn code_of/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /resolve_accepts\(&v, &peer.ip\(\).to_string\(\), &norm, now_ms\(\)( as i64)?\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /is_rfc1918\(&peer.ip\(\).to_string\(\)\)/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')));
ok('updater: size + hashed data backup + rollback restore', /pub size: Option<u64>/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /state-backup\.json/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')) && /sudo dpkg -i/.test(readFileSync(path.join(ROOT,'src-tauri','src','updater.rs'),'utf8')));
ok('signing injected inside main gradle script (accessors exist there)', readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8').includes('re.search(r"^android') && !/apply\(from/.test(readFileSync(path.join(ROOT,'scripts','android-signing.py'),'utf8')));
ok('CI: cmdline-tools installed explicitly + PATH exported', /commandlinetools-linux-11076708_latest\.zip/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && /GITHUB_PATH/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')));
ok('CI: android SDK without obsolete tools package', /sdkmanager "ndk;27\.0\.12077973" "platforms;android-34"/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && !/setup-android/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')));
ok('CI: same release mirrored private + canonical public', /Mirror release to PRIVATE repo/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')));
ok('CI: publishes to PUBLIC repo, fail-closed token', /--repo chrispapasotiris\/rhythmos/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && /PUBLIC_RELEASE_TOKEN secret missing/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && /url-base "https:\/\/github.com\/chrispapasotiris\/rhythmos/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')));
ok('CI: keystore fail-closed + signing injection', /ANDROID_KEYSTORE_BASE64/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && /refusing to ship debug-signed APK/.test(readFileSync(path.join(ROOT,'.github','workflows','release.yml'),'utf8')) && existsSync(path.join(ROOT,'scripts','android-signing.py')));
ok('camera opens only after explicit consent button', /syCamGo/.test(sy) && /el\('syCamGo'\)\.onclick=function\(\)\{\n    navigator\.mediaDevices\.getUserMedia/.test(sy));
ok('rust: IDENTICAL uppercase + RFC1918 peer filter', /IDENTICAL/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')) && /non-local-peer/.test(readFileSync(path.join(ROOT,'src-tauri','src','sync.rs'),'utf8')));
ok('release order sbom-prune-sums-attest-publish', rel.indexOf('Merged SBOM') < rel.indexOf('Prune non-publishable') && rel.indexOf('Prune non-publishable') < rel.indexOf('Sign manifests') && rel.indexOf('Sign manifests') < rel.indexOf('Attest build provenance') && rel.indexOf('Attest build provenance') < rel.indexOf('Publish release'));


// 7. fonts vendored
ok('fonts vendored', existsSync(path.join(UI, 'fonts', 'roboto-greek-400.css')) && existsSync(path.join(UI, 'fonts', 'roboto-greek-400-normal.woff2')));

console.log(failures === 0 ? '\nALL UI TESTS PASSED' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
