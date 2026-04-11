const {gentleFloat}=require("../dist/camera/presets/gentle_float.js");
let maxDz=0,maxLz=0;
for(let i=0;i<=10000;i++){
  const t=i/10000;
  const r=gentleFloat.evaluate(t);
  const dz=Math.abs(r.position[2]-5);
  const lz=Math.abs(r.lookAt[2]);
  if(dz>maxDz)maxDz=dz;
  if(lz>maxLz)maxLz=lz;
}
console.log("maxDz:",maxDz,"(need >0.27)");
console.log("maxLz:",maxLz,"(need >0.13)");

// Check what the oscillation looks like at peak envelope
// envelope peaks at t=0.5, sin(pi*0.5)=1
// Z position: 0.4 * sin(2*pi*0.5*t + 2*pi/5)
// At t=0.5: 0.4 * sin(pi*0.5 + 2*pi/5) * 1
const TWO_PI = 2*Math.PI;
const val = 0.4 * Math.sin(TWO_PI * 0.5 * 0.5 + 2*TWO_PI/5/2);
console.log("Z osc at t=0.5:", 0.4 * Math.sin(TWO_PI * 0.5 * 0.5 + 2*Math.PI/5));
// The issue: freq=0.5 means only half a cycle in [0,1]
// sin(2*pi*0.5*t + phase) = sin(pi*t + phase)
// max of sin(pi*t + 2*pi/5) for t in [0,1]
// pi*t + 2*pi/5 ranges from 2*pi/5 to pi + 2*pi/5
// = 0.4*pi to 1.4*pi
// sin peaks at pi/2, which is at t = (pi/2 - 2*pi/5)/pi = (0.5 - 0.4) = 0.1
// But at t=0.1, envelope = sin(pi*0.1) = 0.309
// So max Z = 0.4 * 1.0 * 0.309 = 0.124 -- too small!
// The product of oscillation * envelope determines actual max

// Let's find the actual peak product
let maxProduct = 0;
let bestT = 0;
for(let i=0;i<=100000;i++){
  const t=i/100000;
  const env = Math.sin(Math.PI*t);
  const osc = Math.sin(TWO_PI * 0.5 * t + 2*Math.PI/5);
  const prod = Math.abs(env * osc);
  if(prod > maxProduct){maxProduct=prod; bestT=t;}
}
console.log("Max Z product:", maxProduct, "at t:", bestT, "-> max displacement:", 0.4*maxProduct);

// Same for lookAt Z: freq=0.4, phase=pi/2
let maxLookProduct = 0;
let bestLookT = 0;
for(let i=0;i<=100000;i++){
  const t=i/100000;
  const env = Math.sin(Math.PI*t);
  const osc = Math.sin(TWO_PI * 0.4 * t + Math.PI/2);
  const prod = Math.abs(env * osc);
  if(prod > maxLookProduct){maxLookProduct=prod; bestLookT=t;}
}
console.log("Max lookAt Z product:", maxLookProduct, "at t:", bestLookT, "-> max displacement:", 0.2*maxLookProduct);
