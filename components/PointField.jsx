// Hero point diagram and fly-through: points of the 3D model of a citrus orchard in California (CitrusFarm dataset,
// UC Riverside), drawn with canvas 2D through one pinhole camera. The loop:
//   orbit      5 s       the camera circles the orchard at 6 degrees per second; one tree is drawn in gold and the
//                        rest of its row brighter than the other rows, with mono tags TREE and ROW on leader marks
//   fly-in     3 s       the camera flies down a smooth path into the lane and ends at the pose of the first trained
//                        camera of the run; on the way it looks at a point that slides from the orbit look point to
//                        8 units ahead of that camera, and over the last 0.6 s it turns onto that camera's rotation
//   render    19.875 s   the points cross-fade in 0.8 s into assets/citrus-fly.mp4, which starts at its first frame and
//                        plays to its end; while the points show they follow the pose of the run frame on screen
//     run     15.75 s    the model seen from the robot's path. The video holds three trained views for 3.5 s each. At
//                        each hold a question card asks for a tree or a row, the view cross-fades to the same view
//                        with the answer highlighted, and the card adds the answer label (PF_QUESTIONS)
//     tail     4.125 s   the video stays at the last trained view of the run, and a vertical line wipes from left to
//                        right from the model's view to the robot camera's photograph of the same view; the line
//                        rests 1 s in the middle and leaves at the right edge (PF_TAIL). Two mono chips name the two
//                        sides, PHOTOGRAPH at the bottom left and 3D MODEL at the bottom right, and each one shows
//                        only while the line is clear of it
//   back       0.8 s     the points cross-fade back in over the photograph, at the pose of the same camera
//   fly-out    4.5 s     the camera backs up the lane, rises and swings out to the orbit, its look point sliding back
//                        to the orbit look point
// One loop lasts 33.175 s, and every loop sweeps the same 30-degree orbit arc on the side of the orchard where the run
// starts. If the video cannot play when a fly-in is due, the orbit carries on and the fly-in is tried again every
// PF_WAIT s, from the orbit pose of that moment.
// Each view of the model in the video is a render at a trained camera, and the tail ends on the photograph that the
// last of those cameras took. The video loads 0.5 s into the first orbit. The loop pauses off screen and in a hidden
// tab. Under 760 px it draws 15,000 points at 24 fps. Under reduced motion it draws one still frame of the orbit, the
// video stays unloaded and no card or chip shows. If the points file fails twice, or has not arrived after 8 s, the
// box shows the first frame of the run (assets/citrus-fly-first.jpg, class pf--still).
// Debug hook: ?pf_t=<seconds> freezes the loop at that time, with the video seeked to the same moment and the card and
// chips in their state at that moment; it works with headless Chrome --virtual-time-budget screenshots and with servers
// that lack Range requests. The box carries data-pf-phase, data-pf-frame (run frame), data-pf-card, data-pf-tail (tail
// phase and line column) and data-pf-chips for checks.
//
// assets/citrus_a_points.bin: one JSON header line (n, scale, axes "x across rows, y along rows, z up"), then
// n x 3 int16 xyz (value / 32767 x scale, z >= 0), then n x 3 uint8 rgb. The ground points gather in lanes between the
// tree columns, and the lanes run along y. The file is centred on the trained area of the model, in a right-handed
// frame (det +1) shared with the cameras below.

const PF_SMALL_W = 760;
const PF_SMALL_N = 15000;
const PF_OMEGA = 2 * Math.PI / 60;   // orbit rate in rad/s: one turn in 60 s
const PF_PITCH = 0.3;                // the orbit camera looks down about 17 degrees
const PF_DIST = 60;                  // orbit camera distance in model units
const PF_LOOK_Z = 1.2;               // the orbit camera looks at this height above the orbit centre
const PF_R_IN = 15, PF_R_OUT = 22;   // in the orbit, points fade out between these distances from the orbit centre
const PF_T_ORBIT = 5, PF_T_FLY_IN = 3, PF_T_FLY_OUT = 4.5, PF_T_XF = 0.8;   // seconds: orbit leg, flights, each cross-fade
const PF_T_TURN = 0.6;               // seconds at the run end of each flight in which the camera turns onto the run rotation
const PF_AHEAD = 8;                  // the run look point and the far-fade centre sit this far ahead of the run camera
const PF_T_LOAD = 0.5;               // the video loads this far into the first orbit
const PF_WAIT = 0.5;                 // seconds between fly-in tries while the video is not ready
const PF_STALL = 1.5;                // seconds without video progress in the render leg before the points take over
const PF_NEAR = 0.3;                 // points nearer the camera than this are skipped; they fade in up to PF_NEAR_FULL
const PF_NEAR_FULL = 1.6;
const PF_Z_MAX = 4.5;                // two thin columns of points up to 12.5 high at the west edge stay out of the drawing
const PF_TAG_GAP = 80, PF_TAG_GAP_ON = 96;   // px: the ROW tag hides when its anchor comes this near the TREE anchor
const PF_VIDEO = 'assets/citrus-fly.mp4';

