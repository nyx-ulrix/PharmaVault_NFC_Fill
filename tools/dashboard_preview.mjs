// Author: Malcolm Liew Jia En (ML). Serves the pillbox dashboard on a laptop with made-up /state data,
// so the page can be previewed or screenshotted without the ESP32-S3. Not used by the firmware.
// Run: node tools/dashboard_preview.mjs [scenario]   then open http://localhost:8080
// Scenarios: ready (default), overdue, refill, setup. POST actions answer 200 and change nothing.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const sketch = join(dirname(fileURLToPath(import.meta.url)), '..', '01_PBesp_ESP32S3', 'PharmaVault_PBesp');
const src = readFileSync(join(sketch, 'PvDashboardHtml.h'), 'utf8');
const html = src.slice(src.indexOf('R"PVHTML(') + 9, src.indexOf(')PVHTML"'));
const mascot = readFileSync(join(sketch, 'web', 'mascot.webp'));
const scenario = process.argv[2] || 'ready';
const port = Number(process.env.PORT) || 8080;

function state() {
  const epoch = Math.floor(Date.now() / 1000), today = Math.floor((epoch + 28800) / 86400);
  const dayOfWeek = scenario === 'refill' ? 7 : 4, start = today - dayOfWeek + 1;
  const done = (d, slot, overdue = false) => ({ day: d, slot, label: '', status: 'COMPLETED', overdue, preparedAt: epoch - 86400 * (today - d) - 3600, completedAt: epoch - 86400 * (today - d) - 3000 });
  const history = Array.from({ length: dayOfWeek - 1 }, (_, i) => done(start + i, i + 1, i === 1));
  const todayRec = { day: today, slot: dayOfWeek, label: '', status: scenario === 'refill' ? 'COMPLETED' : 'READY', overdue: scenario === 'overdue', preparedAt: epoch - 600, completedAt: 0 };
  if (scenario !== 'setup') history.push(todayRec);
  const setup = scenario === 'setup';
  const status = setup ? 'Load all seven day-specific compartments; leave compartment 8 empty and parked. Confirm the whole week once below.'
    : scenario === 'refill' ? 'REFILL ALL 7 DAYS: the seven scheduled days are finished. Remove remaining doses, refill days 1-7 and park at empty compartment 8.'
    : scenario === 'overdue' ? 'Overdue: no completed dispense command by the alert time. One late hand-triggered cycle remains available today.'
    : "Today's assigned compartment is ready. Hold your hand for 1.5 seconds to dispense.";
  return {
    token: 'preview', storageOk: true, canTest: true, linkMode: 'wireless', bridgeOnline: true,
    temp: 2640, rh: scenario === 'overdue' ? 9240 : 6150, environment: scenario === 'overdue' ? 'Environment warning or sensor fault' : 'Within configured demo storage limits',
    tag: '04:A3:1F:6B', lanIp: '', epoch, clockSynced: true, timezone: 'Asia/Singapore',
    scheduleEnabled: !setup && scenario !== 'refill', dueMinute: 8 * 60, alertMinute: 9 * 60, canEnableSchedule: false,
    systemStatus: status, handHoldMs: 1500, positionKnown: true, currentSlot: setup ? 8 : dayOfWeek - 1, stepsPerSlot: 512, stepperDirection: 1,
    stepperVerified: true, motionActive: false, motionText: 'Idle.',
    weekConfigured: !setup, weekStartDay: setup ? 0 : start, weekDay: dayOfWeek, weekRefillDue: scenario === 'refill', weekStatus: status,
    canRefillWeek: scenario === 'refill', weekNextStartDay: today + 1,
    irTestMode: false, canEnableIrTest: true, irTestCycles: 0, irTestStatus: 'IR test mode off.', timerTestMode: false, timerTestPhase: 'OFF', timerTestDueIn: 0, timerTestOverdueIn: 0,
    irRaw: 1, irStable: true, irAgeMs: 40, irStableMs: 5200, irActiveLevel: 0, irHandDetected: false, irStatus: 'Clear: no hand detected.',
    handArmed: !setup, handStatus: 'Hold your hand over the sensor for 1.5 seconds.', nfcStatus: 'Healthcare station online.', nfcLastAction: 'Week status and notes sent to the LCD.',
    envFlags: scenario === 'overdue' ? 2 : 0, tempMin: 2000, tempMax: 3000, rhMax: 9000, homeSsid: '',
    refillInstructions: ['Metformin 500 mg x1', 'Metformin 500 mg x1', 'Metformin + Vit D', 'Metformin 500 mg x1', 'Metformin 500 mg x1', 'Metformin + Vit D', 'Metformin 500 mg x1'],
    today: setup ? { day: today, slot: 0, label: '', status: 'NOT_DUE', overdue: false, preparedAt: 0, completedAt: 0 } : todayRec,
    history, alerts: history.filter(r => r.overdue && r.status !== 'COMPLETED'),
  };
}

http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (req.method === 'POST') { req.resume(); res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('Preview only: nothing was changed.'); }
  if (path === '/state') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify(state())); }
  if (path === '/mascot.webp') { res.writeHead(200, { 'content-type': 'image/webp' }); return res.end(mascot); }
  if (path === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(html); }
  res.writeHead(404); res.end();
}).listen(port, () => console.log(`PharmaVault dashboard preview (${scenario}) on http://localhost:${port}`));
