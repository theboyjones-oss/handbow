// Runs Google's hand tracker off the main thread, so a slow frame here never makes the game stutter.
import { HandLandmarker } from '@mediapipe/tasks-vision';

let hand = null, files = null, last = 0;

async function make({ model, gpu }) {
  if (hand) { try { hand.close(); } catch { /* already gone */ } hand = null; }
  hand = await HandLandmarker.createFromOptions(
    { wasmLoaderPath: files.loader, wasmBinaryPath: files.wasm },
    {
      baseOptions: { modelAssetBuffer: new Uint8Array(files[model].slice(0)), delegate: gpu ? 'GPU' : 'CPU' },
      runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.45, minTrackingConfidence: 0.4,
    });
}

onmessage = async ({ data: m }) => {
  if (m.files) files = m.files;
  if (m.setup) {
    try { await make(m.setup); postMessage({ ready: m.setup }); }
    catch (e) { postMessage({ failed: m.setup, why: String(e && e.message || e) }); }
    return;
  }
  if (!m.frame) return;
  const t0 = performance.now();
  let out = { t: m.t, w: m.frame.width, h: m.frame.height, hand: null };
  try {
    if (hand) {
      last = Math.max(last + 1, Math.round(m.t));
      const r = hand.detectForVideo(m.frame, last);
      if (r.landmarks.length) {
        out.hand = {
          p: r.landmarks[0].map(q => [q.x, q.y]),
          w: r.worldLandmarks[0].map(q => [q.x, q.y, q.z]),
          side: ((r.handedness || r.handednesses || [])[0] || [])[0]?.categoryName || '',
        };
      }
    }
  } catch (e) { out.why = String(e && e.message || e); }
  m.frame.close();
  out.ms = performance.now() - t0;
  postMessage(out);
};
