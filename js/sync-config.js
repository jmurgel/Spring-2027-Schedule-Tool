/* Sync between devices. workerUrl is the address of your Cloudflare Worker
 * (tools/cloudflare-worker.js), for example https://planner-sync.yourname.workers.dev
 * The passphrase is never stored here: you type it once on each device.
 * Leave workerUrl empty to turn sync off. */
window.PBP_SYNC = {
  workerUrl: 'https://planner-sync.jordanmurgel.workers.dev',
};