// The run: renders of the model at trained views along the lane between the tree rows at x = 6.1 and x = 12.6,
// in assets/citrus-fly.mp4 (1280 x 720, 24 fps; PF_VSEG and PF_TAIL below map each video frame to its run frame) and
// assets/citrus-fly-first.jpg (run frame 0). Each frame is [Cx, Cy, Cz, qw, qx, qy, qz]: the camera centre in the frame
// of citrus_a_points.bin and the unit quaternion of the rotation whose columns are the camera +x (right), +y (down) and
// +z (forward) axes in that frame, written from the camera record beside the assets (largest rotation error after
// rounding 0.0008 degrees). Intrinsics are in video pixels: u = fx X / Z + cx, v = fy Y / Z + cy. rate is the robot's
// pace in run frames per second, which the video keeps outside the holds.
const PF_RUN = {
  w: 1280, h: 720, fx: 529.4047, fy: 529.6521, cx: 647.1984, cy: 354.6428, rate: 8,
  frames: [
    [8.885, 12.771, 0.362, 0.09150, -0.09610, 0.68790, -0.71357],
    [8.955, 12.509, 0.344, 0.08721, -0.10364, 0.70720, -0.69392],
    [9.014, 12.271, 0.348, 0.07888, -0.09831, 0.69397, -0.70889],
    [9.063, 12.016, 0.344, 0.06771, -0.08442, 0.69891, -0.70698],
    [9.137, 11.514, 0.347, 0.04448, -0.06009, 0.69500, -0.71511],
    [9.171, 11.256, 0.339, 0.04072, -0.06415, 0.70458, -0.70554],
    [9.206, 11.005, 0.338, 0.03992, -0.06518, 0.70174, -0.70832],
    [9.240, 10.749, 0.328, 0.03881, -0.06576, 0.70934, -0.70072],
    [9.274, 10.498, 0.328, 0.03845, -0.06541, 0.70499, -0.70515],
    [9.309, 10.247, 0.316, 0.04005, -0.06698, 0.71054, -0.69931],
    [9.347, 9.998, 0.318, 0.04463, -0.06802, 0.70421, -0.70532],
    [9.378, 9.748, 0.310, 0.04671, -0.06232, 0.70696, -0.70296],
    [9.404, 9.498, 0.312, 0.03357, -0.05043, 0.70248, -0.70912],
    [9.410, 8.981, 0.306, -0.00609, -0.01509, 0.70460, -0.70942],
    [9.401, 8.730, 0.306, -0.01179, -0.00493, 0.70162, -0.71244],
    [9.391, 8.471, 0.299, -0.01297, -0.00077, 0.70774, -0.70635],
    [9.377, 7.966, 0.293, -0.01365, -0.00261, 0.70870, -0.70537],
    [9.366, 7.722, 0.289, -0.01715, -0.00066, 0.70495, -0.70905],
    [9.352, 7.464, 0.282, -0.02630, 0.00554, 0.70977, -0.70392],
    [9.250, 6.464, 0.273, -0.05240, 0.02087, 0.70622, -0.70574],
    [9.220, 6.212, 0.273, -0.04703, 0.02415, 0.70728, -0.70495],
    [9.196, 5.966, 0.272, -0.04872, 0.02114, 0.70047, -0.71171],
    [9.168, 5.721, 0.274, -0.04429, 0.02214, 0.69863, -0.71377],
    [9.138, 5.475, 0.276, -0.04471, 0.02481, 0.69861, -0.71367],
    [9.110, 5.222, 0.276, -0.04573, 0.02365, 0.69980, -0.71248],
    [9.079, 4.976, 0.279, -0.04612, 0.02488, 0.69690, -0.71525],
    [9.052, 4.714, 0.268, -0.04401, 0.02486, 0.71164, -0.70072],
    [9.025, 4.467, 0.272, -0.04696, 0.02430, 0.70251, -0.70971],
    [8.954, 3.845, 0.267, -0.04648, 0.02129, 0.70047, -0.71185],
    [8.912, 3.466, 0.258, -0.04374, 0.02402, 0.70968, -0.70276],
    [8.881, 3.217, 0.263, -0.04352, 0.02667, 0.70248, -0.70987],
    [8.854, 2.973, 0.257, -0.04183, 0.02727, 0.70151, -0.71090],
    [8.825, 2.714, 0.261, -0.04042, 0.02728, 0.70307, -0.70945],
    [8.801, 2.475, 0.260, -0.04310, 0.02397, 0.69722, -0.71516],
    [8.767, 2.215, 0.258, -0.04469, 0.02577, 0.70384, -0.70848],
    [8.740, 1.964, 0.256, -0.03916, 0.02703, 0.70564, -0.70697],
    [8.715, 1.727, 0.265, -0.04238, 0.02724, 0.69321, -0.71897],
    [8.655, 1.221, 0.266, -0.04144, 0.02770, 0.69841, -0.71396],
    [8.627, 0.978, 0.266, -0.04271, 0.02875, 0.69544, -0.71674],
    [8.569, 0.480, 0.267, -0.03255, 0.03012, 0.69941, -0.71335],
    [8.549, 0.224, 0.259, -0.02194, 0.02180, 0.71358, -0.69989],
    [8.538, -0.012, 0.263, -0.01627, 0.01547, 0.69815, -0.71560],
    [8.522, -0.270, 0.262, -0.01792, 0.01529, 0.70125, -0.71252],
    [8.510, -0.517, 0.261, -0.01357, 0.01131, 0.70608, -0.70791],
    [8.514, -0.748, 0.263, 0.00109, -0.00354, 0.69663, -0.71743],
  ],
};
const PF_N_FRAMES = PF_RUN.frames.length;

// The video runs at 24 fps. PF_VSEG lists [first run frame, last run frame, video frames each]: every run frame shows
// for 3 video frames (the robot's pace of 8 run frames a second), and each of the three hold frames for 84 (3.5 s).
// The tail follows at the last run frame. The tables match the frame map in the record citrus-fly-map.json beside the
// assets, which never ships.
const PF_VFPS = 24;
const PF_VSEG = [[0, 7, 3], [8, 8, 84], [9, 28, 3], [29, 29, 84], [30, 40, 3], [41, 41, 84], [42, 44, 3]];
// A hold's 84 video frames: 22 of the plain view, 12 that cross-fade to the same view with the answer highlighted,
// 38 highlighted, and 12 that cross-fade back to the plain view
const PF_HOLD = [22, 12, 38, 12];
// The tail at the last run frame, in video frames by phase: the model's view, the wipe in, the line at rest in the
// middle, the wipe out and the photograph (99 frames, 4.125 s). The photograph fills the video columns left of the line
// column L and the model's view the columns from L + 2; L holds the line and L + 1 its shadow. Each half of the wipe
// eases with 0.5 - 0.5 cos(pi u), u = (j + 1) / 18 at its frame j, so the line comes to rest in the middle and leaves
// it from rest.
const PF_TAIL = [['model', 12], ['wipe-in', 17], ['split', 24], ['wipe-out', 17], ['photo', 29]];
// Chip timing in seconds. The 3D MODEL chip fades in over PF_CHIP_IN from the first frame of the wipe and has faded
// out by the frame before the one that brings the line within PF_CHIP_GAP px of it. The PHOTOGRAPH chip fades in over
// PF_CHIP_IN from the first frame on which the line has passed it by PF_CHIP_GAP px, and fades out over PF_CHIP_OUT,
// ending PF_CHIP_LEAD before the cross-fade back. After a stall the chips fade out with the card.
const PF_CHIP_IN = 0.3, PF_CHIP_OUT = 0.35, PF_CHIP_LEAD = 0.15, PF_CHIP_GAP = 12;
// One question per hold, by run frame, with the label the card adds when the answer shows
const PF_QUESTIONS = [
  { k: 8, lang: 'English', q: 'Which row is on my left? Show me.', a: 'Highlighted the row on your left' },
  { k: 29, lang: 'English', q: 'Show me the row on my right.', a: 'Highlighted the row on your right' },
  { k: 41, lang: 'English', q: 'Which tree is ahead on my right? Show me.', a: 'Highlighted the tree ahead on your right' },
];
// Card timing in seconds: the card fades in at the start of its hold and the question types in over at most 0.7 s,
// done before the cross-fade to the highlight starts 0.917 s into the hold; the answer label fades in with the first
// fully highlighted frame; card and label fade out over 0.4 s from the first frame of the cross-fade back, so the card
// has gone before the hold ends. After a stall the card fades out over 0.25 s as the points take over.
const PF_CARD_IN = 0.25, PF_CARD_OUT = 0.4, PF_CARD_GONE = 0.25;
const PF_TYPE_DELAY = 0.08, PF_TYPE_MAX = 0.7, PF_TYPE_CPS = 50;
const PF_VMAP = [];    // video frame -> run frame
const PF_CARDS = [];   // the questions with their cue times in video seconds: on, ans, off, end
PF_VSEG.forEach(([k0, k1, n]) => {
  for (let k = k0; k <= k1; k++) {
    const qn = PF_QUESTIONS.find(c => c.k === k);
    if (qn) {
      const v0 = PF_VMAP.length, h = PF_HOLD;
      PF_CARDS.push(Object.assign({ id: 'q' + (PF_CARDS.length + 1) }, qn, {
        on: v0 / PF_VFPS, ans: (v0 + h[0] + h[1]) / PF_VFPS, off: (v0 + h[0] + h[1] + h[2]) / PF_VFPS, end: (v0 + n) / PF_VFPS,
      }));
    }
    for (let j = 0; j < n; j++) PF_VMAP.push(k);
  }
});
const PF_V_TAIL = PF_VMAP.length;                                              // 378: the first video frame of the tail
const PF_TAIL_PH = [], PF_TAIL_L = [];   // tail frame -> phase, and line column L (-1 with no line)
const PF_TAIL_AT = {};                  // phase -> its first video frame
PF_TAIL.forEach(([ph, n]) => {
  PF_TAIL_AT[ph] = PF_VMAP.length;
  const half = PF_RUN.w / 2, ease = (j) => 0.5 - 0.5 * Math.cos(Math.PI * (j + 1) / (n + 1));
  for (let j = 0; j < n; j++) {
    const x = ph === 'wipe-in' ? half * ease(j) : ph === 'split' ? half : ph === 'wipe-out' ? half + half * ease(j) : -1;
    PF_TAIL_PH.push(ph); PF_TAIL_L.push(x < 0 ? -1 : Math.round(x));
    PF_VMAP.push(PF_N_FRAMES - 1);
  }
});
const PF_N_VIDEO = PF_VMAP.length;                                             // 477 video frames
const PF_T_VIDEO = PF_N_VIDEO / PF_VFPS;                                       // 19.875 s
const PF_T_IN = PF_T_ORBIT + PF_T_FLY_IN;                                      // 8 s: the render starts
const PF_T_BACK = PF_T_IN + PF_T_VIDEO;                                        // 27.875 s: the cross-fade back starts
const PF_T_OUT = PF_T_BACK + PF_T_XF;                                          // 28.675 s: the fly-out starts
const PF_PERIOD = PF_T_OUT + PF_T_FLY_OUT;                                     // 33.175 s

