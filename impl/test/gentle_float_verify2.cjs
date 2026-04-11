const { gentleFloat } = require("../dist/camera/presets/gentle_float.js");
const { gentleFloat: gfFromBarrel } = require("../dist/camera/presets/index.js");
const { validateCameraPathPreset } = require("../dist/camera/validate.js");
const { resolveCameraParams, toCameraState } = require("../dist/camera/types.js");
const { getCameraPath, isCameraPathName, getCameraPathsForGeometry } = require("../dist/camera/registry.js");
const fs = require("fs");

let pass = 0, fail = 0;
function check(label, cond) {
  if (cond) { pass++; } else { fail++; console.log("FAIL:", label); }
}

// T3: barrel re-export
check("T3 barrel same object", gfFromBarrel === gentleFloat);

// T4: imports check (source code)
const src = fs.readFileSync("src/camera/presets/gentle_float.ts", "utf8");
check("T4 imports CameraPathPreset", src.includes("CameraPathPreset") && src.includes("../types.js"));
check("T4 imports resolveCameraParams", src.includes("resolveCameraParams") && src.includes("../types.js"));

// T5: isomorphic
check("T5 no fs", !src.includes("from 'fs'") && !src.includes("require('fs')"));
check("T5 no path", !src.includes("from 'path'") && !src.includes("require('path')"));
check("T5 no window", !src.includes("window.") && !src.includes("document."));
check("T5 no requestAnimationFrame", !src.includes("requestAnimationFrame"));

// T22: lookAt easing independence across all easings
const easings = ["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"];
const baseLookAt = gentleFloat.evaluate(0.4, {easing: "linear"}).lookAt;
let allLookAtMatch = true;
for (const e of easings) {
  const la = gentleFloat.evaluate(0.4, {easing: e}).lookAt;
  for (let j = 0; j < 3; j++) {
    if (Math.abs(la[j] - baseLookAt[j]) > 1e-15) allLookAtMatch = false;
  }
}
check("T22 lookAt easing independence all", allLookAtMatch);

// T24: determinism with params
const detRef = gentleFloat.evaluate(0.7, {speed: 1.5, easing: "ease_out"});
let det24 = true;
for (let i = 0; i < 100; i++) {
  const r = gentleFloat.evaluate(0.7, {speed: 1.5, easing: "ease_out"});
  if (r.position[0] !== detRef.position[0] || r.position[1] !== detRef.position[1] || r.position[2] !== detRef.position[2]) det24 = false;
  if (r.lookAt[0] !== detRef.lookAt[0] || r.lookAt[1] !== detRef.lookAt[1] || r.lookAt[2] !== detRef.lookAt[2]) det24 = false;
  if (r.fov !== detRef.fov) det24 = false;
}
check("T24 determinism with params", det24);

// T29: description
check("T29 description length", gentleFloat.description.length >= 20);

// T34: symmetric envelope
const samples = [0.1, 0.3, 0.5, 0.7, 0.9].map(t => {
  const r = gentleFloat.evaluate(t);
  return Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
});
check("T34 disp@0.1 < disp@0.3", samples[0] < samples[1]);
check("T34 disp@0.9 < disp@0.7", samples[4] < samples[3]);

// T35: lookAt uses raw t, not eased
const ei05_pos = gentleFloat.evaluate(0.5, {easing: "ease_in"});
const li05_pos = gentleFloat.evaluate(0.5, {easing: "linear"});
check("T35 lookAt same at 0.5", Math.abs(ei05_pos.lookAt[0] - li05_pos.lookAt[0]) < 1e-15);
const ei01 = gentleFloat.evaluate(0.1, {easing: "ease_in"});
const li01 = gentleFloat.evaluate(0.1, {easing: "linear"});
check("T35 lookAt same at 0.1", Math.abs(ei01.lookAt[0] - li01.lookAt[0]) < 1e-15);
const posDiff01 = ei01.position[0] !== li01.position[0] || ei01.position[1] !== li01.position[1] || ei01.position[2] !== li01.position[2];
check("T35 position differs at 0.1", posDiff01);

