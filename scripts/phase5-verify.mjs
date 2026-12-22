const baseUrl = process.env.PHASE5_BASE_URL ?? "http://127.0.0.1:3000";
const cases = [
  { path: "/login", status: 200 },
  { path: "/api/calendar", status: 403 },
  { path: "/api/documents", status: 403 },
  { path: "/api/document-templates", status: 403 },
  { path: "/api/communications", status: 403 },
  { path: "/api/privacy", status: 403 },
];

async function request(path) {
  const started = performance.now();
  const response = await fetch(new URL(path, baseUrl), { redirect: "manual", signal: AbortSignal.timeout(15000) });
  return { path, status: response.status, ms: performance.now() - started };
}

const firstPass = await Promise.all(cases.map(item => request(item.path)));
const failed = firstPass.filter((result, index) => result.status !== cases[index].status);
if (failed.length) {
  for (const result of failed) console.error(`FAIL ${result.path}: HTTP ${result.status}, erwartet ${cases.find(item => item.path === result.path)?.status}`);
  process.exitCode = 1;
} else {
  console.log(`E2E-Routenprüfung: ${firstPass.length} öffentliche/geschützte Routen korrekt.`);
}

const concurrentRequests = Array.from({ length: 120 }, (_, index) => request(cases[index % cases.length].path));
const results = await Promise.allSettled(concurrentRequests);
const successful = results.filter(result => result.status === "fulfilled").map(result => result.value);
const failedLoad = results.filter(result => result.status === "rejected");
if (failedLoad.length || successful.length !== concurrentRequests.length) {
  console.error(`Lastprüfung: ${failedLoad.length} von ${concurrentRequests.length} Anfragen fehlgeschlagen.`);
  process.exitCode = 1;
} else {
  const sorted = successful.map(result => result.ms).sort((a, b) => a - b);
  console.log(`Lastprüfung: ${successful.length} parallele GETs; Median ${sorted[Math.floor(sorted.length * 0.5)].toFixed(0)} ms, p95 ${sorted[Math.floor(sorted.length * 0.95)].toFixed(0)} ms.`);
}