// The tail at video time t: its phase and the line column of the video frame on screen; null before the tail
function pfTailAt(t) {
  const v = Math.floor(t * PF_VFPS + 1e-3) - PF_V_TAIL;
  if (v < 0) return null;
  const i = Math.min(v, PF_TAIL_PH.length - 1);
  return { ph: PF_TAIL_PH[i], L: PF_TAIL_L[i] };
}

// The card at video time t: its index, its opacity, the number of question characters typed so far and the opacity
// of the answer label; null between cards
function pfCardAt(t) {
  const c01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
  for (let i = 0; i < PF_CARDS.length; i++) {
    const c = PF_CARDS[i];
    if (!(t >= c.on && t < c.off + PF_CARD_OUT)) continue;
    const typeT = Math.min(PF_TYPE_MAX, c.q.length / PF_TYPE_CPS);
    return {
      i,
      op: pfSmooth((t - c.on) / PF_CARD_IN) * (1 - pfSmooth((t - c.off) / PF_CARD_OUT)),
      n: Math.ceil(c.q.length * c01((t - c.on - PF_TYPE_DELAY) / typeT) - 1e-6),
      a: pfSmooth((t - c.ans) / PF_CARD_IN),
    };
  }
  return null;
}

function pfParse(buf) {
  const bytes = new Uint8Array(buf);
  let nl = 0;
  while (nl < bytes.length && bytes[nl] !== 10) nl++;
  const hdr = JSON.parse(new TextDecoder().decode(bytes.subarray(0, nl)));
  const n = hdr.n, s = hdr.scale / 32767, off = nl + 1;
  const q = new Int16Array(buf.slice(off, off + n * 6));
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = q[3 * i] * s; y[i] = q[3 * i + 1] * s; z[i] = q[3 * i + 2] * s; }
  return { n, x, y, z };
}

function pfMedian(vals) {
  const a = Float32Array.from(vals).sort();
  return a[a.length >> 1];
}

// Flat-kernel mean shift in the ground plane over the listed points; converges on the densest canopy near the start
function pfMeanShift(P, list, sx, sy, r) {
  let cx = sx, cy = sy;
  const r2 = r * r;
  for (let k = 0; k < 25; k++) {
    let mx = 0, my = 0, c = 0;
    for (let j = 0; j < list.length; j++) {
      const i = list[j], dx = P.x[i] - cx, dy = P.y[i] - cy;
      if (dx * dx + dy * dy < r2) { mx += P.x[i]; my += P.y[i]; c++; }
    }
    if (!c) break;
    const nx = mx / c, ny = my / c;
    if (Math.abs(nx - cx) + Math.abs(ny - cy) < 1e-3) { cx = nx; cy = ny; break; }
    cx = nx; cy = ny;
  }
  return [cx, cy];
}

function pfTopZ(P, cx, cy, r) {
  const zs = [];
  for (let i = 0; i < P.n; i++) {
    const dx = P.x[i] - cx, dy = P.y[i] - cy;
    if (dx * dx + dy * dy < r * r && P.z[i] > 0.12 && P.z[i] < PF_Z_MAX) zs.push(P.z[i]);
  }
  if (!zs.length) return 2;
  zs.sort((a, b) => a - b);
  return zs[Math.floor(zs.length * 0.92)];
}

const pfSmooth = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a));
const pfLerp = (a, b, t) => a + (b - a) * t;

function pfFade(r) {
  return pfSmooth(r <= PF_R_IN ? 1 : r >= PF_R_OUT ? 0 : 1 - (r - PF_R_IN) / (PF_R_OUT - PF_R_IN));
}

// ---- rotations: R is 9 numbers, the camera right, down and forward axes (columns) in the points frame ----------------
function pfQuatToR(q) {
  const [w, x, y, z] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y),
    2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x),
    2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y),
  ];
}

function pfRToQuat(R) {
  // matrix entry (row i, column j) is R[3 j + i]
  const m00 = R[0], m10 = R[1], m20 = R[2], m01 = R[3], m11 = R[4], m21 = R[5], m02 = R[6], m12 = R[7], m22 = R[8];
  const tr = m00 + m11 + m22;
  let w, x, y, z;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2; w = 0.25 * s; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s;
  }
  const n = Math.hypot(w, x, y, z);
  return [w / n, x / n, y / n, z / n];
}

function pfSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d *= s;
  let ka, kb;
  if (d > 0.9995) { ka = 1 - t; kb = t; }
  else { const th = Math.acos(d), sn = Math.sin(th); ka = Math.sin((1 - t) * th) / sn; kb = Math.sin(t * th) / sn; }
  const q = [ka * a[0] + kb * s * b[0], ka * a[1] + kb * s * b[1], ka * a[2] + kb * s * b[2], ka * a[3] + kb * s * b[3]];
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

const pfHeading = (R) => Math.atan2(R[6], R[7]);   // angle of the forward axis in the ground plane, from +y toward +x

// A camera at C looking at T with no roll: forward = T - C, right = forward x up (z), down = forward x right
function pfLookAt(C, T) {
  let f0 = T[0] - C[0], f1 = T[1] - C[1], f2 = T[2] - C[2];
  const lf = Math.hypot(f0, f1, f2) || 1;
  f0 /= lf; f1 /= lf; f2 /= lf;
  const lr = Math.hypot(f1, f0) || 1, r0 = f1 / lr, r1 = -f0 / lr;
  const R = [r0, r1, 0, -f2 * r1, f2 * r0, f0 * r1 - f1 * r0, f0, f1, f2];
  return { R, q: pfRToQuat(R) };
}

// The orbit camera at angle th looks at (cx, cy, PF_LOOK_Z) from PF_DIST away, PF_PITCH down; its heading equals th
function pfOrbitCam(A, th) {
  const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(PF_PITCH), sp = Math.sin(PF_PITCH);
  const R = [ct, -st, 0, -st * sp, -ct * sp, -cp, st * cp, ct * cp, -sp];
  return { C: [A.cx - PF_DIST * st * cp, A.cy - PF_DIST * ct * cp, PF_LOOK_Z + PF_DIST * sp], R, q: pfRToQuat(R) };
}
function pfOrbitVel(th) {
  const k = PF_OMEGA * PF_DIST * Math.cos(PF_PITCH);
  return [-k * Math.cos(th), k * Math.sin(th), 0];
}