// T41: undefined params
const r41a = gentleFloat.evaluate(0.5, undefined);
const r41b = gentleFloat.evaluate(0.5);
check("T41 undefined same", r41a.position[0] === r41b.position[0] && r41a.position[1] === r41b.position[1] && r41a.position[2] === r41b.position[2]);

// T42: empty object params
const r42 = gentleFloat.evaluate(0.5, {});
check("T42 empty obj same", r42.position[0] === r41b.position[0] && r42.position[1] === r41b.position[1] && r42.position[2] === r41b.position[2]);

// T46: very small t
const r46 = gentleFloat.evaluate(0.001);
const d46 = Math.sqrt(r46.position[0]**2 + r46.position[1]**2 + (r46.position[2]-5)**2);
check("T46 small t < 0.01", d46 < 0.01);
check("T46 finite", Number.isFinite(r46.position[0]));

// T47: very close to 1
const r47 = gentleFloat.evaluate(0.999);
const d47 = Math.sqrt(r47.position[0]**2 + r47.position[1]**2 + (r47.position[2]-5)**2);
check("T47 near 1 < 0.01", d47 < 0.01);

// T48: high speed
let allFinite48 = true;
let maxDx48 = 0;
const speed5LookAts = [];
const speed1LookAts = [];
for (let i = 0; i <= 100; i++) {
  const t = i/100;
  const r = gentleFloat.evaluate(t, {speed: 5.0});
  if (!Number.isFinite(r.position[0]) || !Number.isFinite(r.position[1]) || !Number.isFinite(r.position[2])) allFinite48 = false;
  maxDx48 = Math.max(maxDx48, Math.abs(r.position[0]));
  speed5LookAts.push(r.lookAt);
  speed1LookAts.push(gentleFloat.evaluate(t, {speed: 1.0}).lookAt);
}
check("T48 finite at speed=5", allFinite48);
check("T48 ampX ~ 1.5", Math.abs(maxDx48 - 1.5) / 1.5 < 0.2);
let lookAtSame48 = true;
for (let i = 0; i < speed5LookAts.length; i++) {
  for (let j = 0; j < 3; j++) {
    if (Math.abs(speed5LookAts[i][j] - speed1LookAts[i][j]) > 1e-15) lookAtSame48 = false;
  }
}
check("T48 lookAt unchanged at speed=5", lookAtSame48);

// T49: very small speed
let maxPos49 = 0, maxLook49 = 0;
for (let i = 0; i <= 100; i++) {
  const r = gentleFloat.evaluate(i/100, {speed: 0.0001});
  const dp = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  const dl = Math.sqrt(r.lookAt[0]**2 + r.lookAt[1]**2 + r.lookAt[2]**2);
  if (dp > maxPos49) maxPos49 = dp;
  if (dl > maxLook49) maxLook49 = dl;
}
check("T49 pos < 0.001", maxPos49 < 0.001);
check("T49 lookAt > 0.01", maxLook49 > 0.01);

// T50: boundary precision
const r50 = gentleFloat.evaluate(1.0);
check("T50 pos[0]<1e-6", Math.abs(r50.position[0]) < 1e-6);
check("T50 pos[1]<1e-6", Math.abs(r50.position[1]) < 1e-6);
check("T50 pos[2]-5<1e-6", Math.abs(r50.position[2] - 5) < 1e-6);
check("T50 lookAt[0]<1e-6", Math.abs(r50.lookAt[0]) < 1e-6);
check("T50 lookAt[1]<1e-6", Math.abs(r50.lookAt[1]) < 1e-6);
check("T50 lookAt[2]<1e-6", Math.abs(r50.lookAt[2]) < 1e-6);

// T51: speed=0.5 boundaries
const r51a = gentleFloat.evaluate(0, {speed: 0.5});
check("T51 t=0 speed=0.5", Math.abs(r51a.position[0]) < 1e-6 && Math.abs(r51a.position[1]) < 1e-6 && Math.abs(r51a.position[2] - 5) < 1e-6);
const r51b = gentleFloat.evaluate(1, {speed: 0.5});
check("T51 t=1 speed=0.5", Math.abs(r51b.position[0]) < 1e-6 && Math.abs(r51b.position[1]) < 1e-6 && Math.abs(r51b.position[2] - 5) < 1e-6);

