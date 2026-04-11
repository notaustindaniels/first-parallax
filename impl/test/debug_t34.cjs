const { gentleFloat } = require("../dist/camera/presets/gentle_float.js");
const samples = [0.1, 0.3, 0.5, 0.7, 0.9].map(t => {
  const r = gentleFloat.evaluate(t);
  const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  return { t, d, pos: r.position };
});
console.log(samples);
// The envelope is sin(pi*t), which is symmetric
// But the oscillation within is NOT symmetric due to incommensurate frequencies
// So the total displacement at t=0.9 might be > t=0.7 if the oscillation aligns differently
// envelope at 0.7 = sin(0.7*pi) = 0.809
// envelope at 0.9 = sin(0.9*pi) = 0.309
// But if oscillation peaks near 0.9...
console.log("envelope at 0.7:", Math.sin(0.7 * Math.PI));
console.log("envelope at 0.9:", Math.sin(0.9 * Math.PI));