// ---- flight paths ------------------------------------------------------------------------------------------------------
// Two cubic Hermite segments through a waypoint, sampled by arc length. The camera moves along the path with a cubic
// distance profile whose start and end speeds equal the motion it leaves and joins (orbit speed, robot speed or rest).
function pfPath(p0, v0, pw, p1, v1, T) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]) || 1e-9;
  const unit = (a) => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const la = len(sub(pw, p0)), lb = len(sub(p1, pw));
  const dir = (v, fallback) => (len(v) > 1e-6 ? unit(v) : unit(fallback));
  const t0 = dir(v0, sub(pw, p0)), t1 = dir(v1, sub(p1, pw));
  const ua = unit(sub(pw, p0)), ub = unit(sub(p1, pw)), tw = unit([ua[0] + ub[0], ua[1] + ub[1], ua[2] + ub[2]]);
  const segs = [[p0, t0.map(c => c * la * 0.35), pw, tw.map(c => c * la * 0.8)],
                [pw, tw.map(c => c * lb * 0.8), p1, t1.map(c => c * lb * 0.8)]];
  const N = 48, pts = [], cum = [0];
  segs.forEach(([a, ma, b, mb], k) => {
    for (let j = k ? 1 : 0; j <= N; j++) {
      const u = j / N, u2 = u * u, u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      pts.push([0, 1, 2].map(c => h00 * a[c] + h10 * ma[c] + h01 * b[c] + h11 * mb[c]));
    }
  });
  for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + len(sub(pts[j], pts[j - 1])));
  const L = cum[cum.length - 1];
  // distance profile d(x), x = t / T in [0, 1]; end slopes kept inside 3 L so d stays monotonic
  const a = Math.min(3 * L, len(v0) * T), b = Math.min(3 * L, len(v1) * T);
  function at(x) {
    x = x < 0 ? 0 : x > 1 ? 1 : x;
    const x2 = x * x, x3 = x2 * x;
    const d = (x3 - 2 * x2 + x) * a + (-2 * x3 + 3 * x2) * L + (x3 - x2) * b;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
    const f = cum[hi] > cum[lo] ? Math.min(1, Math.max(0, (d - cum[lo]) / (cum[hi] - cum[lo]))) : 0;
    const p = pts[lo], q = pts[hi];
    return { C: [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f], u: L > 0 ? d / L : 1 };
  }
  return { at };
}

// Finds the orbit centre, one tree and a second tree along its row, the per-point alpha terms (ground dimmer, brighter
// with height, other rows dimmer in the orbit, the two rows of the run lane brighter at the run), and a dotted axis
// along the tree's row
function pfAnalyse(P, laneX) {
  const canopy = [];
  for (let i = 0; i < P.n; i++) if (P.z[i] > 0.6 && P.z[i] < PF_Z_MAX) canopy.push(i);
  const cx = pfMedian(canopy.map(i => P.x[i])), cy = pfMedian(canopy.map(i => P.y[i]));
  const [tx, ty] = pfMeanShift(P, canopy, cx, cy, 3.0);
  const half = 2.6;
  const strip = canopy.filter(i => Math.abs(P.x[i] - tx) < half);
  let ymin = Infinity, ymax = -Infinity;
  strip.forEach(i => { if (P.y[i] < ymin) ymin = P.y[i]; if (P.y[i] > ymax) ymax = P.y[i]; });
  const dir = (ymax - ty) > (ty - ymin) ? 1 : -1;
  const [rx, ry] = pfMeanShift(P, strip, tx, ty + dir * 13, 3.0);
  const tree = new Uint8Array(P.n), other = new Uint8Array(P.n), base = new Float32Array(P.n), lane = new Float32Array(P.n);
  for (let i = 0; i < P.n; i++) {
    let a;
    if (P.z[i] >= PF_Z_MAX) a = 0;
    else if (P.z[i] < 0.15) a = 0.32;
    else {
      a = 0.62 + 0.38 * Math.min(1, P.z[i] / 3.0);
      if (Math.abs(P.x[i] - tx) >= half) other[i] = 1;
    }
    const ex = P.x[i] - tx, ey = P.y[i] - ty;
    if (ex * ex + ey * ey < 2.5 * 2.5 && P.z[i] > 0.12 && P.z[i] < PF_Z_MAX) tree[i] = 1;
    base[i] = a;
    // at the run, the two tree rows beside the lane keep full alpha and the rows behind them drop to 0.25
    const lx = Math.abs(P.x[i] - laneX);
    lane[i] = lx <= 6 ? 1 : lx >= 7.6 ? 0.25 : 1 - 0.75 * pfSmooth((lx - 6) / 1.6);
  }
  const len = Math.hypot(rx - tx, ry - ty) || 1, ux = (rx - tx) / len, uy = (ry - ty) / len;
  const ax = [], ay = [];
  for (let t = -32; t <= 32; t += 0.3) {
    const x = tx + ux * t, y = ty + uy * t;
    if (pfFade(Math.hypot(x - cx, y - cy)) > 0.02) { ax.push(x); ay.push(y); }
  }
  // the ROW tag sits on the axis at the foot of the second tree of its row, on the camera side of the tree for every
  // angle of the orbit arc, so its label clears the gold tree on a 390 px screen
  const rowAt = [tx + ux * len, ty + uy * len, 0.04];
  return {
    cx, cy, tree, other, base, lane, axisX: ax, axisY: ay,
    treeAnchor: [tx, ty, pfTopZ(P, tx, ty, 2.5) + 0.15],
    rowAnchor: rowAt,
  };
}