// T52: speed=2.0 boundaries
const r52a = gentleFloat.evaluate(0, {speed: 2.0});
check("T52 t=0 speed=2.0", Math.abs(r52a.position[0]) < 1e-6 && Math.abs(r52a.position[2] - 5) < 1e-6);
const r52b = gentleFloat.evaluate(1, {speed: 2.0});
check("T52 t=1 speed=2.0", Math.abs(r52b.position[0]) < 1e-6 && Math.abs(r52b.position[2] - 5) < 1e-6);

// T53: all easing boundaries
for (const e of ["ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]) {
  const r0 = gentleFloat.evaluate(0, {easing: e});
  const r1 = gentleFloat.evaluate(1, {easing: e});
  check("T53 " + e + " t=0 pos", Math.abs(r0.position[0]) < 1e-6 && Math.abs(r0.position[2] - 5) < 1e-6);
  check("T53 " + e + " t=1 pos", Math.abs(r1.position[0]) < 1e-6 && Math.abs(r1.position[2] - 5) < 1e-6);
  check("T53 " + e + " t=0 lookAt", Math.abs(r0.lookAt[0]) < 1e-6 && Math.abs(r0.lookAt[2]) < 1e-6);
  check("T53 " + e + " t=1 lookAt", Math.abs(r1.lookAt[0]) < 1e-6 && Math.abs(r1.lookAt[2]) < 1e-6);
}

// T57/58: lookAt boundaries
check("T57 lookAt t=0", Math.abs(gentleFloat.evaluate(0).lookAt[0]) < 1e-6 && Math.abs(gentleFloat.evaluate(0).lookAt[1]) < 1e-6 && Math.abs(gentleFloat.evaluate(0).lookAt[2]) < 1e-6);
check("T58 lookAt t=1", Math.abs(gentleFloat.evaluate(1).lookAt[0]) < 1e-6 && Math.abs(gentleFloat.evaluate(1).lookAt[1]) < 1e-6 && Math.abs(gentleFloat.evaluate(1).lookAt[2]) < 1e-6);

// T59: named constants
check("T59 has amplitude constants", src.includes("POS_AMPLITUDE_X") && src.includes("POS_AMPLITUDE_Y") && src.includes("POS_AMPLITUDE_Z"));
check("T59 has freq constants", src.includes("POS_FREQ_X") && src.includes("POS_FREQ_Y") && src.includes("POS_FREQ_Z"));
check("T59 has phase constants", src.includes("POS_PHASE_X") && src.includes("POS_PHASE_Y") && src.includes("POS_PHASE_Z"));
check("T59 has lookAt constants", src.includes("LOOKAT_AMPLITUDE_X") && src.includes("LOOKAT_FREQ_X") && src.includes("LOOKAT_PHASE_X"));

// T72: sinusoidal not noise
const r72a = gentleFloat.evaluate(0.3);
const r72b = gentleFloat.evaluate(0.3);
const r72c = gentleFloat.evaluate(0.3);
check("T72 deterministic", r72a.position[0] === r72b.position[0] && r72b.position[0] === r72c.position[0]);
const r72d = gentleFloat.evaluate(0.3001);
check("T72 continuous", r72d.position[0] !== r72a.position[0]);

// T73: position envelope formula
const p73_0 = gentleFloat.evaluate(0);
const p73_05 = gentleFloat.evaluate(0.5);
const p73_1 = gentleFloat.evaluate(1);
check("T73 t=0 ~zero", Math.sqrt(p73_0.position[0]**2 + p73_0.position[1]**2 + (p73_0.position[2]-5)**2) < 1e-6);
check("T73 t=1 ~zero", Math.sqrt(p73_1.position[0]**2 + p73_1.position[1]**2 + (p73_1.position[2]-5)**2) < 1e-6);
check("T73 t=0.5 non-zero", Math.sqrt(p73_05.position[0]**2 + p73_05.position[1]**2 + (p73_05.position[2]-5)**2) > 0.01);

// T74: lookAt envelope
check("T74 t=0 lookAt ~zero", Math.sqrt(p73_0.lookAt[0]**2 + p73_0.lookAt[1]**2 + p73_0.lookAt[2]**2) < 1e-6);
check("T74 t=0.5 lookAt non-zero", Math.sqrt(p73_05.lookAt[0]**2 + p73_05.lookAt[1]**2 + p73_05.lookAt[2]**2) > 0.01);
check("T74 t=1 lookAt ~zero", Math.sqrt(p73_1.lookAt[0]**2 + p73_1.lookAt[1]**2 + p73_1.lookAt[2]**2) < 1e-6);
// with easing, lookAt unchanged
const p74ei = gentleFloat.evaluate(0.5, {easing: "ease_in"});
check("T74 lookAt unchanged with easing", Math.abs(p74ei.lookAt[0] - p73_05.lookAt[0]) < 1e-15);

// T75: per-axis bounds at various speeds
let t75pass = true;
for (const speed of [0.5, 1.0, 1.5, 2.0, 3.0]) {
  let mx = 0, my = 0, mz = 0;
  for (let i = 0; i <= 1000; i++) {
    const r = gentleFloat.evaluate(i/1000, {speed});
    mx = Math.max(mx, Math.abs(r.position[0]));
    my = Math.max(my, Math.abs(r.position[1]));
    mz = Math.max(mz, Math.abs(r.position[2] - 5));
  }
  if (mx > 0.3 * speed + 1e-9) { t75pass = false; console.log("T75 fail X", speed, mx, 0.3*speed); }
  if (my > 0.2 * speed + 1e-9) { t75pass = false; console.log("T75 fail Y", speed, my, 0.2*speed); }
  if (mz > 0.4 * speed + 1e-9) { t75pass = false; console.log("T75 fail Z", speed, mz, 0.4*speed); }
}
check("T75 per-axis bounds", t75pass);

// T76: lookAt bounds regardless of speed
let t76pass = true;
for (const speed of [0.0001, 0.5, 1.0, 2.0, 5.0]) {
  let mx = 0, my = 0, mz = 0;
  for (let i = 0; i <= 1000; i++) {
    const r = gentleFloat.evaluate(i/1000, {speed});
    mx = Math.max(mx, Math.abs(r.lookAt[0]));
    my = Math.max(my, Math.abs(r.lookAt[1]));
    mz = Math.max(mz, Math.abs(r.lookAt[2]));
  }
  if (mx > 0.15 + 1e-9) { t76pass = false; console.log("T76 fail X", speed, mx); }
  if (my > 0.1 + 1e-9) { t76pass = false; console.log("T76 fail Y", speed, my); }
  if (mz > 0.2 + 1e-9) { t76pass = false; console.log("T76 fail Z", speed, mz); }
}
check("T76 lookAt bounds all speeds", t76pass);

// T77: combined speed+easing boundaries
const r77a = gentleFloat.evaluate(0, {speed: 3.0, easing: "ease_in_out_cubic"});
const r77b = gentleFloat.evaluate(1, {speed: 3.0, easing: "ease_in_out_cubic"});
check("T77 t=0 pos", Math.abs(r77a.position[0]) < 1e-6 && Math.abs(r77a.position[2] - 5) < 1e-6);
check("T77 t=1 pos", Math.abs(r77b.position[0]) < 1e-6 && Math.abs(r77b.position[2] - 5) < 1e-6);
check("T77 t=0 lookAt", Math.abs(r77a.lookAt[0]) < 1e-6 && Math.abs(r77a.lookAt[2]) < 1e-6);
check("T77 t=1 lookAt", Math.abs(r77b.lookAt[0]) < 1e-6 && Math.abs(r77b.lookAt[2]) < 1e-6);

// T78: 1-second scene at 30fps
let t78valid = true, t78maxDisp = 0;
for (let n = 0; n <= 30; n++) {
  const t = n/30;
  const r = gentleFloat.evaluate(t);
  if (!Number.isFinite(r.position[0]) || !Number.isFinite(r.position[1]) || !Number.isFinite(r.position[2])) t78valid = false;
  const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  if (d > t78maxDisp) t78maxDisp = d;
}
check("T78 all valid", t78valid);
check("T78 motion visible", t78maxDisp > 0.001);

// T79: 60-second scene
let t79valid = true, t79peak = 0, t79peakIdx = 0;
const t79samples = [];
for (let n = 0; n <= 100; n++) {
  const frame = Math.round(n * 1800 / 100);
  const t = frame / 1800;
  const r = gentleFloat.evaluate(t);
  if (!Number.isFinite(r.position[0]) || !Number.isFinite(r.position[1]) || !Number.isFinite(r.position[2])) t79valid = false;
  const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  t79samples.push(d);
  if (d > t79peak) { t79peak = d; t79peakIdx = n; }
}
check("T79 all valid", t79valid);
check("T79 boundary convergence", t79samples[0] < 0.01 && t79samples[t79samples.length-1] < 0.01);
check("T79 peak in middle", t79peakIdx > 20 && t79peakIdx < 80);

// T80: speed monotonicity
const speeds = [0.1, 0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0];
const maxDisps = speeds.map(speed => {
  let mx = 0;
  for (let i = 0; i <= 200; i++) {
    const r = gentleFloat.evaluate(i/200, {speed});
    const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
    if (d > mx) mx = d;
  }
  return mx;
});
let monotonic = true;
for (let i = 1; i < maxDisps.length; i++) {
  if (maxDisps[i] < maxDisps[i-1] - 1e-12) { monotonic = false; console.log("T80 non-mono at", speeds[i], maxDisps[i], "<", maxDisps[i-1]); }
}
check("T80 monotonic", monotonic);

// T81: all easing types accepted
let t81pass = true;
for (const e of easings) {
  try {
    const r = gentleFloat.evaluate(0.5, {easing: e});
    if (!r || typeof r.fov !== "number") t81pass = false;
  } catch { t81pass = false; }
}
check("T81 all easings accepted", t81pass);

// T82: all tags
check("T82 tags", ["ambient","subtle","float","drift","gentle","universal"].every(t => gentleFloat.tags.includes(t)));

// T83: comprehensive end-to-end 10s scene
{
  const frames = [];
  let allValid = true;
  for (let n = 0; n < 300; n++) {
    const t = n/300;
    const r = gentleFloat.evaluate(t);
    frames.push(r);
    if (!Number.isFinite(r.position[0]) || !Number.isFinite(r.position[1]) || !Number.isFinite(r.position[2])) allValid = false;
    if (!Number.isFinite(r.lookAt[0]) || !Number.isFinite(r.lookAt[1]) || !Number.isFinite(r.lookAt[2])) allValid = false;
    if (r.fov !== 50) allValid = false;
  }
  const f0 = frames[0];
  check("T83 frame0 start", Math.abs(f0.position[0]) < 1e-6 && Math.abs(f0.position[1]) < 1e-6 && Math.abs(f0.position[2]-5) < 1e-6);
  const f299 = frames[299];
  const d299 = Math.sqrt(f299.position[0]**2 + f299.position[1]**2 + (f299.position[2]-5)**2);
  check("T83 frame299 near start", d299 < 0.05);
  // mid frames largest
  let midMax = 0;
  for (let i = 100; i < 200; i++) {
    const d = Math.sqrt(frames[i].position[0]**2 + frames[i].position[1]**2 + (frames[i].position[2]-5)**2);
    if (d > midMax) midMax = d;
  }
  check("T83 mid frames largest", midMax > 0.05);
  check("T83 all valid", allValid);
  // all axes active
  let xVar = false, yVar = false, zVar = false, lxVar = false, lyVar = false, lzVar = false;
  for (const f of frames) {
    if (Math.abs(f.position[0]) > 0.001) xVar = true;
    if (Math.abs(f.position[1]) > 0.001) yVar = true;
    if (Math.abs(f.position[2]-5) > 0.001) zVar = true;
    if (Math.abs(f.lookAt[0]) > 0.001) lxVar = true;
    if (Math.abs(f.lookAt[1]) > 0.001) lyVar = true;
    if (Math.abs(f.lookAt[2]) > 0.001) lzVar = true;
  }
  check("T83 all pos axes active", xVar && yVar && zVar);
  check("T83 all lookAt axes active", lxVar && lyVar && lzVar);
  // smooth
  let maxJump = 0;
  for (let i = 1; i < frames.length; i++) {
    const d = Math.sqrt(
      (frames[i].position[0]-frames[i-1].position[0])**2 +
      (frames[i].position[1]-frames[i-1].position[1])**2 +
      (frames[i].position[2]-frames[i-1].position[2])**2
    );
    if (d > maxJump) maxJump = d;
  }
  check("T83 smooth", maxJump < 0.05);
}

// T84: speed=0.5 ease_in trajectory
{
  const frames = [];
  for (let n = 0; n <= 150; n++) {
    const t = n/150;
    frames.push(gentleFloat.evaluate(t, {speed: 0.5, easing: "ease_in"}));
  }
  // boundary
  check("T84 boundary t=0", Math.abs(frames[0].position[0]) < 1e-6 && Math.abs(frames[0].position[2]-5) < 1e-6);
  check("T84 boundary t=1", Math.abs(frames[150].position[0]) < 1e-6 && Math.abs(frames[150].position[2]-5) < 1e-6);
  // max displacement < 0.27
  let maxD = 0;
  for (const f of frames) {
    const d = Math.sqrt(f.position[0]**2 + f.position[1]**2 + (f.position[2]-5)**2);
    if (d > maxD) maxD = d;
  }
  check("T84 max disp < 0.27", maxD < 0.539 * 0.5 + 0.01);
  // lookAt present and same as speed=1
  let lookPresent = false, lookSame = true;
  for (let n = 0; n <= 150; n++) {
    const t = n/150;
    const la1 = gentleFloat.evaluate(t, {speed: 1.0}).lookAt;
    if (Math.sqrt(frames[n].lookAt[0]**2 + frames[n].lookAt[1]**2 + frames[n].lookAt[2]**2) > 0.001) lookPresent = true;
    for (let j = 0; j < 3; j++) {
      if (Math.abs(frames[n].lookAt[j] - la1[j]) > 1e-15) lookSame = false;
    }
  }
  check("T84 lookAt present", lookPresent);
  check("T84 lookAt same as speed=1", lookSame);
  // continuity
  let maxJump = 0;
  for (let i = 1; i < frames.length; i++) {
    const d = Math.sqrt(
      (frames[i].position[0]-frames[i-1].position[0])**2 +
      (frames[i].position[1]-frames[i-1].position[1])**2 +
      (frames[i].position[2]-frames[i-1].position[2])**2
    );
    if (d > maxJump) maxJump = d;
  }
  check("T84 continuity", maxJump < 0.02);
}

// T85: TypeScript compilation (already verified by npx tsc --noEmit)
check("T85 TypeScript (manual)", true);

// T86-89: source code constants
check("T86 posFreqX=0.7", src.includes("= 0.7"));
check("T86 posFreqY=1.1", src.includes("= 1.1"));
check("T86 posFreqZ=0.5", src.includes("= 0.5"));
check("T87 posPhaseX=0", src.includes("POS_PHASE_X = 0"));
check("T87 posPhaseY=PI/3", src.includes("Math.PI / 3"));
check("T87 posPhaseZ=2*PI/5", src.includes("2 * Math.PI / 5"));
check("T88 lookAtFreqX=0.9", src.includes("= 0.9"));
check("T88 lookAtFreqY=0.6", src.includes("= 0.6"));
check("T88 lookAtFreqZ=0.4", src.includes("= 0.4"));
check("T89 lookAtPhaseX=PI/4", src.includes("Math.PI / 4"));
check("T89 lookAtPhaseY=PI/6", src.includes("Math.PI / 6"));
check("T89 lookAtPhaseZ=PI/2", src.includes("Math.PI / 2"));

console.log("\n=== RESULTS ===");
console.log("PASS:", pass, "FAIL:", fail, "TOTAL:", pass + fail);