function PointField() {
  const boxRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const videoRef = React.useRef(null);
  const treeTagRef = React.useRef(null);
  const rowTagRef = React.useRef(null);
  const cardRef = React.useRef(null);
  const cardLangRef = React.useRef(null);
  const cardTypedRef = React.useRef(null);
  const cardRestRef = React.useRef(null);
  const cardAnsRef = React.useRef(null);
  const chipPhotoRef = React.useRef(null);
  const chipModelRef = React.useRef(null);

  React.useEffect(() => {
    const box = boxRef.current, canvas = canvasRef.current, video = videoRef.current;
    const ctx = canvas.getContext('2d');
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const fixT = parseFloat(new URLSearchParams(window.location.search).get('pf_t'));
    const frozen = isFinite(fixT);
    let P = null, A = null, drawN = 0, small = window.innerWidth < PF_SMALL_W;
    let DX = null, DY = null, DZ = null, DA = null, DT = null, DO = null, DL = null;
    let W = 0, H = 0, raf = 0, last = 0, visible = false, dead = false;
    let px = null, py = null, ps = null, pl = null, order = null;
    const LV = 10, cnt = new Int32Array(2 * LV + 1), at = new Int32Array(2 * LV + 1);

    // the run cameras, each with its look point PF_AHEAD units ahead, their headings and the orbit angles of the loop
    const RUN = PF_RUN.frames.map(f => {
      const q = [f[3], f[4], f[5], f[6]], R = pfQuatToR(q), C = [f[0], f[1], f[2]];
      return { C, q, R, L: [C[0] + PF_AHEAD * R[6], C[1] + PF_AHEAD * R[7], C[2] + PF_AHEAD * R[8]] };
    });
    const head0 = pfHeading(RUN[0].R);
    let headN = pfHeading(RUN[PF_N_FRAMES - 1].R);
    while (headN - head0 > Math.PI) headN -= 2 * Math.PI;
    while (headN - head0 < -Math.PI) headN += 2 * Math.PI;
    // The orbit leg runs from TH_A to TH_A + 30 degrees. TH_A splits the turning evenly between the two flights: the
    // fly-in turns from the orbit heading at 5 s to the first camera's heading, the fly-out from the last camera's
    // heading to the orbit heading at TH_A, by the same angle.
    const TH_A = 0.5 * (head0 + headN - PF_OMEGA * PF_T_ORBIT);
    const TH_STILL = TH_A + PF_OMEGA * PF_T_ORBIT * 0.5;
    const laneX = RUN.reduce((s, c) => s + c.C[0], 0) / PF_N_FRAMES;
    const runVel = (k) => {   // robot velocity at frame k, model units per second, from the neighbouring frames
      const a = RUN[Math.max(0, k - 2)].C, b = RUN[Math.min(PF_N_FRAMES - 1, k + 2)].C;
      const dt = (Math.min(PF_N_FRAMES - 1, k + 2) - Math.max(0, k - 2)) / PF_RUN.rate;
      return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt, 0];
    };

    // the view: CSS pixels of the box, the orbit lens, and the video lens under object-fit: cover
    const lens = { F: 1, opx: 0, opy: 0, kw: 0.04, smax: 3.4, vfx: 1, vfy: 1, vpx: 0, vpy: 0 };

    // the timeline; vt and still track the video's progress in the render leg, mt is the video time on screen, which
    // sets the run frame and the card
    const tl = { phase: 'orbit', t: 0, orbitLen: PF_T_ORBIT, path: null, frame: 0, ended: false, vt: -1, still: 0, mt: 0 };
    let videoBad = false, videoAsked = false, primed = false, vfc = 0, mediaT = 0, vfcSeen = false;
    const tagOn = { tree: false, row: false };
    // the card on screen (-1 none), its typed length, and the card state kept when a stall hands over to the points
    let cardI = -1, cardN = -1, cardBack = null;
    // the chip cue times for the current box size (null until measured), the chip opacities on screen and the chip
    // opacities kept when a stall hands over to the points
    let chipCue = null, chipBack = null;
    const chipOp = { photo: -1, model: -1 };

    // The drawn set: the model points (all, or the first 15,000 under 760 px) followed by the row-axis dots
    function sizeBuffers() {
      const m = P ? (small ? Math.min(PF_SMALL_N, P.n) : P.n) : 0, k = A ? A.axisX.length : 0;
      drawN = m + k;
      DX = new Float32Array(drawN); DY = new Float32Array(drawN); DZ = new Float32Array(drawN);
      DA = new Float32Array(drawN); DT = new Uint8Array(drawN); DO = new Uint8Array(drawN); DL = new Float32Array(drawN);
      for (let i = 0; i < m; i++) {
        DX[i] = P.x[i]; DY[i] = P.y[i]; DZ[i] = P.z[i]; DA[i] = A.base[i]; DT[i] = A.tree[i]; DO[i] = A.other[i]; DL[i] = A.lane[i];
      }
      for (let j = 0; j < k; j++) { DX[m + j] = A.axisX[j]; DY[m + j] = A.axisY[j]; DZ[m + j] = 0.04; DA[m + j] = 1; DT[m + j] = 2; DL[m + j] = 1; }
      px = new Float32Array(drawN); py = new Float32Array(drawN); ps = new Float32Array(drawN);
      pl = new Int8Array(drawN); order = new Int32Array(drawN);
      return m;
    }

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = box.clientWidth; H = box.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const nowSmall = window.innerWidth < PF_SMALL_W;
      if (nowSmall !== small) {
        small = nowSmall;
        if (P) sizeBuffers();
      }
      // orbit lens, as before: focal length F, principal point (opx, opy), points 1.5 (1.2) px at the orbit distance
      lens.F = Math.min(W * (small ? 0.8 : 0.54), H * (small ? 1.25 : 1.4)) * PF_DIST / PF_R_OUT;
      lens.opx = W / 2; lens.opy = H * (small ? 0.47 : 0.45);
      lens.kw = (small ? 1.2 : 1.5) * PF_DIST / lens.F;
      lens.smax = small ? 2.6 : 3.4;
      // video lens: object-fit: cover scales the 1280 x 720 frame by s and centres it, and the intrinsics follow
      const s = Math.max(W / PF_RUN.w, H / PF_RUN.h);
      lens.vfx = PF_RUN.fx * s; lens.vfy = PF_RUN.fy * s;
      lens.vpx = (W - PF_RUN.w * s) / 2 + PF_RUN.cx * s; lens.vpy = (H - PF_RUN.h * s) / 2 + PF_RUN.cy * s;
      chipCue = null;
      render();
    }

    // ---- poses -------------------------------------------------------------------------------------------------------
    // A pose: centre C, rotation R and quaternion q, and w, the blend from the orbit look (0) to the run look (1). The
    // lens, the far fade, the flight look point and the point emphasis all follow w.
    const orbitTh = (t) => TH_A + PF_OMEGA * t;
    function runFocus(k) {   // the far fade at the run is centred PF_AHEAD units ahead of the camera
      const R = RUN[k].R, h = Math.hypot(R[6], R[7]) || 1;
      return [RUN[k].C[0] + PF_AHEAD * R[6] / h, RUN[k].C[1] + PF_AHEAD * R[7] / h];
    }

    function beginFlyIn() {
      const th = orbitTh(tl.orbitLen), o = pfOrbitCam(A, th), c0 = RUN[0].C;
      const pw = [c0[0], c0[1] + 10, c0[2] + 4];   // above the lane, 10 units behind the first camera
      tl.path = pfPath(o.C, pfOrbitVel(th), pw, c0, runVel(0), PF_T_FLY_IN);
      tl.phase = 'flyin'; tl.t = 0;
    }
    function beginFlyOut() {
      const k = tl.frame, ck = RUN[k].C, o = pfOrbitCam(A, TH_A);
      // the camera backs up the lane and rises, so the rows stay in view, then swings out to the orbit
      const pw = [ck[0], ck[1] + 12, ck[2] + 5];
      tl.path = pfPath(ck, [0, 0.002, 0.001], pw, o.C, pfOrbitVel(TH_A), PF_T_FLY_OUT);
      tl.phase = 'flyout'; tl.t = 0;
      // the video is hidden from here on; rewinding now leaves the seek done long before the next render
      if (!frozen && video.getAttribute('src')) { video.pause(); if (video.currentTime > 0.001) video.currentTime = 0; }
    }

    function pose() {
      const ph = tl.phase;
      if (ph === 'orbit') { const o = pfOrbitCam(A, orbitTh(tl.t)); o.w = 0; return o; }
      const k = ph === 'flyin' ? 0 : tl.frame, r = RUN[k];
      if (ph === 'render' || ph === 'back') return { C: r.C, R: r.R, q: r.q, w: 1, k };
      const fin = ph === 'flyin', T = fin ? PF_T_FLY_IN : PF_T_FLY_OUT;
      const p = tl.path.at(tl.t / T), u = pfSmooth(p.u), w = fin ? u : 1 - u;
      // the camera looks at a point that slides between the orbit look point and the run look point, so the farm
      // stays in the middle of the view; it starts and ends at rest, so the turn joins the orbit's own turn smoothly
      const look = [pfLerp(A.cx, r.L[0], w), pfLerp(A.cy, r.L[1], w), pfLerp(PF_LOOK_Z, r.L[2], w)];
      let q = pfLookAt(p.C, look).q;
      // over the PF_T_TURN seconds at the run end the rotation turns onto the run camera's own rotation (its roll)
      const b = pfSmooth(fin ? (tl.t - (T - PF_T_TURN)) / PF_T_TURN : (PF_T_TURN - tl.t) / PF_T_TURN);
      if (b > 0) q = pfSlerp(q, r.q, b);
      return { C: p.C, R: pfQuatToR(q), q, w, k };
    }

    function videoOpacity() {
      if (tl.phase === 'render') return Math.min(1, tl.t / PF_T_XF);
      if (tl.phase === 'back') return Math.max(0, 1 - tl.t / PF_T_XF);
      return 0;
    }

    // ---- drawing -----------------------------------------------------------------------------------------------------
    function project(cam, fx, fy, ox, oy, p) {
      const dx = p[0] - cam.C[0], dy = p[1] - cam.C[1], dz = p[2] - cam.C[2], R = cam.R;
      const zc = R[6] * dx + R[7] * dy + R[8] * dz;
      if (zc < PF_NEAR) return null;
      return [ox + fx * (R[0] * dx + R[1] * dy + R[2] * dz) / zc, oy + fy * (R[3] * dx + R[4] * dy + R[5] * dz) / zc];
    }

    // Tags show only in the orbit, each while its anchor projects inside the box margins. The ROW tag also hides while
    // its anchor is within PF_TAG_GAP px of the TREE anchor and shows again past PF_TAG_GAP_ON px, so on the full turns
    // of an orbit that waits for the video the two labels never overlap.
    const inBox = (s) => !!s && s[0] >= 10 && s[0] <= W - 64 && s[1] >= (small ? 56 : 66) && s[1] <= H - 10;
    function setTag(el, s, on) {
      if (!el) return;
      if (on) { el.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px)`; el.classList.add('is-on'); }
      else el.classList.remove('is-on');
    }
    function placeTags(cam, fx, fy, ox, oy, show) {
      const st = show ? project(cam, fx, fy, ox, oy, A.treeAnchor) : null;
      const sr = show ? project(cam, fx, fy, ox, oy, A.rowAnchor) : null;
      const treeOn = inBox(st);
      let rowOn = inBox(sr);
      if (rowOn && st) rowOn = Math.hypot(sr[0] - st[0], sr[1] - st[1]) > (tagOn.row ? PF_TAG_GAP : PF_TAG_GAP_ON);
      tagOn.tree = treeOn; tagOn.row = rowOn;
      setTag(treeTagRef.current, st, treeOn);
      setTag(rowTagRef.current, sr, rowOn);
    }

    function draw(cam) {
      if (!P || !W || !H) return;
      ctx.clearRect(0, 0, W, H);
      const w = cam.w;
      // lens: focal lengths in log space, principal point linear
      const fx = Math.exp(pfLerp(Math.log(lens.F), Math.log(lens.vfx), w));
      const fy = Math.exp(pfLerp(Math.log(lens.F), Math.log(lens.vfy), w));
      const ox = pfLerp(lens.opx, lens.vpx, w), oy = pfLerp(lens.opy, lens.vpy, w);
      // far fade: a disc that slides from the orbit centre (radii 15 and 22) to 8 units ahead of the run camera (16, 30)
      const fc = w > 0 ? runFocus(cam.k) : [A.cx, A.cy];
      const fcx = pfLerp(A.cx, fc[0], w), fcy = pfLerp(A.cy, fc[1], w);
      const rin = pfLerp(PF_R_IN, 16, w), rout = pfLerp(PF_R_OUT, 30, w), rsp = rout - rin;
      // depth dimming: from the near to the far side of the orbit disc, or over 3 to 33 units at the run
      const dn = pfLerp(PF_DIST - PF_R_OUT, 3, w), ds = pfLerp(2 * PF_R_OUT, 30, w);
      const otherMul = pfLerp(0.72, 1, w), axisMul = 1 - w;
      const C0 = cam.C[0], C1 = cam.C[1], C2 = cam.C[2], R = cam.R;
      const r0 = R[0], r1 = R[1], r2 = R[2], d0 = R[3], d1 = R[4], d2 = R[5], f0 = R[6], f1 = R[7], f2 = R[8];
      const kw = lens.kw, smax = lens.smax, nearSpan = PF_NEAR_FULL - PF_NEAR;
      // levels 0..LV-1 are warm white by alpha, LV..2LV-1 gold by alpha; points of one level share one fill
      cnt.fill(0);
      const X = DX, Y = DY, Z = DZ, base = DA, type = DT, oth = DO, lane = DL;
      for (let i = 0; i < drawN; i++) {
        pl[i] = -1;
        const b = base[i];
        if (b < 0.02) continue;
        const dx = X[i] - C0, dy = Y[i] - C1, dz = Z[i] - C2;
        const zc = f0 * dx + f1 * dy + f2 * dz;
        if (zc < PF_NEAR) continue;
        const sx = ox + fx * (r0 * dx + r1 * dy + r2 * dz) / zc, sy = oy + fy * (d0 * dx + d1 * dy + d2 * dz) / zc;
        if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
        const ex = X[i] - fcx, ey = Y[i] - fcy, r = Math.sqrt(ex * ex + ey * ey);
        let a = r <= rin ? 1 : r >= rout ? 0 : pfSmooth(1 - (r - rin) / rsp);
        if (a < 0.02) continue;
        const ty = type[i];
        a *= b * (oth[i] ? otherMul : 1) * (1 + (lane[i] - 1) * w);
        if (ty === 2) a *= axisMul;
        if (zc < PF_NEAR_FULL) a *= pfSmooth((zc - PF_NEAR) / nearSpan);
        let t = (zc - dn) / ds; t = t < 0 ? 0 : t > 1 ? 1 : t;
        let s = kw * fx / zc; s = s > smax ? smax : s < 0.8 ? 0.8 : s;
        let lv;
        const aw = a * (1.0 - 0.55 * t);
        if (ty === 1 && w < 1) {
          // the gold tree turns into an ordinary point as the camera leaves the orbit
          const ag = pfLerp(0.55 + 0.45 * (1 - t), aw, w);
          if (ag < 0.04) continue;
          lv = LV + Math.min(LV - 1, Math.floor(ag * LV));
          s *= pfLerp(1.2, 1, w);
        } else {
          if (aw < 0.04) continue;
          lv = Math.min(LV - 1, Math.floor(aw * LV));
        }
        px[i] = sx; py[i] = sy; ps[i] = s; pl[i] = lv; cnt[lv]++;
      }
      at[0] = 0;
      for (let l = 1; l <= 2 * LV; l++) at[l] = at[l - 1] + cnt[l - 1];
      const fillAt = at.slice();
      for (let i = 0; i < drawN; i++) { const l = pl[i]; if (l >= 0) order[fillAt[l]++] = i; }
      const gr = Math.round(pfLerp(254, 243, w)), gg = Math.round(pfLerp(178, 241, w)), gb = Math.round(pfLerp(79, 234, w));
      for (let l = 0; l < 2 * LV; l++) {
        if (!cnt[l]) continue;
        const gold = l >= LV, al = ((l % LV) + 0.5) / LV;
        ctx.fillStyle = gold ? `rgba(${gr}, ${gg}, ${gb}, ${al.toFixed(3)})` : `rgba(243, 241, 234, ${al.toFixed(3)})`;
        ctx.beginPath();
        for (let j = at[l], e = at[l] + cnt[l]; j < e; j++) {
          const i = order[j], s = ps[i];
          ctx.rect(px[i] - s / 2, py[i] - s / 2, s, s);
        }
        ctx.fill();
      }
      placeTags(cam, fx, fy, ox, oy, tl.phase === 'orbit');
    }

    // The card shows in the render leg only, from the video time on screen, and its opacity follows the video's. In the
    // cross-fade back after a stall it fades out over PF_CARD_GONE s from the state it had when the video stopped.
    function placeCard(vo) {
      const el = cardRef.current;
      if (!el) return;
      let s = null, op = 0;
      if (tl.phase === 'render') s = pfCardAt(tl.mt);
      else if (tl.phase === 'back' && cardBack) s = cardBack.s;
      if (s) op = s.op * vo * (tl.phase === 'back' ? 1 - pfSmooth((tl.t - cardBack.t0) / PF_CARD_GONE) : 1);
      if (!s || op < 0.004) {
        if (cardI !== -1) { el.classList.remove('is-on'); el.style.opacity = '0'; cardI = -1; box.setAttribute('data-pf-card', ''); }
        return;
      }
      const c = PF_CARDS[s.i];
      if (s.i !== cardI) {
        cardLangRef.current.textContent = c.lang;
        cardAnsRef.current.textContent = c.a;
        cardI = s.i; cardN = -1;
      }
      if (s.n !== cardN) {
        cardTypedRef.current.textContent = c.q.slice(0, s.n);
        cardRestRef.current.textContent = c.q.slice(s.n);
        cardN = s.n;
      }
      el.style.opacity = op.toFixed(3);
      cardAnsRef.current.style.opacity = s.a.toFixed(3);
      el.classList.add('is-on');
      box.setAttribute('data-pf-card', `${c.id} op ${op.toFixed(2)} typed ${s.n}/${c.q.length} answer ${s.a.toFixed(2)}`);
    }

    // The chip cue times for the box on screen. Under object-fit: cover the line column L sits at box x x0 + L s. The
    // PHOTOGRAPH chip may show from the first tail frame whose line lies PF_CHIP_GAP px or more right of the chip; the
    // 3D MODEL chip has gone by the frame before the first one whose line shadow (column L + 1) comes within
    // PF_CHIP_GAP px of the chip.
    function measureChips() {
      const ep = chipPhotoRef.current, em = chipModelRef.current;
      const s = Math.max(W / PF_RUN.w, H / PF_RUN.h), x0 = (W - PF_RUN.w * s) / 2;
      const right = ep ? ep.offsetLeft + ep.offsetWidth : 0, left = em ? em.offsetLeft : W;
      let vp = -1, vm = -1;
      for (let i = 0; i < PF_TAIL_PH.length; i++) {
        const ph = PF_TAIL_PH[i], L = PF_TAIL_L[i];
        if (ph === 'model') continue;
        if (vp < 0 && (ph === 'photo' || x0 + L * s >= right + PF_CHIP_GAP)) vp = PF_V_TAIL + i;
        if (vm < 0 && (ph === 'photo' || x0 + (L + 2) * s + PF_CHIP_GAP >= left)) vm = PF_V_TAIL + i;
      }
      return { photoOn: vp / PF_VFPS, modelGone: (vm - 1) / PF_VFPS };
    }
    // The chip opacities at video time t, before the video opacity applies; null before the wipe
    function chipsAt(t) {
      const t0 = PF_TAIL_AT['wipe-in'] / PF_VFPS;
      if (t < t0) return null;
      if (!chipCue) chipCue = measureChips();
      const c = chipCue;
      return {
        p: pfSmooth((t - c.photoOn) / PF_CHIP_IN) * (1 - pfSmooth((t - (PF_T_VIDEO - PF_CHIP_LEAD - PF_CHIP_OUT)) / PF_CHIP_OUT)),
        m: pfSmooth((t - t0) / PF_CHIP_IN) * (1 - pfSmooth((t - (c.modelGone - PF_CHIP_OUT)) / PF_CHIP_OUT)),
      };
    }
    function setChip(el, key, op) {
      if (!el) return;
      if (op < 0.004) op = 0;
      if (op === chipOp[key]) return;
      chipOp[key] = op;
      el.style.opacity = op.toFixed(3);
      el.classList.toggle('is-on', op > 0);
    }
    // The chips show in the render leg only, from the video time on screen, and their opacity follows the video's. In
    // the cross-fade back after a stall they fade out over PF_CARD_GONE s from the state they had when the video stopped.
    function placeChips(vo) {
      let s = null, k = vo;
      if (tl.phase === 'render') s = chipsAt(tl.mt);
      else if (tl.phase === 'back' && chipBack) { s = chipBack; k = vo * (1 - pfSmooth((tl.t - chipBack.t0) / PF_CARD_GONE)); }
      setChip(chipPhotoRef.current, 'photo', s ? s.p * k : 0);
      setChip(chipModelRef.current, 'model', s ? s.m * k : 0);
      const tail = tl.phase === 'render' ? pfTailAt(tl.mt) : null;
      box.setAttribute('data-pf-tail', tail ? `${tail.ph} L ${tail.L}` : '');
      box.setAttribute('data-pf-chips', `photo ${chipOp.photo.toFixed(2)} model ${chipOp.model.toFixed(2)}`);
    }

    function render() {
      if (!P || !W || !H) return;
      const vo = videoOpacity();
      video.style.opacity = vo.toFixed(3);
      canvas.style.opacity = (1 - vo).toFixed(3);
      box.setAttribute('data-pf-phase', tl.phase);
      box.setAttribute('data-pf-frame', String(tl.frame));
      if (vo < 0.999) draw(pose());
      else {
        tagOn.tree = tagOn.row = false;
        treeTagRef.current && treeTagRef.current.classList.remove('is-on');
        rowTagRef.current && rowTagRef.current.classList.remove('is-on');
      }
      placeCard(vo);
      placeChips(vo);
    }

    // ---- the video ---------------------------------------------------------------------------------------------------
    const reduced = () => !!(mq && mq.matches) && !frozen;
    // play() rejections: NotAllowedError (autoplay blocked, as in iPhone Low Power Mode) and NotSupportedError turn
    // the run off for the page view; AbortError comes from a pause() that cut a pending play() short, and start()
    // plays again when the box is back on screen
    const fatal = (e) => !!e && (e.name === 'NotAllowedError' || e.name === 'NotSupportedError');
    function loadVideo() {
      if (videoAsked) return;
      videoAsked = true;
      video.muted = true; video.defaultMuted = true;
      video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
      // the debug hook reads the video into a blob, which seeks on any host, including servers without Range requests
      if (frozen) fetch(PF_VIDEO).then(r => r.blob()).then(b => { if (!dead) video.src = URL.createObjectURL(b); }).catch(() => {});
      else video.src = PF_VIDEO;
    }
    const videoReady = () => !videoBad && !video.error && video.readyState >= 3;
    function watchFrames() {
      if (!video.requestVideoFrameCallback) return;
      if (vfc) video.cancelVideoFrameCallback(vfc);
      vfc = video.requestVideoFrameCallback(function onFrame(now, meta) {
        mediaT = meta.mediaTime; vfcSeen = true;
        vfc = tl.phase === 'render' ? video.requestVideoFrameCallback(onFrame) : 0;
      });
    }
    function playVideo() {
      const p = video.play();
      if (p && p.catch) p.catch((e) => {
        if (dead || (e && e.name === 'AbortError')) return;
        if (fatal(e)) videoBad = true;
        if (tl.phase === 'render') beginBack();
      });
    }
    // A fresh browser that skips preloading (some phones) gets one muted play and pause while the orbit runs, so the
    // first frames are in hand when the fly-in is due
    function prime() {
      primed = true;
      if (video.readyState >= 2) return;
      const p = video.play();
      if (p && p.then) p.then(() => { if (tl.phase === 'orbit' || tl.phase === 'flyin') { video.pause(); video.currentTime = 0; } })
        .catch((e) => { if (dead) return; if (e && e.name === 'AbortError') primed = false; else if (fatal(e)) videoBad = true; });
    }
    function beginRender() {
      tl.phase = 'render'; tl.t = 0; tl.frame = 0; tl.ended = false; tl.vt = -1; tl.still = 0; tl.mt = 0;
      mediaT = 0; vfcSeen = false; cardBack = null; chipBack = null; chipCue = null;
      if (video.currentTime > 0.001) video.currentTime = 0;
      watchFrames();
      playVideo();
    }
    function beginBack() {
      const vo = videoOpacity(), s = tl.phase === 'render' ? pfCardAt(tl.mt) : null;
      const ch = tl.phase === 'render' ? chipsAt(tl.mt) : null;
      tl.phase = 'back'; tl.t = (1 - vo) * PF_T_XF;
      cardBack = s ? { s, t0: tl.t } : null;
      chipBack = ch ? { p: ch.p, m: ch.m, t0: tl.t } : null;
    }
    function onEnded() { tl.ended = true; }

    // ---- the clock ---------------------------------------------------------------------------------------------------
    function step(dt) {
      tl.t += dt;
      switch (tl.phase) {
        case 'orbit':
          if (!videoAsked && tl.t > PF_T_LOAD) loadVideo();
          if (!primed && tl.t > 1) prime();
          if (tl.t >= tl.orbitLen) {
            if (videoReady()) beginFlyIn();
            else tl.orbitLen += PF_WAIT;   // the orbit carries on and the fly-in is tried again PF_WAIT s later
          }
          break;
        case 'flyin':
          if (tl.t >= PF_T_FLY_IN) beginRender();
          break;
        case 'render': {
          // the frame on screen: its media time where the browser reports presented frames, else the play position
          const mt = vfcSeen ? mediaT : video.currentTime;
          tl.mt = mt;
          tl.frame = PF_VMAP[Math.max(0, Math.min(PF_N_VIDEO - 1, Math.floor(mt * PF_VFPS + 1e-3)))];
          const vt = video.currentTime;
          if (vt !== tl.vt) { tl.vt = vt; tl.still = 0; } else tl.still += dt;
          if (tl.ended || video.ended) { tl.frame = PF_N_FRAMES - 1; beginBack(); }
          // the video paused or waited for data for PF_STALL s: the points take over from the frame on screen
          else if (tl.still > PF_STALL || tl.t > PF_T_VIDEO + 6) beginBack();
          break;
        }
        case 'back':
          if (tl.t >= PF_T_XF) beginFlyOut();
          break;
        case 'flyout':
          if (tl.t >= PF_T_FLY_OUT) { tl.phase = 'orbit'; tl.t = 0; tl.orbitLen = PF_T_ORBIT; }
          break;
      }
    }

    // ?pf_t=<seconds>: the loop frozen at that time, the video seeked to the middle of the matching video frame and the
    // card and chips in their state at that time
    function freezeAt(T) {
      const t = T - PF_PERIOD * Math.floor(T / PF_PERIOD);
      tl.orbitLen = PF_T_ORBIT; cardBack = null; chipBack = null;
      if (t < PF_T_ORBIT) { tl.phase = 'orbit'; tl.t = t; return null; }
      if (t < PF_T_IN) { beginFlyIn(); tl.t = t - PF_T_ORBIT; return null; }
      if (t < PF_T_BACK) {
        tl.phase = 'render'; tl.t = t - PF_T_IN; tl.mt = tl.t;
        const v = Math.min(PF_N_VIDEO - 1, Math.floor(tl.t * PF_VFPS + 1e-6));
        tl.frame = PF_VMAP[v];
        return (v + 0.5) / PF_VFPS;
      }
      tl.frame = PF_N_FRAMES - 1;
      if (t < PF_T_OUT) { tl.phase = 'back'; tl.t = t - PF_T_BACK; return (PF_N_VIDEO - 0.5) / PF_VFPS; }
      beginFlyOut(); tl.t = t - PF_T_OUT;
      return null;
    }
    let seekTo = null, holds = 0, seeked = false;
    // Under a headless virtual-time budget the clock runs ahead of the media pipeline; short busy tasks give the video
    // real time to load and seek, and they stop at the first 'seeked' event or after 200 tasks
    function hold() {
      if (seeked || dead || holds++ > 200) return;
      let x = 0;
      for (let i = 0; i < 3e6; i++) x += Math.sqrt(i);
      if (x > 0) setTimeout(hold, 0);
    }
    function seekFrozen() {
      if (seekTo === null || video.readyState < 1) return;
      video.pause();
      if (Math.abs(video.currentTime - seekTo) > 0.01) video.currentTime = seekTo;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const fps = small ? 24 : 30;
      if (now - last < 1000 / fps - 1) return;
      const dt = Math.min(120, now - last) / 1000;
      last = now;
      step(dt);
      render();
    }
    function start() {
      if (raf || dead || !P || !visible || reduced() || frozen || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
      if (tl.phase === 'render' && !tl.ended) playVideo();
    }
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (!video.paused) video.pause();
    }
    function still() {
      stop();
      tl.phase = 'orbit'; tl.t = (TH_STILL - TH_A) / PF_OMEGA; tl.orbitLen = PF_T_ORBIT;
      render();
    }
    function onMotion() { if (frozen) return; if (reduced()) still(); else { tl.t = 0; start(); } }
    function onVis() { if (document.hidden) stop(); else start(); }

    video.addEventListener('ended', onEnded);
    const onSeeked = () => { if (frozen) { seeked = true; render(); } };
    video.addEventListener('seeked', onSeeked);
    const onMeta = () => { if (frozen) { seekFrozen(); render(); } };
    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('loadeddata', onMeta);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(box); else window.addEventListener('resize', resize);
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
      visible = es[es.length - 1].isIntersecting;
      if (visible) start(); else stop();
    }, { threshold: 0 }) : null;
    if (io) io.observe(box); else visible = true;
    document.addEventListener('visibilitychange', onVis);
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMotion); else mq.addListener(onMotion); }
    // the chip widths change when the mono font arrives, so the chip cue times are measured again
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) { chipCue = null; render(); } });

    // The points file: one retry 2 s after a failure; after a second failure, or 8 s with no points, the box shows the
    // first frame of the run, and the points replace it if they arrive later
    let tries = 0;
    const showStill = (on) => box.classList.toggle('pf--still', on);
    const stillTimer = setTimeout(() => { if (!P && !dead) showStill(true); }, 8000);
    function loadPoints() {
      fetch('assets/citrus_a_points.bin')
        .then(r => { if (!r.ok) throw new Error('points ' + r.status); return r.arrayBuffer(); })
        .then(buf => {
          if (dead) return;
          P = pfParse(buf);
          A = pfAnalyse(P, laneX);
          sizeBuffers();
          clearTimeout(stillTimer);
          showStill(false);
          if (frozen) {
            seekTo = freezeAt(fixT);
            if (seekTo !== null) { loadVideo(); seekFrozen(); hold(); }
          } else if (reduced()) {
            tl.t = (TH_STILL - TH_A) / PF_OMEGA;
          }
          resize();
          start();
        })
        .catch(() => {
          if (dead || P) return;
          if (++tries < 2) setTimeout(loadPoints, 2000);
          else { clearTimeout(stillTimer); showStill(true); }
        });
    }
    loadPoints();

    return () => {
      dead = true;
      stop();
      clearTimeout(stillTimer);
      if (vfc && video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(vfc);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('loadeddata', onMeta);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMotion); else mq.removeListener(onMotion); }
    };
  }, []);

  return (
    <figure className="pf-figure" style={{ margin: 0 }}>
      <div className="pf reveal" ref={boxRef}>
        <video className="pf__video" ref={videoRef} muted playsInline preload="auto"
               aria-hidden="true" tabIndex={-1} disablePictureInPicture></video>
        <canvas ref={canvasRef} role="img"
                aria-label="Points of the 3D model of a citrus orchard in California, a flight along one lane of the model with three questions answered and highlighted, and the robot's photograph of the same view"></canvas>
        <div className="pf__tag pf__tag--tree" ref={treeTagRef} aria-hidden="true">
          <span className="pf__mark"></span><span className="pf__line"></span><span className="pf__label mono">Tree</span>
        </div>
        <div className="pf__tag pf__tag--row" ref={rowTagRef} aria-hidden="true">
          <span className="pf__mark"></span><span className="pf__line"></span><span className="pf__label mono">Row</span>
        </div>
        <span className="pf__chip pf__chip--photo mono" ref={chipPhotoRef} aria-hidden="true">Photograph</span>
        <span className="pf__chip pf__chip--model mono" ref={chipModelRef} aria-hidden="true">3D model</span>
        <div className="pfq" ref={cardRef} aria-hidden="true">
          <span className="pfq__lang mono" ref={cardLangRef}></span>
          <p className="pfq__q"><span ref={cardTypedRef}></span><span className="pfq__rest" ref={cardRestRef}></span></p>
          <span className="pfq__ans mono" ref={cardAnsRef}></span>
        </div>
      </div>
    </figure>
  );
}

window.PointField = PointField;
