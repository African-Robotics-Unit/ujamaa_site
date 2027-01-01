// Hero fly-through of the 3D model of a citrus orchard in California (CitrusFarm dataset, UC Riverside), drawn through
// one pinhole camera. The model is made of soft, coloured, oriented ellipsoids, and the page draws each of them as the
// ellipse it projects to on a WebGL2 canvas (the drawing section below). The loop:
//   orbit      8 s       the camera circles the orchard at 3.75 degrees per second; one tree is tinted gold and the
//                        rest of its row brighter than the other rows. A graph over the model joins each tree to its
//                        row and each row to the orchard, on three height layers, and builds up from the trees (the
//                        graph section below); mono tags TREE, ROW and ORCHARD sit on the gold path of the graph. The
//                        orbit opens on the points of the model drawn as dots, and from 1.3 s the model's ellipses
//                        build up on top of the dots from coarse to fine (the build-up section below). The graph
//                        builds from 0.5 s and is complete at 6.2 s, and all its levels hold together until the
//                        fly-in at 8 s
//   fly-in     3.5 s     the camera flies down a smooth path into the lane and ends at the pose of the first trained
//                        camera of the run; on the way it looks at a point that slides from the orbit look point to
//                        8 units ahead of that camera, and over the last 0.6 s it turns onto that camera's rotation.
//                        The build-up completes at 7 s of the orbit, 1 s before the fly-in
//   render    26.125 s   the model cross-fades in 0.8 s into assets/citrus-fly.mp4, which starts at its first frame and
//                        plays to its end; while the model shows it follows the pose of the run frame on screen
//     run     22 s       the model seen from the robot's path. The video holds three trained views for 3.5 s each. At
//                        each hold a question card asks for a tree or a row, the view cross-fades to the same view
//                        with the answer highlighted, and the card adds the answer label (PF_QUESTIONS)
//     tail     4.125 s   the video stays at the last trained view of the run, and a vertical line wipes from left to
//                        right from the model's view to the robot camera's photograph of the same view; the line
//                        rests 1 s in the middle and leaves at the right edge (PF_TAIL). Two mono chips name the two
//                        sides, PHOTOGRAPH at the bottom left and 3D MODEL at the bottom right, and each one shows
//                        only while the line is clear of it
//   back       0.8 s     the model cross-fades back in over the photograph, at the pose of the same camera
//   fly-out    6 s       the camera backs up the lane, rises and swings out to the orbit, its look point sliding back
//                        to the orbit look point. From 0.55 s the build-up runs in reverse, finest elements first, and
//                        the dots return; the graph comes back at 3.05 s and leaves in reverse from 3.85 s to 5.75 s,
//                        so the loop ends on the dots with no graph at the orbit pose where it starts
// One loop lasts 44.425 s, and every loop sweeps the same 30-degree orbit arc on the side of the orchard where the run
// starts. If the video cannot play when a fly-in is due, the orbit carries on and the fly-in is tried again every
// PF_WAIT s, from the orbit pose of that moment.
// Each view of the model in the video is a render at a trained camera, and the tail ends on the photograph that the
// last of those cameras took. The video loads 0.8 s into the first orbit. The loop pauses off screen and in a hidden
// tab, and runs at 24 fps under 760 px and 30 fps above.
//
// Drawing. assets/citrus_a_model.bin holds 300,000 elements of the model, 32 bytes each, in an order that serves the
// phone budget and the progressive download: its first 100,000 elements fill the views at the first and last run
// cameras. Each element is a normal density in 3D with its own colour and opacity. The ellipses go on a WebGL2 canvas
// above the 2D canvas (pfGaussInit below): the vertex shader projects each element's 3D covariance through the page
// camera to a 2D covariance in device pixels and covers 3 sigma of it with a quad, the fragment shader writes the
// element's colour with alpha a exp(-0.5 d^T S^-1 d), and the quads blend back to front in an order that a worker sorts
// by view depth each time the camera has moved 0.05 units or turned 0.4 degrees. The page first fetches the first
// 100,000 elements at every width (PF_SMALL_G, one Range request for the first 3.2 MB). Under 760 px it draws them on a
// canvas at up to 1.5 device px per CSS px. Above 760 px it draws at up to 2, starts on the first 100,000, then fetches
// the rest of the file (a Range request from byte 3,200,000) and on its arrival builds the drawing object again on the
// joined 300,000, with the membership bits computed again. A server that answers the first request with the whole file
// (status 200) gives all 300,000 at once, and a 200 answer to the second request is used as the whole file. The far
// fade, the near fade (PF_NEAR to PF_NEAR_FULL) and the PF_Z_MAX cut apply to the ellipses as they apply to the points,
// and the orbit dims the far side of the orchard by up to PF_G_DEPTH. The gold tree and its row come from the points
// file (pfAnalyse), and each element takes the membership of its centre by the same rule (pfMember): in the orbit the
// tree's elements mix toward gold and its row's elements are brightened by PF_G_ROW, the other rows take alpha 0.72,
// and the tint goes as the camera reaches the lane. At the end of the fly-in the camera and the lens equal the first
// run camera and the video lens, the tint and the depth dimming are gone and the far fade (radii 16 and 30 around a
// point 8 units ahead) keeps the lane and its two rows in view, so the ellipses meet the first video frame. The
// row-axis dots are elements of the drawn set too, at the front of it (scale PF_AXIS_S, warm white, membership bit 8,
// alpha times the axis multiplier, outside the build-up), so the depth sort hides them behind the canopies; they sort
// as if they sat PF_AXIS_BIAS * min(1, d / 40) units nearer the camera at view depth d (pfgSort), which keeps the
// ground elements around them from covering them and leaves the canopies in front covering them. The 2D
// canvas under the ellipses carries the dots of the points file; the tags, the card and the chips are DOM elements.
//
// Build-up. On load each element of the model takes a rank from 0 to 1 in order of its footprint (largest scale times
// the middle scale, descending; ties by opacity), which the shader reads from a rank texture; the file order plays no
// part in it. The build state U rises from 0 to 1 over orbit time PF_B_ON to PF_B_FULL (counted on through the fly-in),
// stays 1 through the render leg and falls from 1 to 0 over fly-out time PF_B_OFF0 to PF_B_OFF1. The share of elements
// shown follows U^PF_B_POW: an element of rank r is due at U = r^(1 / PF_B_POW) (scaled so the last element finishes as
// U reaches 1), and over the next PF_B_EL s of the build it fades in and grows from 30 % to full size, both by the
// smooth step; in the reverse it fades and shrinks over the same span of U. The dots of the points file fade by the
// smooth step of U, so they are gone when the detail is complete. The gold tree and its row keep their tint as their
// elements appear. Final values: PF_B_ON 1.3 s, PF_B_FULL 7 s, PF_B_OFF0 0.55 s, PF_B_OFF1 6 s, PF_B_EL 0.3 s,
// PF_B_POW 1.5. The orbit then shows the dots alone to 1.3 s, the largest soft elements from 1.6 s, the trees, rows
// and lanes as coarse shapes at 2.8 s (U 0.26, 13 % of the elements), most of the model at 4 s (U 0.47, 33 %) and the
// finest elements filling in until 7 s, 1 s before the fly-in. The fly-out keeps the full model for its first 0.55 s,
// thins from the finest elements on the way up and ends on the dots at the orbit pose, which the next loop opens on.
// Elements that arrive after their turn fade in over PF_G_IN s from their arrival,
// for the first request and the second alike, and elements not yet due stay hidden until their turn. While the build
// shows part of the model, the elements of the second request take their place among the first request's elements by
// footprint and the first request's ranks stay as they are; the ranks over the joined set replace them at the next
// moment the build shows all of the model or none of it, so the switch changes nothing on screen. Phones build over
// their first 100,000 elements on the same clock.
//
// Graph. assets/citrus_a_graph.json (4 kB) holds the Citrus A plant records in the frame of the points file: rows
// [{id, trees}] and trees [{id, row, x, y, z}], each tree's centre on the ground and its canopy top (95th percentile of
// the points within 1.5 units of the centre). The trees within PF_GRAPH_R of the orbit centre join the graph (25 trees
// in 5 rows), and pfGraphBuild places three layers: a node above each tree at height PF_GZ_TREE (4.0; the tallest canopy
// top is 3.32) with a faint dotted drop line to its canopy top, a node above the middle of each row PF_GZ_ROW (4.0)
// higher, joined to its tree nodes, and one orchard node PF_GZ_ORCH (3.5) higher again above the mean of the row
// nodes, joined to every row node. The gold path runs from the orchard node to the row node of the gold tree's row and
// on to the node of the record tree nearest the gold tree of pfAnalyse (tree 163 of row 20, 0.5 units from it). The
// graph draws on a third canvas above the ellipses with the view's projection: warm white (243, 241, 234) dotted
// edges 1.3 px wide (1.1 under 760 px), nodes of radius 2.3, 3.3 and 4.2 px (1.9, 2.7 and 3.4) with a dark rim, the
// gold path in gold (254, 178, 79) 1.8 px wide (1.5) on top, and alpha falling by up to 0.45 from the near to the far
// side of the orbit disc. The canopies sit below the tree layer, so nothing in the model covers the graph. Build-up:
// the tree nodes and their drop lines from orbit time 0.5 s, the row nodes and their edges from 2.4 s, the orchard node
// and its edges from 4.3 s and the gold path from 5.6 s, each over PF_GT_IN (0.6 s), so the whole graph holds from
// 6.2 s to the fly-in at 8 s; the fly-in fades the graph over its first 0.4 s with the tags. The orbit lens leaves
// room above the orchard for the layers: its focal length is PF_ORBIT_ZOOM (0.75) of the size that fits PF_R_OUT in
// the box and its principal point sits at PF_ORBIT_OY (0.6) of the box height; the camera path is unchanged. The
// tags stand to the right of their nodes on short level leaders, each from the moment its level is half in.
//
// Fallbacks. The points file (360 kB) arrives first and the loop starts with the points drawn as dots on the 2D canvas:
// warm white by alpha level, the gold tree, its row brighter, under 760 px the first 15,000 points, and the row-axis
// dots, with the graph above them. The page starts a throwaway WebGL2 context before it asks for the ellipse file, and keeps the dots for the page
// view, with the file never fetched, when that context fails. The dots also stay for the page view when the shaders
// fail, when the first request for the ellipse file fails twice or has not arrived 8 s after the page asked for it
// (PF_G_WAIT; the second request has no time limit and a failed one leaves the first 100,000 in use), and under reduced
// motion; while a WebGL context is lost the dots and the 2D row-axis dots come back. The graph draws over the dots as it
// draws over the ellipses. Under reduced motion the page draws one still frame of the orbit as dots with the full graph
// and the three tags, the video and the ellipse file stay unloaded and no card or chip shows.
// If the points file fails twice, or has not arrived after 8 s, the box shows the first frame of the run
// (assets/citrus-fly-first.jpg, class pf--still).
// Debug hook: ?pf_t=<seconds> freezes the loop at that time, with the video seeked to the same moment, the card and
// chips in their state at that moment and the build-up at its state of that moment; it waits for the ellipse file with
// no time limit, draws the frame again when each request arrives and uses the ranks over the whole set. It works with
// headless Chrome --virtual-time-budget screenshots and with servers that lack Range requests. The box carries
// data-pf-phase, data-pf-frame (run frame), data-pf-card, data-pf-tail (tail phase and line column), data-pf-chips,
// data-pf-draw (ellipses and their count, or points), data-pf-build (the build state U) and data-pf-graph (the graph:
// trees, rows, gold tree and its row) for checks.
//
// assets/citrus_a_points.bin: one JSON header line (n, scale, axes "x across rows, y along rows, z up"), then
// n x 3 int16 xyz (value / 32767 x scale, z >= 0), then n x 3 uint8 rgb. The ground points gather in lanes between the
// tree columns, and the lanes run along y. The file is centred on the trained area of the model, in a right-handed
// frame (det +1) shared with the cameras below and with the ellipse file.

const PF_SMALL_W = 760;
const PF_SMALL_N = 15000;
const PF_OMEGA = 2 * Math.PI / 96;   // orbit rate in rad/s: one turn in 96 s, so the 8 s orbit sweeps 30 degrees
const PF_PITCH = 0.3;                // the orbit camera looks down about 17 degrees
const PF_DIST = 60;                  // orbit camera distance in model units
const PF_LOOK_Z = 1.2;               // the orbit camera looks at this height above the orbit centre
const PF_R_IN = 15, PF_R_OUT = 22;   // in the orbit, points fade out between these distances from the orbit centre
const PF_T_ORBIT = 8, PF_T_FLY_IN = 3.5, PF_T_FLY_OUT = 6, PF_T_XF = 0.8;   // seconds: orbit leg, flights, each cross-fade
const PF_T_TURN = 0.6;               // seconds at the run end of each flight in which the camera turns onto the run rotation
const PF_AHEAD = 8;                  // the run look point and the far-fade centre sit this far ahead of the run camera
const PF_T_LOAD = 0.8;               // the video loads this far into the first orbit
const PF_WAIT = 0.5;                 // seconds between fly-in tries while the video is not ready
const PF_STALL = 1.5;                // seconds without video progress in the render leg before the points take over
const PF_NEAR = 0.3;                 // points nearer the camera than this are skipped; they fade in up to PF_NEAR_FULL
const PF_NEAR_FULL = 1.6;
const PF_Z_MAX = 4.5;                // two thin columns of points up to 12.5 high at the west edge stay out of the drawing
const PF_VIDEO = 'assets/citrus-fly.mp4';
const PF_GAUSS = 'assets/citrus_a_model.bin';   // the ellipse file (the drawing section of the header)
const PF_SMALL_G = 100000;           // the first request asks for the first 100,000 ellipses; phones keep them
const PF_G_WAIT = 8;                 // seconds the page waits for the first request before it keeps the dots
const PF_G_IN = 0.6;                 // seconds over which elements that arrive after their turn fade in
const PF_B_ON = 1.3, PF_B_FULL = 7;       // orbit seconds (counted on through the fly-in) of the build-up
const PF_B_OFF0 = 0.55, PF_B_OFF1 = 6;    // fly-out seconds of the reverse build-up
const PF_B_EL = 0.3;                 // seconds over which each element fades in and grows from 30 % to full size
const PF_B_POW = 1.5;                // the share of elements shown at build state U is U^PF_B_POW
const PF_AXIS_S = 0.03;              // scale of the row-axis elements in model units
const PF_AXIS_BIAS = 1;              // row-axis sort bias: full from depth 40 on, times d / 40 nearer (pfgSort)
const PF_G_DEPTH = 0.35;             // the orbit dims the far side of the orchard by up to this share of ellipse alpha
const PF_G_ROW = 1.2;                // the orbit brightens the colour of the gold tree's row by this factor
const PF_TREE_R = 2.5;               // the gold tree: points and ellipses within this ground distance of its centre
const PF_ROW_HALF = 2.6;             // its row: canopy within this distance across the rows (x) of the tree centre
// the graph over the orbit (the graph section of the header)
const PF_GRAPH = 'assets/citrus_a_graph.json';
const PF_GRAPH_R = 18.5;             // trees within this ground distance of the orbit centre join the graph
const PF_GZ_TREE = 4.0;              // height of the tree layer; the tallest canopy top in the file is 3.32
const PF_GZ_ROW = 4.0;               // the row layer sits this far above the tree layer
const PF_GZ_ORCH = 3.5;              // the orchard node sits this far above the row layer
const PF_ORBIT_ZOOM = 0.75;          // the orbit lens: this share of the focal length that fits PF_R_OUT in the box
const PF_ORBIT_OY = 0.6;             // the orbit principal point: this share of the box height from the top
const PF_GT = [0.5, 2.4, 4.3, 5.6];  // orbit seconds at which the tree nodes, the rows, the orchard and the gold path start
const PF_GT_IN = 0.6;                // seconds over which each level of the graph appears
const PF_GT_FLY = 0.4;               // fly-in seconds over which the graph fades, with the tags
const PF_GT_BACK0 = 3.05, PF_GT_BACK1 = 3.75; // fly-out seconds over which the full graph comes back, once its nodes are in the box
const PF_GT_OUT0 = 3.85, PF_GT_OUT1 = 5.75;   // fly-out seconds over which the graph leaves, gold path first

// The run: renders of the model at trained views along the lane between the tree rows at x = 6.1 and x = 12.6,
// in assets/citrus-fly.mp4 (1280 x 720, 24 fps; PF_VSEG and PF_TAIL below map each video frame to its run frame) and
// assets/citrus-fly-first.jpg (run frame 0). Each frame is [Cx, Cy, Cz, qw, qx, qy, qz]: the camera centre in the frame
// of citrus_a_points.bin and the unit quaternion of the rotation whose columns are the camera +x (right), +y (down) and
// +z (forward) axes in that frame, written from the camera record beside the assets (largest rotation error after
// rounding 0.0009 degrees). Intrinsics are in video pixels: u = fx X / Z + cx, v = fy Y / Z + cy. rate is the robot's
// pace in run frames per second, which the video keeps outside the holds.
const PF_RUN = {
  w: 1280, h: 720, fx: 529.4047, fy: 529.6521, cx: 647.1984, cy: 354.6428, rate: 8,
  frames: [
    [8.885, 12.771, 0.362, 0.09150, -0.09610, 0.68790, -0.71357],
    [8.955, 12.509, 0.344, 0.08721, -0.10365, 0.70720, -0.69392],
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
    [9.138, 5.475, 0.275, -0.04471, 0.02481, 0.69861, -0.71367],
    [9.110, 5.222, 0.276, -0.04574, 0.02365, 0.69980, -0.71248],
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
    [8.522, -0.270, 0.262, -0.01792, 0.01529, 0.70126, -0.71252],
    [8.510, -0.517, 0.261, -0.01357, 0.01131, 0.70608, -0.70791],
    [8.514, -0.748, 0.263, 0.00109, -0.00354, 0.69663, -0.71742],
    [8.546, -1.227, 0.264, 0.04094, -0.03461, 0.69718, -0.71488],
    [8.579, -1.474, 0.270, 0.05588, -0.04730, 0.69568, -0.71461],
    [8.617, -1.719, 0.261, 0.06404, -0.05267, 0.70101, -0.70832],
    [8.655, -1.979, 0.264, 0.05058, -0.05540, 0.70765, -0.70257],
    [8.675, -2.212, 0.266, 0.03577, -0.04359, 0.69030, -0.72132],
    [8.701, -2.480, 0.254, 0.02603, -0.03846, 0.71249, -0.70014],
    [8.776, -2.894, 0.308, 0.03662, -0.02887, 0.70264, -0.71002],
    [8.794, -3.152, 0.312, 0.02925, -0.02524, 0.70325, -0.70989],
    [8.801, -3.409, 0.308, 0.01609, -0.01413, 0.70222, -0.71164],
    [8.807, -3.660, 0.307, 0.01301, -0.01032, 0.70684, -0.70718],
    [8.814, -3.892, 0.311, 0.01370, -0.01197, 0.69690, -0.71694],
    [8.821, -4.157, 0.303, 0.01277, -0.01263, 0.70777, -0.70622],
    [8.825, -4.401, 0.307, 0.01253, -0.01059, 0.69920, -0.71473],
    [8.830, -4.658, 0.300, 0.01401, -0.01034, 0.70967, -0.70432],
    [8.837, -4.901, 0.303, 0.01249, -0.01073, 0.69872, -0.71521],
    [8.853, -5.408, 0.301, 0.01332, -0.01455, 0.70158, -0.71232],
    [8.859, -5.661, 0.294, 0.01337, -0.01412, 0.70348, -0.71045],
    [8.865, -5.914, 0.298, 0.01368, -0.01430, 0.70349, -0.71043],
    [8.869, -6.168, 0.293, 0.01482, -0.01241, 0.70418, -0.70976],
    [8.876, -6.420, 0.293, 0.01566, -0.01126, 0.70362, -0.71032],
    [8.882, -6.677, 0.288, 0.01551, -0.01069, 0.70486, -0.70910],
    [8.890, -6.932, 0.283, 0.01351, -0.01226, 0.70651, -0.70747],
    [8.896, -7.185, 0.282, 0.01389, -0.01227, 0.70634, -0.70763],
    [8.906, -7.438, 0.274, 0.01378, -0.01427, 0.70950, -0.70443],
    [8.921, -7.946, 0.265, 0.01122, -0.01539, 0.70937, -0.70458],
    [8.926, -8.193, 0.269, 0.01464, -0.01404, 0.70229, -0.71160],
    [8.932, -8.451, 0.263, 0.01325, -0.01277, 0.70476, -0.70921],
    [8.937, -8.699, 0.267, 0.00861, -0.00965, 0.70008, -0.71395],
    [8.931, -8.965, 0.261, 0.00410, 0.00035, 0.70837, -0.70583],
    [8.924, -9.214, 0.260, 0.00056, 0.00620, 0.70394, -0.71023],
    [8.916, -9.468, 0.261, -0.00030, 0.00881, 0.70142, -0.71270],
    [8.908, -9.722, 0.259, 0.00255, 0.00893, 0.70207, -0.71205],
    [8.902, -9.973, 0.264, 0.00449, 0.01223, 0.69909, -0.71491],
    [8.876, -10.600, 0.259, -0.00304, 0.01475, 0.69252, -0.72124],
    [8.856, -10.992, 0.246, -0.00368, 0.01851, 0.70649, -0.70747],
    [8.847, -11.232, 0.245, -0.00700, 0.01570, 0.70002, -0.71392],
    [8.827, -11.608, 0.251, -0.00473, 0.01810, 0.69849, -0.71538],
    [8.813, -11.864, 0.243, -0.00155, 0.02237, 0.70811, -0.70575],
    [8.800, -12.111, 0.251, -0.00534, 0.02206, 0.69898, -0.71478],
    [8.785, -12.366, 0.237, -0.00580, 0.02260, 0.70742, -0.70641],
    [8.771, -12.620, 0.239, -0.00766, 0.02109, 0.70728, -0.70658],
    [8.754, -12.865, 0.246, -0.00929, 0.02332, 0.69373, -0.71980],
    [8.723, -13.367, 0.250, -0.00947, 0.02496, 0.69330, -0.72016],
    [8.705, -13.628, 0.245, -0.00938, 0.02533, 0.70454, -0.70915],
    [8.689, -13.874, 0.249, -0.01415, 0.02378, 0.69604, -0.71747],
    [8.673, -14.136, 0.242, -0.01273, 0.02423, 0.70698, -0.70670],
    [8.658, -14.381, 0.250, -0.01301, 0.02347, 0.69483, -0.71868],
    [8.642, -14.639, 0.245, -0.00986, 0.02254, 0.70214, -0.71161],
    [8.627, -14.882, 0.253, -0.01144, 0.02034, 0.69473, -0.71890],
    [8.612, -15.147, 0.240, -0.00974, 0.01929, 0.71023, -0.70364],
  ],
};
const PF_N_FRAMES = PF_RUN.frames.length;

// The video runs at 24 fps. PF_VSEG lists [first run frame, last run frame, video frames each]: every run frame shows
// for 3 video frames (the robot's pace of 8 run frames a second), and each of the three hold frames for 84 (3.5 s).
// The tail follows at the last run frame. The tables match the frame map in the record citrus-fly-map.json beside the
// assets, which never ships.
const PF_VFPS = 24;
const PF_VSEG = [[0, 7, 3], [8, 8, 84], [9, 28, 3], [29, 29, 84], [30, 40, 3], [41, 41, 84], [42, 94, 3]];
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
const PF_V_TAIL = PF_VMAP.length;                                              // 528: the first video frame of the tail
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
const PF_N_VIDEO = PF_VMAP.length;                                             // 627 video frames
const PF_T_VIDEO = PF_N_VIDEO / PF_VFPS;                                       // 26.125 s
const PF_T_IN = PF_T_ORBIT + PF_T_FLY_IN;                                      // 11.5 s: the render starts
const PF_T_BACK = PF_T_IN + PF_T_VIDEO;                                        // 37.625 s: the cross-fade back starts
const PF_T_OUT = PF_T_BACK + PF_T_XF;                                          // 38.425 s: the fly-out starts
const PF_PERIOD = PF_T_OUT + PF_T_FLY_OUT;                                     // 44.425 s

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
// Membership by position, shared by the points and the ellipses, for a tree centred at (tx, ty): bit 1 the tree
// (within PF_TREE_R on the ground, z above 0.12), bit 2 its row and bit 4 the other rows (canopy from z 0.15, split at
// PF_ROW_HALF across the rows); nothing at or above PF_Z_MAX
function pfMember(x, y, z, tx, ty) {
  if (z >= PF_Z_MAX) return 0;
  const ex = x - tx, ey = y - ty;
  let m = ex * ex + ey * ey < PF_TREE_R * PF_TREE_R && z > 0.12 ? 1 : 0;
  if (z >= 0.15) m |= Math.abs(ex) < PF_ROW_HALF ? 2 : 4;
  return m;
}

function pfAnalyse(P, laneX) {
  const canopy = [];
  for (let i = 0; i < P.n; i++) if (P.z[i] > 0.6 && P.z[i] < PF_Z_MAX) canopy.push(i);
  const cx = pfMedian(canopy.map(i => P.x[i])), cy = pfMedian(canopy.map(i => P.y[i]));
  const [tx, ty] = pfMeanShift(P, canopy, cx, cy, 3.0);
  const half = PF_ROW_HALF;
  const strip = canopy.filter(i => Math.abs(P.x[i] - tx) < half);
  let ymin = Infinity, ymax = -Infinity;
  strip.forEach(i => { if (P.y[i] < ymin) ymin = P.y[i]; if (P.y[i] > ymax) ymax = P.y[i]; });
  const dir = (ymax - ty) > (ty - ymin) ? 1 : -1;
  const [rx, ry] = pfMeanShift(P, strip, tx, ty + dir * 13, 3.0);
  const tree = new Uint8Array(P.n), other = new Uint8Array(P.n), base = new Float32Array(P.n), lane = new Float32Array(P.n);
  for (let i = 0; i < P.n; i++) {
    const a = P.z[i] >= PF_Z_MAX ? 0 : P.z[i] < 0.15 ? 0.32 : 0.62 + 0.38 * Math.min(1, P.z[i] / 3.0);
    const m = pfMember(P.x[i], P.y[i], P.z[i], tx, ty);
    tree[i] = m & 1;
    other[i] = m & 4 ? 1 : 0;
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
    cx, cy, tx, ty, tree, other, base, lane, axisX: ax, axisY: ay,
    treeAnchor: [tx, ty, pfTopZ(P, tx, ty, 2.5) + 0.15],
    rowAnchor: rowAt,
  };
}

// ---- the graph (the graph section of the header) ----------------------------------------------------------------------
// The trees of the graph file within PF_GRAPH_R of the orbit centre, each with its node on the tree layer above its
// centre and its canopy top; one node per row above the middle of the row's trees in the graph, on the row layer; the
// orchard node above the mean of the row nodes, on the top layer; and the gold path, from the orchard node to the row
// node of the gold tree's row and the node of the record tree nearest the gold tree (pfAnalyse)
function pfGraphBuild(data, A) {
  const zt = PF_GZ_TREE, zr = zt + PF_GZ_ROW, zo = zr + PF_GZ_ORCH;
  const byRow = new Map();
  (data.trees || []).forEach(t => {
    if (Math.hypot(t.x - A.cx, t.y - A.cy) >= PF_GRAPH_R) return;
    if (!byRow.has(t.row)) byRow.set(t.row, []);
    byRow.get(t.row).push(t);
  });
  if (!byRow.size) return null;
  const rows = [];
  let gold = null, gd = Infinity;
  byRow.forEach((ts, id) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    ts.forEach(t => { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); y0 = Math.min(y0, t.y); y1 = Math.max(y1, t.y); });
    const row = { id, p: [(x0 + x1) / 2, (y0 + y1) / 2, zr], trees: ts.map(t => ({ id: t.id, p: [t.x, t.y, zt], top: [t.x, t.y, t.z] })) };
    row.trees.forEach(t => {
      const d = Math.hypot(t.p[0] - A.tx, t.p[1] - A.ty);
      if (d < gd) { gd = d; gold = { row, tree: t }; }
    });
    rows.push(row);
  });
  const orch = [rows.reduce((s, r) => s + r.p[0], 0) / rows.length, rows.reduce((s, r) => s + r.p[1], 0) / rows.length, zo];
  const n = rows.reduce((s, r) => s + r.trees.length, 0);
  return { rows, orch, gold: gd < 1.5 ? gold : null, n };
}

// ---- the build-up order (the build-up section of the header) ------------------------------------------------------
// The coarse-to-fine key of each of the first count elements of an ellipse-file buffer: the footprint (largest scale
// times the middle scale) as float32 bits with the 9 lowest mantissa bits dropped, times 256, plus the opacity byte.
// A larger key comes earlier. Keys stay below 2^31, so a key times 2^20 plus an index is an exact double.
const pfKeyF = new Float32Array(1), pfKeyU = new Uint32Array(pfKeyF.buffer);
function pfFootKeys(buf, count) {
  const f = new Float32Array(buf, 0, count * 8), u8 = new Uint8Array(buf, 0, count * 32), keys = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const a = f[8 * i + 3], b = f[8 * i + 4], c = f[8 * i + 5];
    let hi = a > b ? a : b, mid = a > b ? b : a;
    if (c > hi) { mid = hi; hi = c; } else if (c > mid) mid = c;
    pfKeyF[0] = hi * mid;
    keys[i] = (pfKeyU[0] >>> 9) * 256 + u8[32 * i + 27];
  }
  return keys;
}
// Ranks from 0 (the first to appear) to 1 (the last) in descending key order; equal keys go by index
function pfRanks(keys) {
  const n = keys.length, comb = new Float64Array(n), r = new Float32Array(n), d = Math.max(1, n - 1);
  for (let i = 0; i < n; i++) comb[i] = keys[i] * 1048576 + (1048575 - i);
  comb.sort();
  for (let j = 0; j < n; j++) r[1048575 - (comb[n - 1 - j] % 1048576)] = j / d;
  return r;
}
// Ranks for new keys among a reference set whose ranks stay as they are: the share of the reference keys above each
// new key. ref holds the reference keys in ascending order.
function pfSlot(keys, ref) {
  const m = ref.length, d = Math.max(1, m - 1), r = new Float32Array(keys.length);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    let lo = 0, hi = m;
    while (lo < hi) { const md = (lo + hi) >> 1; if (ref[md] <= k) lo = md + 1; else hi = md; }
    r[i] = Math.min(1, (m - lo) / d);
  }
  return r;
}
// True when this browser starts a WebGL2 context; the throwaway context is released at once
function pfHasGL2() {
  if (typeof WebGL2RenderingContext === 'undefined' || typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch (e) { return false; }
}

// ---- the ellipses: WebGL2 drawing of the model (the drawing section of the header) -----------------------------------
// The ellipse file: 32 bytes per element, little-endian, in the export's order (the drawing section of the header):
//   float32 x, y, z        centre in the frame of citrus_a_points.bin (the PF_RUN frame)
//   float32 sx, sy, sz     linear scales along the element's own axes
//   uint8 r, g, b, a       colour and opacity
//   uint8 qw, qx, qy, qz   unit quaternion of the element's rotation, each component stored as round(q * 128 + 128)
// Each element is a normal density in 3D with covariance M diag(sx^2, sy^2, sz^2) M^T, where M is the rotation matrix
// of its quaternion; the covariance is computed once at load, in float32. The camera is the PointField pinhole: cam.C
// the centre, cam.R the 9 numbers of a PointField rotation, and cam.fx, cam.fy, cam.ox, cam.oy the lens in CSS px of the
// box, the values draw() derives from its lens blend. The worker code is plain ES5, so the page's Babel leaves it as it
// is and the worker can be built from the functions' source.
//   pfGaussInit(canvas, arrayBuffer, opts) -> the drawing object, or null when WebGL2 is missing, the buffer holds no
//     element or the shaders fail. The canvas must carry no other context. opts (all optional): maxN (keep the first
//     maxN elements), sortMove (re-sort after the camera moves this far, default 0.05), sortTurnDeg (re-sort after the
//     forward axis turns this far, default 0.4), maxPx (largest quad half-size in device px, default 1024), preserve
//     (preserveDrawingBuffer, default false), worker (false sorts on the main thread; default true), rank (a
//     Float32Array of one build-up rank per element, 0..1), front { n, bias } (the first n elements sort as if they sat
//     bias units nearer the camera)
//   obj.n, obj.pos             the number of elements held, and their centres (Float32Array, x y z interleaved)
//   obj.draw(cam, params)      draws the first params.n elements and returns true when it drew. params (all optional):
//       n; alpha (global alpha); fade { cx, cy, rIn, rOut } (alpha falls from 1 at ground distance rIn from (cx, cy) to
//       0 at rOut by the PointField smooth step); near, nearFull (elements nearer than near are skipped, alpha full
//       from nearFull; defaults 0.3 and 1.6); zMax (elements at or above it are skipped; default 4.5); depth
//       { d0, span, k } (alpha times 1 - k t, t = (Z - d0) / span in 0..1); band { x, r0, r1, floor, w } (alpha times
//       1 within r0 of x, floor from r1, blended in by w); ground { z, alpha }; hl { mask, treeBox, rowBox, otherZ,
//       gold, goldMix, goldAlpha, rowGain, otherAlpha } (bits per element 1 the gold tree, 2 its row, 4 the other rows,
//       from mask, a Uint8Array of n bytes, or from the boxes; tree elements mix toward gold by goldMix with alpha
//       raised toward goldAlpha, row elements take colour times rowGain, other-row elements alpha times otherAlpha;
//       bit 8 marks a row-axis element, whose alpha is times axisAlpha and which stays outside the build-up); build
//       { u, pow, span } (the build-up: an element of rank r is due at u = r^(1 / pow) (1 - span), and alpha and size
//       follow p = smooth step of (u - due) / span, alpha times p, size times 0.3 + 0.7 p); arrive { n1, a1, a2 }
//       (alpha times a1 for elements below index n1 and for the row-axis elements, times a2 for the rest); clear (false
//       keeps the previous frame)
//   obj.setRank(rank)          replaces the build-up ranks (a Float32Array of n)
//   obj.resize(w, h, dpr), obj.dispose(), obj.stats { sorts, sortMs, sortedN, lastDrawMs }

// Depth sort: keys run from the farthest element (0) to the nearest (65535). The first kb elements (the row-axis dots)
// sort as if they sat bias * min(1, d / 40) units nearer the camera, d being their depth: the full bias at 40 units
// and beyond, falling linearly to 0 at the camera, so the axis dots hide behind near canopies during the fly-in.
// Plain ES5, shared with the worker.
function pfgSort(pos, n, C, f, out, counts, dep, kb, bias) {
  var i, d, lo = Infinity, hi = -Infinity;
  var c0 = C[0], c1 = C[1], c2 = C[2], f0 = f[0], f1 = f[1], f2 = f[2];
  for (i = 0; i < n; i++) {
    d = f0 * (pos[3 * i] - c0) + f1 * (pos[3 * i + 1] - c1) + f2 * (pos[3 * i + 2] - c2);
    if (i < kb) d -= bias * Math.min(1, d / 40);
    dep[i] = d;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  var k, sc = hi > lo ? 65535 / (hi - lo) : 0;
  for (k = 0; k < 65536; k++) counts[k] = 0;
  for (i = 0; i < n; i++) { k = ((hi - dep[i]) * sc) | 0; dep[i] = k; counts[k]++; }
  var run = 0, c;
  for (k = 0; k < 65536; k++) { c = counts[k]; counts[k] = run; run += c; }
  for (i = 0; i < n; i++) { k = dep[i]; out[counts[k]++] = i; }
  return n;
}

// The worker body: it keeps the centres and answers each request with the order, transferred back
function pfgSortWorker(scope) {
  var pos = null, counts = new Uint32Array(65536), dep = null, kb = 0, bias = 0;
  scope.onmessage = function (ev) {
    var m = ev.data;
    if (m.pos) { pos = m.pos; dep = new Float32Array(pos.length / 3); kb = m.kb || 0; bias = m.bias || 0; return; }
    var t0 = Date.now();
    var out = m.out && m.out.length === m.n ? m.out : new Uint32Array(m.n);
    pfgSort(pos, m.n, m.C, m.f, out, counts, dep, kb, bias);
    scope.postMessage({ id: m.id, n: m.n, C: m.C, f: m.f, out: out, ms: Date.now() - t0 }, [out.buffer]);
  };
}

// The file into GPU arrays: A holds x, y, z (float bits) and rgba (one texel per element, 1024 per row);
// B holds the covariance c00, c01, c02, c11 | c12, c22, 0, 0 (two texels per element, 2048 per row)
function pfgParse(buf, maxN) {
  var n = Math.floor(buf.byteLength / 32);
  if (maxN > 0 && maxN < n) n = maxN;
  var rows = Math.max(1, Math.ceil(n / 1024));
  var f = new Float32Array(buf, 0, n * 8), u8 = new Uint8Array(buf, 0, n * 32);
  var A = new Uint32Array(rows * 1024 * 4), Af = new Float32Array(A.buffer);
  var B = new Float32Array(rows * 2048 * 4), pos = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) {
    var x = f[8 * i], y = f[8 * i + 1], z = f[8 * i + 2];
    var s0 = f[8 * i + 3], s1 = f[8 * i + 4], s2 = f[8 * i + 5], o = 32 * i;
    Af[4 * i] = x; Af[4 * i + 1] = y; Af[4 * i + 2] = z;
    A[4 * i + 3] = (u8[o + 24] | (u8[o + 25] << 8) | (u8[o + 26] << 16) | (u8[o + 27] << 24)) >>> 0;
    pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = z;
    var qw = (u8[o + 28] - 128) / 128, qx = (u8[o + 29] - 128) / 128, qy = (u8[o + 30] - 128) / 128, qz = (u8[o + 31] - 128) / 128;
    var ql = Math.sqrt(qw * qw + qx * qx + qy * qy + qz * qz);
    if (ql < 1e-6) { qw = 1; qx = qy = qz = 0; } else { qw /= ql; qx /= ql; qy /= ql; qz /= ql; }
    // M, row-major: column j is the element's axis j in the points frame
    var m00 = 1 - 2 * (qy * qy + qz * qz), m01 = 2 * (qx * qy - qw * qz), m02 = 2 * (qx * qz + qw * qy);
    var m10 = 2 * (qx * qy + qw * qz), m11 = 1 - 2 * (qx * qx + qz * qz), m12 = 2 * (qy * qz - qw * qx);
    var m20 = 2 * (qx * qz - qw * qy), m21 = 2 * (qy * qz + qw * qx), m22 = 1 - 2 * (qx * qx + qy * qy);
    var v0 = s0 * s0, v1 = s1 * s1, v2 = s2 * s2, b = 8 * i;
    B[b] = m00 * m00 * v0 + m01 * m01 * v1 + m02 * m02 * v2;
    B[b + 1] = m00 * m10 * v0 + m01 * m11 * v1 + m02 * m12 * v2;
    B[b + 2] = m00 * m20 * v0 + m01 * m21 * v1 + m02 * m22 * v2;
    B[b + 3] = m10 * m10 * v0 + m11 * m11 * v1 + m12 * m12 * v2;
    B[b + 4] = m10 * m20 * v0 + m11 * m21 * v1 + m12 * m22 * v2;
    B[b + 5] = m20 * m20 * v0 + m21 * m21 * v1 + m22 * m22 * v2;
  }
  return { n: n, rows: rows, A: A, B: B, pos: pos };
}

const PFG_VS = `#version 300 es
precision highp float;
precision highp int;
uniform highp usampler2D uA;
uniform highp sampler2D uB;
uniform highp usampler2D uM;
uniform highp sampler2D uK;
uniform vec3 uC, uRr, uRd, uRf;
uniform vec4 uLens;
uniform vec2 uView;
uniform vec4 uClip;
uniform float uAlpha;
uniform vec4 uFade;
uniform vec2 uNear;
uniform float uZMax;
uniform vec3 uDepth;
uniform vec4 uBand;
uniform float uBandW;
uniform vec2 uGround;
uniform int uHl;
uniform vec3 uTreeLo, uTreeHi, uRowLo, uRowHi;
uniform float uOtherZ;
uniform vec3 uGold;
uniform vec4 uHlK;
uniform uint uN;
uniform float uMaxPx;
uniform vec4 uBuild;
uniform vec3 uArr;
uniform uint uN1;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in uint aIndex;
out vec4 vCol;
out vec2 vPos;
float sm(float a) { a = clamp(a, 0.0, 1.0); return a * a * (3.0 - 2.0 * a); }
void main() {
  gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  vCol = vec4(0.0);
  vPos = vec2(0.0);
  if (aIndex >= uN) return;
  ivec2 t = ivec2(int(aIndex & 1023u), int(aIndex >> 10u));
  uvec4 A = texelFetch(uA, t, 0);
  vec3 p = uintBitsToFloat(A.xyz);
  if (p.z >= uZMax) return;
  vec3 d = p - uC;
  float zc = dot(uRf, d);
  if (zc < uNear.x) return;
  float xc = dot(uRr, d), yc = dot(uRd, d);
  float a = float(A.w >> 24u) / 255.0 * uAlpha;
  if (uFade.w > 0.0) a *= sm(1.0 - (length(p.xy - uFade.xy) - uFade.z) / max(uFade.w - uFade.z, 1e-6));
  if (zc < uNear.y) a *= sm((zc - uNear.x) / max(uNear.y - uNear.x, 1e-6));
  if (uDepth.z > 0.0) a *= 1.0 - uDepth.z * clamp((zc - uDepth.x) / max(uDepth.y, 1e-6), 0.0, 1.0);
  if (uBandW > 0.0) {
    float lx = abs(p.x - uBand.x);
    float bf = 1.0 - (1.0 - uBand.w) * sm((lx - uBand.y) / max(uBand.z - uBand.y, 1e-6));
    a *= 1.0 + (bf - 1.0) * uBandW;
  }
  if (p.z < uGround.x) a *= uGround.y;
  vec3 col = vec3(float(A.w & 255u), float((A.w >> 8u) & 255u), float((A.w >> 16u) & 255u)) / 255.0;
  uint m = 0u;
  if (uHl == 2) m = texelFetch(uM, t, 0).r;
  else if (uHl == 1) {
    if (all(greaterThanEqual(p, uTreeLo)) && all(lessThanEqual(p, uTreeHi))) m |= 1u;
    if (all(greaterThanEqual(p, uRowLo)) && all(lessThanEqual(p, uRowHi))) m |= 2u;
    else if (p.z >= uOtherZ) m |= 4u;
  }
  if ((m & 2u) != 0u) col = min(col * uHlK.y, vec3(1.0));
  if ((m & 4u) != 0u) a *= uHlK.z;
  if ((m & 1u) != 0u) {
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, min(uGold * (0.3 + 2.0 * lum), vec3(1.0)), uHlK.x);
    a = mix(a, max(a, uHlK.w * uAlpha), uHlK.x);
  }
  // the build-up: the element is due at uBuild.x = rank^(1 / pow) (1 - span), then fades in and grows over the span;
  // row-axis elements (bit 8) stay outside it and take the axis alpha
  float grow = 1.0;
  if ((m & 8u) != 0u) a *= uArr.z * uArr.x;
  else {
    if (uBuild.w > 0.0) {
      float due = pow(max(texelFetch(uK, t, 0).r, 0.0), uBuild.y) * (1.0 - uBuild.z);
      float p = sm((uBuild.x - due) / uBuild.z);
      a *= p;
      grow = 0.3 + 0.7 * p;
    }
    a *= aIndex < uN1 ? uArr.x : uArr.y;
  }
  if (a < 1.0 / 255.0) return;
  vec4 b0 = texelFetch(uB, ivec2(t.x * 2, t.y), 0);
  vec4 b1 = texelFetch(uB, ivec2(t.x * 2 + 1, t.y), 0);
  mat3 V = mat3(b0.x, b0.y, b0.z, b0.y, b0.w, b1.x, b0.z, b1.x, b1.y);
  // the Jacobian of u = ox + fx X / Z, v = oy + fy Y / Z at the element centre, with X / Z and Y / Z held inside the
  // view widened by 30 % so elements far off the edge keep a bounded footprint
  float tx = clamp(xc / zc, uClip.x, uClip.y) * zc, ty = clamp(yc / zc, uClip.z, uClip.w) * zc;
  mat3 J = mat3(uLens.x / zc, 0.0, 0.0, 0.0, uLens.y / zc, 0.0, -uLens.x * tx / (zc * zc), -uLens.y * ty / (zc * zc), 0.0);
  mat3 T = J * transpose(mat3(uRr, uRd, uRf));
  mat3 S = T * V * transpose(T);
  float c00 = S[0][0] + 0.3, c01 = S[0][1], c11 = S[1][1] + 0.3;
  float mid = 0.5 * (c00 + c11), rad = length(vec2(0.5 * (c00 - c11), c01));
  float l1 = mid + rad, l2 = mid - rad;
  if (l2 <= 0.0) return;
  vec2 e1 = abs(c01) > 1e-9 ? normalize(vec2(c01, l1 - c00)) : (c00 >= c11 ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  vec2 e2 = vec2(-e1.y, e1.x);
  float s1 = sqrt(l1) * grow, s2 = sqrt(l2) * grow;
  float r1 = min(3.0 * s1, uMaxPx), r2 = min(3.0 * s2, uMaxPx);
  vec2 c = vec2(uLens.z + uLens.x * xc / zc, uLens.w + uLens.y * yc / zc);
  if (c.x + r1 < 0.0 || c.x - r1 > uView.x || c.y + r1 < 0.0 || c.y - r1 > uView.y) return;
  vec2 q = c + aCorner.x * r1 * e1 + aCorner.y * r2 * e2;
  vPos = vec2(aCorner.x * r1 / s1, aCorner.y * r2 / s2);
  vCol = vec4(col, a);
  gl_Position = vec4(q.x / uView.x * 2.0 - 1.0, 1.0 - q.y / uView.y * 2.0, 0.0, 1.0);
}`;

const PFG_FS = `#version 300 es
precision highp float;
in vec4 vCol;
in vec2 vPos;
out vec4 outColor;
void main() {
  float r2 = dot(vPos, vPos);
  if (r2 > 9.0) discard;
  float al = min(0.99, vCol.a * exp(-0.5 * r2));
  if (al < 1.0 / 255.0) discard;
  outColor = vec4(vCol.rgb * al, al);
}`;

const PFG_UNIFORMS = ['uA', 'uB', 'uM', 'uC', 'uRr', 'uRd', 'uRf', 'uLens', 'uView', 'uClip', 'uAlpha', 'uFade', 'uNear',
  'uZMax', 'uDepth', 'uBand', 'uBandW', 'uGround', 'uHl', 'uTreeLo', 'uTreeHi', 'uRowLo', 'uRowHi', 'uOtherZ', 'uGold',
  'uHlK', 'uN', 'uMaxPx', 'uK', 'uBuild', 'uArr', 'uN1'];

function pfGaussInit(canvas, arrayBuffer, opts) {
  opts = opts || {};
  if (!arrayBuffer || arrayBuffer.byteLength < 32) return null;
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance',
  });
  if (!gl) return null;
  // the textures hold 1024 elements per row, so the texture height limit caps the count
  const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
  const cap = 1024 * maxTex, want = opts.maxN > 0 ? Math.min(opts.maxN | 0, cap) : cap;
  const D = pfgParse(arrayBuffer, want);
  const n = D.n;
  const moveTol = opts.sortMove > 0 ? opts.sortMove : 0.05;
  const turnCos = Math.cos((opts.sortTurnDeg > 0 ? opts.sortTurnDeg : 0.4) * Math.PI / 180);
  const maxPx = opts.maxPx > 0 ? opts.maxPx : 1024;
  const stats = { sorts: 0, sortMs: 0, sortedN: 0, lastDrawMs: 0 };
  let G = null;                        // GPU objects
  let lost = false, dead = false;
  let cssW = canvas.clientWidth || canvas.width || 1, cssH = canvas.clientHeight || canvas.height || 1;
  let sortedN = 0;                     // instances in the order on the GPU
  let asked = null;                    // the camera of the last sort asked for: { C, f, n }
  let busy = false, spare = null, seq = 0;
  let lastCam = null, lastParams = null, drawnSinceSort = true, redrawTimer = 0;
  let maskRef = null;
  let rankData = opts.rank || null;    // the build-up ranks, one per element
  // the first frontN elements sort as if they sat frontBias units nearer the camera
  const frontN = opts.front ? Math.max(0, opts.front.n | 0) : 0, frontBias = opts.front ? +opts.front.bias || 0 : 0;
  const mainCounts = new Uint32Array(65536);
  let mainDep = null, mainOut = null;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const msg = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('pf_gauss shader: ' + msg);
    }
    return s;
  }
  function tex(unit, internal, w, h, format, type, data) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    return t;
  }
  function setup() {
    const vs = shader(gl.VERTEX_SHADER, PFG_VS), fs = shader(gl.FRAGMENT_SHADER, PFG_FS);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('pf_gauss link: ' + gl.getProgramInfoLog(prog));
    const u = {};
    PFG_UNIFORMS.forEach((k) => { u[k] = gl.getUniformLocation(prog, k); });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const tA = tex(0, gl.RGBA32UI, 1024, D.rows, gl.RGBA_INTEGER, gl.UNSIGNED_INT, D.A);
    const tB = tex(1, gl.RGBA32F, 2048, D.rows, gl.RGBA, gl.FLOAT, D.B);
    const tM = tex(2, gl.R8UI, 1, 1, gl.RED_INTEGER, gl.UNSIGNED_BYTE, new Uint8Array(1));
    const tK = tex(3, gl.R32F, 1024, D.rows, gl.RED, gl.FLOAT, rankTex());
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const order = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, order);
    gl.bufferData(gl.ARRAY_BUFFER, n * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    G = { prog, u, tA, tB, tM, tK, maskRows: 0, vao, quad, order };
    sortedN = 0; asked = null; maskRef = null;
  }

  // the order: a Blob worker, with the main thread as the fallback
  let worker = null, workerUrl = null;
  if (opts.worker !== false && typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const src = pfgSort.toString() + '\n(' + pfgSortWorker.toString() + ')(self);\n';
      workerUrl = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      worker = new Worker(workerUrl);
      worker.postMessage({ pos: D.pos.slice(), kb: frontN, bias: frontBias });
      worker.onmessage = onSorted;
      worker.onerror = () => { if (worker) worker.terminate(); worker = null; busy = false; };
    } catch (e) { worker = null; }
  }
  function upload(out, count) {
    if (!G || lost) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, G.order);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, count);
    sortedN = count;
    stats.sortedN = count;
  }
  function onSorted(ev) {
    const m = ev.data;
    busy = false;
    if (dead) return;
    if (m.id === seq) {
      upload(m.out, m.n);
      stats.sorts++; stats.sortMs = m.ms;
      drawnSinceSort = false;
      // with no draw in the next 60 ms (a still frame), the last frame is drawn again in the new order
      clearTimeout(redrawTimer);
      redrawTimer = setTimeout(() => { if (!drawnSinceSort && lastCam && !dead) frame(lastCam, lastParams); }, 60);
    }
    spare = m.out;
    if (lastCam && needSort(lastCam, lastN(lastParams))) ask(lastCam, lastN(lastParams));
  }
  function lastN(params) {
    const k = params && params.n > 0 ? Math.floor(params.n) : n;
    return Math.min(n, k);
  }
  function needSort(cam, count) {
    if (!asked) return true;
    if (count !== asked.n) return true;
    const C = cam.C, R = cam.R, a = asked;
    const dx = C[0] - a.C[0], dy = C[1] - a.C[1], dz = C[2] - a.C[2];
    if (dx * dx + dy * dy + dz * dz > moveTol * moveTol) return true;
    return R[6] * a.f[0] + R[7] * a.f[1] + R[8] * a.f[2] < turnCos;
  }
  function ask(cam, count) {
    const C = [cam.C[0], cam.C[1], cam.C[2]], f = [cam.R[6], cam.R[7], cam.R[8]];
    asked = { C, f, n: count };
    if (worker && sortedN > 0) {
      busy = true; seq++;
      const out = spare && spare.length === count ? spare : null;
      spare = null;
      if (out) worker.postMessage({ id: seq, n: count, C, f, out }, [out.buffer]);
      else worker.postMessage({ id: seq, n: count, C, f });
      return;
    }
    // the first order, and every order without a worker, is sorted here
    if (!mainDep) { mainDep = new Float32Array(n); mainOut = new Uint32Array(n); }
    const t0 = performance.now();
    pfgSort(D.pos, count, C, f, mainOut, mainCounts, mainDep, frontN, frontBias);
    upload(mainOut, count);
    stats.sorts++; stats.sortMs = performance.now() - t0;
  }

  // the ranks laid out 1024 per row; elements with no rank given take 1 (the last to appear)
  function rankTex() {
    const data = new Float32Array(D.rows * 1024);
    data.fill(1, 0, n);
    if (rankData) data.set(rankData.length > n ? rankData.subarray(0, n) : rankData);
    return data;
  }
  function setRank(rank) {
    rankData = rank;
    if (!G || lost) return;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, G.tK);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, D.rows, gl.RED, gl.FLOAT, rankTex());
  }

  function onLost(e) { e.preventDefault(); lost = true; G = null; busy = false; }
  function onRestored() { lost = false; try { setup(); } catch (e) { lost = true; } }
  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onRestored, false);

  function setMask(mask) {
    if (mask === maskRef) return;
    maskRef = mask;
    if (!mask) return;
    const rows = Math.max(1, Math.ceil(n / 1024)), data = new Uint8Array(rows * 1024);
    data.set(mask.length > n ? mask.subarray(0, n) : mask);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, G.tM);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 1024, rows, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, data);
  }

  function frame(cam, params) {
    if (dead || lost || !G) return false;
    const t0 = performance.now();
    params = params || {};
    const count = lastN(params);
    lastCam = cam; lastParams = params; drawnSinceSort = true;
    if (!busy && needSort(cam, count)) ask(cam, count);
    const Wd = canvas.width, Hd = canvas.height, k = Wd / cssW;
    const fx = cam.fx * k, fy = cam.fy * k, ox = cam.ox * k, oy = cam.oy * k;
    const u = G.u, R = cam.R;
    gl.viewport(0, 0, Wd, Hd);
    if (params.clear !== false) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (!sortedN || !count) { stats.lastDrawMs = performance.now() - t0; return true; }
    gl.useProgram(G.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tA);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.tB);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uM, 2);
    gl.uniform3f(u.uC, cam.C[0], cam.C[1], cam.C[2]);
    gl.uniform3f(u.uRr, R[0], R[1], R[2]);
    gl.uniform3f(u.uRd, R[3], R[4], R[5]);
    gl.uniform3f(u.uRf, R[6], R[7], R[8]);
    gl.uniform4f(u.uLens, fx, fy, ox, oy);
    gl.uniform2f(u.uView, Wd, Hd);
    gl.uniform4f(u.uClip, (-0.3 * Wd - ox) / fx, (1.3 * Wd - ox) / fx, (-0.3 * Hd - oy) / fy, (1.3 * Hd - oy) / fy);
    gl.uniform1f(u.uAlpha, params.alpha === undefined ? 1 : params.alpha);
    const fd = params.fade;
    gl.uniform4f(u.uFade, fd ? fd.cx : 0, fd ? fd.cy : 0, fd ? fd.rIn : 0, fd ? fd.rOut : 0);
    const near = params.near === undefined ? 0.3 : params.near;
    gl.uniform2f(u.uNear, near, Math.max(near, params.nearFull === undefined ? 1.6 : params.nearFull));
    gl.uniform1f(u.uZMax, params.zMax === undefined ? 4.5 : params.zMax);
    const dp = params.depth;
    gl.uniform3f(u.uDepth, dp ? dp.d0 : 0, dp ? dp.span : 1, dp ? dp.k : 0);
    const bd = params.band;
    gl.uniform4f(u.uBand, bd ? bd.x : 0, bd ? bd.r0 : 0, bd ? bd.r1 : 1, bd ? bd.floor : 1);
    gl.uniform1f(u.uBandW, bd ? (bd.w === undefined ? 1 : bd.w) : 0);
    const gd = params.ground;
    gl.uniform2f(u.uGround, gd ? gd.z : -1e9, gd ? gd.alpha : 1);
    const hl = params.hl;
    let mode = 0;
    if (hl && hl.mask) { setMask(hl.mask); mode = 2; }
    else if (hl && (hl.treeBox || hl.rowBox)) mode = 1;
    const big = 1e9, tb = (hl && hl.treeBox) || [big, big, big, -big, -big, -big];
    const rb = (hl && hl.rowBox) || [-big, -big, -big, big, big, big];
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.tM);
    gl.uniform1i(u.uHl, mode);
    gl.uniform3f(u.uTreeLo, tb[0], tb[1], tb[2]); gl.uniform3f(u.uTreeHi, tb[3], tb[4], tb[5]);
    gl.uniform3f(u.uRowLo, rb[0], rb[1], rb[2]); gl.uniform3f(u.uRowHi, rb[3], rb[4], rb[5]);
    gl.uniform1f(u.uOtherZ, hl && hl.otherZ !== undefined ? hl.otherZ : 0.15);
    const gold = (hl && hl.gold) || [254 / 255, 178 / 255, 79 / 255];
    gl.uniform3f(u.uGold, gold[0], gold[1], gold[2]);
    gl.uniform4f(u.uHlK, hl && hl.goldMix !== undefined ? hl.goldMix : 1, hl && hl.rowGain !== undefined ? hl.rowGain : 1,
      hl && hl.otherAlpha !== undefined ? hl.otherAlpha : 1, hl && hl.goldAlpha !== undefined ? hl.goldAlpha : 0);
    gl.uniform1ui(u.uN, count);
    gl.uniform1f(u.uMaxPx, maxPx);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, G.tK);
    gl.uniform1i(u.uK, 3);
    const bu = params.build;
    if (bu) gl.uniform4f(u.uBuild, bu.u, 1 / (bu.pow > 0 ? bu.pow : 1), Math.max(1e-4, bu.span), 1);
    else gl.uniform4f(u.uBuild, 1, 1, 1, 0);
    const ar = params.arrive;
    gl.uniform3f(u.uArr, ar && ar.a1 !== undefined ? ar.a1 : 1, ar && ar.a2 !== undefined ? ar.a2 : 1,
      hl && hl.axisAlpha !== undefined ? hl.axisAlpha : 1);
    gl.uniform1ui(u.uN1, ar && ar.n1 !== undefined ? Math.max(0, Math.floor(ar.n1)) : n);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(G.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sortedN);
    gl.bindVertexArray(null);
    stats.lastDrawMs = performance.now() - t0;
    return true;
  }

  function resize(w, h, dpr) {
    cssW = Math.max(1, w); cssH = Math.max(1, h);
    const r = dpr > 0 ? dpr : 1;
    canvas.width = Math.max(1, Math.round(cssW * r));
    canvas.height = Math.max(1, Math.round(cssH * r));
  }

  function dispose() {
    if (dead) return;
    dead = true;
    clearTimeout(redrawTimer);
    if (worker) worker.terminate();
    worker = null;
    if (workerUrl) URL.revokeObjectURL(workerUrl);
    canvas.removeEventListener('webglcontextlost', onLost, false);
    canvas.removeEventListener('webglcontextrestored', onRestored, false);
    if (G && !gl.isContextLost()) {
      gl.deleteTexture(G.tA); gl.deleteTexture(G.tB); gl.deleteTexture(G.tM); gl.deleteTexture(G.tK);
      gl.deleteBuffer(G.quad); gl.deleteBuffer(G.order);
      gl.deleteVertexArray(G.vao); gl.deleteProgram(G.prog);
    }
    G = null;
  }

  try { setup(); } catch (e) { dispose(); if (typeof console !== 'undefined') console.error(e); return null; }
  return { n, pos: D.pos, stats, draw: frame, setRank, resize, dispose };
}

function PointField() {
  const boxRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const glRef = React.useRef(null);
  const graphRef = React.useRef(null);
  const videoRef = React.useRef(null);
  const treeTagRef = React.useRef(null);
  const rowTagRef = React.useRef(null);
  const orchTagRef = React.useRef(null);
  const cardRef = React.useRef(null);
  const cardLangRef = React.useRef(null);
  const cardTypedRef = React.useRef(null);
  const cardRestRef = React.useRef(null);
  const cardAnsRef = React.useRef(null);
  const chipPhotoRef = React.useRef(null);
  const chipModelRef = React.useRef(null);

  React.useEffect(() => {
    const box = boxRef.current, canvas = canvasRef.current, video = videoRef.current, glCanvas = glRef.current;
    const ctx = canvas.getContext('2d');
    const gCanvas = graphRef.current, gctx = gCanvas.getContext('2d');
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const fixT = parseFloat(new URLSearchParams(window.location.search).get('pf_t'));
    const frozen = isFinite(fixT);
    let P = null, A = null, drawN = 0, small = window.innerWidth < PF_SMALL_W;
    // the graph file once it has arrived, and the graph built from it and the points (pfGraphBuild)
    let graphData = null, GR = null;
    let DX = null, DY = null, DZ = null, DA = null, DT = null, DO = null, DL = null;
    let W = 0, H = 0, raf = 0, last = 0, visible = false, dead = false;
    let px = null, py = null, ps = null, pl = null, order = null, ptsN = 0;
    // the ellipses: the drawing object (null while the dots draw), its membership bits and the number of row-axis
    // elements at the front of its set; the model elements of the first request (count, bytes, coarse-to-fine keys
    // and ranks); the arrival times of the first and the second request; the ranks over the joined set while they
    // wait for a moment that shows all of the model or none of it; the first answer while it waits for the points,
    // whether the file was asked for, whether the ellipse path has settled (in use, or given up for the page view),
    // whether the set held is the whole file and whether the rest was asked for; the opacity of their canvas and the
    // build state on screen
    let G = null, gMask = null, gK = 0, gN1 = 0, gBytes1 = null, gKeys1 = null, gRank1 = null, gT0 = 0, gT1 = 0;
    let gRankNext = null, gBuf = null, gAsked = false, gDone = false, gTimer = 0, gFull = false, gMore = false;
    let gOp = -1, gU = -1;
    const gAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const gAbort2 = typeof AbortController !== 'undefined' ? new AbortController() : null;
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
    // fly-in turns from the orbit heading at 8 s to the first camera's heading, the fly-out from the last camera's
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
    const tagOn = { tree: false, row: false, orch: false };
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
      ptsN = m;
      return m;
    }

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = box.clientWidth; H = box.clientHeight;
      canvas.width = gCanvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = gCanvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const nowSmall = window.innerWidth < PF_SMALL_W;
      if (nowSmall !== small) {
        small = nowSmall;
        if (P) sizeBuffers();
      }
      // orbit lens: focal length F at PF_ORBIT_ZOOM of the size that fits PF_R_OUT, principal point (opx, opy) low in
      // the box so the graph layers fit above the orchard, points 1.5 (1.2) px at the orbit distance
      lens.F = Math.min(W * (small ? 0.8 : 0.54), H * (small ? 1.25 : 1.4)) * PF_DIST / PF_R_OUT * PF_ORBIT_ZOOM;
      lens.opx = W / 2; lens.opy = H * PF_ORBIT_OY;
      lens.kw = (small ? 1.2 : 1.5) * PF_DIST / lens.F;
      lens.smax = small ? 2.6 : 3.4;
      // video lens: object-fit: cover scales the 1280 x 720 frame by s and centres it, and the intrinsics follow
      const s = Math.max(W / PF_RUN.w, H / PF_RUN.h);
      lens.vfx = PF_RUN.fx * s; lens.vfy = PF_RUN.fy * s;
      lens.vpx = (W - PF_RUN.w * s) / 2 + PF_RUN.cx * s; lens.vpy = (H - PF_RUN.h * s) / 2 + PF_RUN.cy * s;
      if (G) G.resize(W, H, glDpr());
      // a box that grows past 760 px after the first request fetches the rest of the file
      if (G && !small && !gFull) fetchMore(0);
      chipCue = null;
      render();
    }
    // the ellipse canvas: up to 1.5 device px per CSS px under 760 px, up to 2 above
    const glDpr = () => Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1);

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

    // ---- the graph and the tags ----------------------------------------------------------------------------------------
    // The level strengths of the graph at this moment, [tree nodes, rows, orchard, gold path], each 0 to 1: in the orbit
    // each level rises over PF_GT_IN s from its time in PF_GT; the fly-in fades the whole graph over PF_GT_FLY s; the
    // fly-out brings the full graph back over PF_GT_BACK0 to PF_GT_BACK1 s and runs the clock down to 0 over PF_GT_OUT0
    // to PF_GT_OUT1 s, so the levels leave in reverse and the loop ends with no graph, as the orbit starts. Reduced
    // motion shows the full graph.
    function graphLevels() {
      const ph = tl.phase, full = PF_GT[3] + PF_GT_IN;
      let g = full, k = 1;
      if (reduced()) g = full;
      else if (ph === 'orbit') g = tl.t;
      else if (ph === 'flyin') k = 1 - pfSmooth(tl.t / PF_GT_FLY);
      else if (ph === 'flyout') {
        g = full * Math.min(1, Math.max(0, (PF_GT_OUT1 - tl.t) / (PF_GT_OUT1 - PF_GT_OUT0)));
        k = pfSmooth((tl.t - PF_GT_BACK0) / (PF_GT_BACK1 - PF_GT_BACK0));
      } else k = 0;
      return PF_GT.map(t0 => k * pfSmooth((g - t0) / PF_GT_IN));
    }

    // Draws the graph on the canvas above the ellipses with the view's projection: dotted warm-white edges from each row
    // node to its tree nodes and from the orchard node to each row node, a faint dotted drop line from each tree node to
    // its canopy top, small nodes with a dark rim, and the gold path on top. Alpha falls with view depth as the dots do
    // (by up to 0.45 from the near to the far side of the orbit disc). Returns the screen points of the three tag anchors.
    const G_WHITE = '243, 241, 234', G_GOLD = '254, 178, 79';
    function drawGraph(cam, fx, fy, ox, oy, dn, ds, lv) {
      gctx.clearRect(0, 0, W, H);
      if (!GR || !lv || (lv[0] < 0.004 && lv[1] < 0.004)) return null;
      const C = cam.C, R = cam.R;
      const pj = (p) => {
        const dx = p[0] - C[0], dy = p[1] - C[1], dz = p[2] - C[2];
        const zc = R[6] * dx + R[7] * dy + R[8] * dz;
        if (zc < 2) return null;
        let t = (zc - dn) / ds; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const sx = ox + fx * (R[0] * dx + R[1] * dy + R[2] * dz) / zc, sy = oy + fy * (R[3] * dx + R[4] * dy + R[5] * dz) / zc;
        // a point within 16 px of the box edge fades out, so a node leaving the box on the fly-out takes its edges with it
        const m = Math.min(sx, W - sx, sy, H - sy), e = m <= 0 ? 0 : m >= 16 ? 1 : m / 16;
        return [sx, sy, (1 - 0.45 * t) * e];
      };
      const lw = small ? 1.1 : 1.3, rT = small ? 1.9 : 2.3, rR = small ? 2.7 : 3.3, rO = small ? 3.4 : 4.2;
      const so = pj(GR.orch), rows = GR.rows.map(r => ({ r, s: pj(r.p), t: r.trees.map(t => ({ s: pj(t.p), b: pj(t.top) })) }));
      const line = (a, b, rgb, al) => {
        if (!a || !b || al < 0.01) return;
        gctx.strokeStyle = `rgba(${rgb}, ${al.toFixed(3)})`;
        gctx.beginPath(); gctx.moveTo(a[0], a[1]); gctx.lineTo(b[0], b[1]); gctx.stroke();
      };
      const dot = (a, r, rgb, al) => {
        if (!a || al < 0.01) return;
        gctx.beginPath(); gctx.arc(a[0], a[1], r, 0, 2 * Math.PI);
        gctx.fillStyle = `rgba(${rgb}, ${al.toFixed(3)})`; gctx.fill();
        gctx.lineWidth = 1; gctx.strokeStyle = `rgba(10, 10, 9, ${(0.75 * al).toFixed(3)})`; gctx.stroke();
      };
      gctx.lineCap = 'round';
      gctx.lineWidth = lw;
      gctx.setLineDash([0.01, small ? 3 : 3.4]);
      // drop lines and row edges come with the tree nodes and the rows; the orchard edges with the orchard node
      rows.forEach(o => o.t.forEach(t => { if (t.s && t.b) line(t.s, t.b, G_WHITE, 0.4 * lv[0] * t.s[2]); }));
      rows.forEach(o => o.t.forEach(t => { if (o.s && t.s) line(o.s, t.s, G_WHITE, 0.7 * lv[1] * Math.min(o.s[2], t.s[2])); }));
      rows.forEach(o => { if (so && o.s) line(so, o.s, G_WHITE, 0.8 * lv[2] * Math.min(so[2], o.s[2])); });
      gctx.setLineDash([]);
      rows.forEach(o => o.t.forEach(t => dot(t.s, rT, G_WHITE, 0.95 * lv[0] * (t.s ? t.s[2] : 0))));
      rows.forEach(o => dot(o.s, rR, G_WHITE, lv[1] * (o.s ? o.s[2] : 0)));
      dot(so, rO, G_WHITE, lv[2]);
      let gt = null, gr = null;
      if (GR.gold) {
        const go = rows.find(o => o.r === GR.gold.row), gi = GR.gold.row.trees.indexOf(GR.gold.tree);
        gr = go.s; gt = go.t[gi].s;
        if (lv[3] > 0.004) {
          gctx.lineWidth = small ? 1.5 : 1.8;
          line(so, gr, G_GOLD, 0.95 * lv[3]);
          line(gr, gt, G_GOLD, 0.95 * lv[3]);
          dot(gt, rT + 0.8, G_GOLD, lv[3]);
          dot(gr, rR + 0.6, G_GOLD, lv[3]);
          dot(so, rO + 0.4, G_GOLD, lv[3]);
        }
      }
      return { tree: gt, row: gr, orch: so };
    }

    // Tags show in the orbit (and on the reduced-motion still): TREE on the gold tree's node, ROW on its row node and
    // ORCHARD on the orchard node, each once its level of the graph is half in and while its label lies inside the box.
    // A label that would come within 2 px of a label already placed hides (TREE first, then ROW, then ORCHARD) and
    // shows again once it is 5 px clear, so the labels never overlap. Without the graph file the TREE and ROW tags take
    // the anchors of pfAnalyse.
    const TAGS = [['tree', treeTagRef, 0], ['row', rowTagRef, 1], ['orch', orchTagRef, 2]];
    function labelRect(el, s) {
      const l = el.querySelector('.pf__label');
      return [s[0] + l.offsetLeft, s[1] + l.offsetTop, l.offsetWidth, l.offsetHeight];
    }
    function setTag(el, s, on) {
      if (!el) return;
      if (on) { el.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px)`; el.classList.add('is-on'); }
      else el.classList.remove('is-on');
    }
    function placeTags(cam, fx, fy, ox, oy, show, anchors, lv) {
      const placed = [];
      TAGS.forEach(([key, ref, li]) => {
        const el = ref.current;
        let s = null;
        if (show && anchors) s = lv[li] > 0.5 ? anchors[key] : null;
        else if (show && !GR && key !== 'orch') s = project(cam, fx, fy, ox, oy, key === 'tree' ? A.treeAnchor : A.rowAnchor);
        let on = false;
        if (el && s) {
          const r = labelRect(el, s), pad = tagOn[key] ? 2 : 5;
          on = r[0] >= 4 && r[0] + r[2] <= W - 4 && r[1] >= 4 && r[1] + r[3] <= H - 4 &&
            placed.every(q => r[0] > q[0] + q[2] + pad || q[0] > r[0] + r[2] + pad || r[1] > q[1] + q[3] + pad || q[1] > r[1] + r[3] + pad);
          if (on) placed.push(r);
        }
        tagOn[key] = on;
        setTag(el, s, on);
      });
    }

    // The arrival fade of a request that arrived at t0 (performance.now() ms): 0 to 1 over PF_G_IN s; 1 under ?pf_t
    const arrive = (t0) => (frozen ? 1 : pfSmooth((performance.now() - t0) / (PF_G_IN * 1000)));
    // The build state U at this moment (the build-up section of the header): 0 the dots alone, 1 the full model
    function buildU() {
      const ph = tl.phase, c01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
      if (ph === 'orbit' || ph === 'flyin') {
        const tb = ph === 'orbit' ? tl.t : tl.orbitLen + tl.t;
        return c01((tb - PF_B_ON) / (PF_B_FULL - PF_B_ON));
      }
      if (ph === 'flyout') return 1 - c01((tl.t - PF_B_OFF0) / (PF_B_OFF1 - PF_B_OFF0));
      return 1;
    }

    // Draws the view from pose cam: on the 2D canvas the dots, which fade out as the build-up fills in, and the
    // row-axis dots while the ellipses do not draw them; above it the ellipses on the WebGL canvas while they are in
    // use. Returns true when the ellipses drew.
    function draw(cam) {
      if (!P || !W || !H) return 0;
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
      // the ellipses take the same lens, far fade, near fade and PF_Z_MAX cut; in the orbit the far side dims by up to
      // PF_G_DEPTH, the gold tree's elements mix toward gold, its row is brightened by PF_G_ROW and the other rows take
      // alpha 0.72, and all of it goes by the end of the fly-in, where the view equals the first video frame
      // the build-up and the arrival fades of the two requests; the joined ranks wait for U at 0, or at 1 with the
      // second request faded in, where the switch changes nothing on screen
      const U = buildU(), a1 = arrive(gT0), a2 = arrive(gT1);
      if (U !== gU) { gU = U; box.setAttribute('data-pf-build', U.toFixed(3)); }
      if (gRankNext && G && (U <= 0 || (U >= 1 && a2 >= 1))) { G.setRank(gRankNext); gRankNext = null; }
      const drew = !!G && !reduced() && G.draw({ C: cam.C, R: cam.R, fx, fy, ox, oy }, {
        n: small ? Math.min(G.n, gK + PF_SMALL_G) : G.n,
        fade: { cx: fcx, cy: fcy, rIn: rin, rOut: rout },
        near: PF_NEAR, nearFull: PF_NEAR_FULL, zMax: PF_Z_MAX,
        depth: { d0: dn, span: ds, k: PF_G_DEPTH * (1 - w) },
        hl: { mask: gMask, goldMix: 1 - w, goldAlpha: 0.85, rowGain: pfLerp(PF_G_ROW, 1, w), otherAlpha: otherMul,
              axisAlpha: axisMul },
        build: { u: U, pow: PF_B_POW, span: PF_B_EL / (PF_B_FULL - PF_B_ON) },
        arrive: { n1: gK + gN1, a1, a2 },
      });
      // the dots draw at full strength while the ellipses do not draw (no file yet, no WebGL2, a lost context) and
      // fade by the smooth step of U as the build-up fills in; the 2D row-axis dots hand over to the row-axis
      // elements with the first request's arrival fade. The loop skips the points (entries below ptsN) once their
      // multiplier is 0, and the axis entries once theirs is.
      const dotMul = drew ? 1 - pfSmooth(U) * a1 : 1, axis2d = axisMul * (drew ? 1 - a1 : 1);
      const i0 = dotMul > 0.004 ? 0 : axis2d > 0.004 ? ptsN : drawN;
      const C0 = cam.C[0], C1 = cam.C[1], C2 = cam.C[2], R = cam.R;
      const r0 = R[0], r1 = R[1], r2 = R[2], d0 = R[3], d1 = R[4], d2 = R[5], f0 = R[6], f1 = R[7], f2 = R[8];
      const kw = lens.kw, smax = lens.smax, nearSpan = PF_NEAR_FULL - PF_NEAR;
      // levels 0..LV-1 are warm white by alpha, LV..2LV-1 gold by alpha; points of one level share one fill
      cnt.fill(0);
      const X = DX, Y = DY, Z = DZ, base = DA, type = DT, oth = DO, lane = DL;
      for (let i = i0; i < drawN; i++) {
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
        const ty = type[i], km = ty === 2 ? axis2d : dotMul;
        if (km < 0.004) continue;
        a *= b * (oth[i] ? otherMul : 1) * (1 + (lane[i] - 1) * w);
        if (zc < PF_NEAR_FULL) a *= pfSmooth((zc - PF_NEAR) / nearSpan);
        let t = (zc - dn) / ds; t = t < 0 ? 0 : t > 1 ? 1 : t;
        let s = kw * fx / zc; s = s > smax ? smax : s < 0.8 ? 0.8 : s;
        let lv;
        const aw = a * (1.0 - 0.55 * t) * km;
        if (ty === 1 && w < 1) {
          // the gold tree turns into an ordinary point as the camera leaves the orbit
          const ag = pfLerp((0.55 + 0.45 * (1 - t)) * km, aw, w);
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
      for (let i = i0; i < drawN; i++) { const l = pl[i]; if (l >= 0) order[fillAt[l]++] = i; }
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
      const lv = graphLevels(), anchors = drawGraph(cam, fx, fy, ox, oy, dn, ds, lv);
      placeTags(cam, fx, fy, ox, oy, tl.phase === 'orbit', anchors, lv);
      return drew;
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
      gCanvas.style.opacity = (1 - vo).toFixed(3);
      let go = 0;
      if (vo < 0.999) go = draw(pose()) ? 1 - vo : 0;
      else {
        gctx.clearRect(0, 0, W, H);
        TAGS.forEach(([key, ref]) => { tagOn[key] = false; ref.current && ref.current.classList.remove('is-on'); });
      }
      // the ellipse canvas sits above the 2D canvas and takes the same cross-fades with the video
      go = Math.round(go * 1000) / 1000;
      if (go !== gOp) { gOp = go; glCanvas.style.opacity = String(go); }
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
    function onMotion() {
      if (frozen) return;
      if (reduced()) still();
      else { tl.t = 0; askGauss(); startGauss(); start(); }
    }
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
          if (graphData) makeGraph();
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
          startGauss();
          start();
        })
        .catch(() => {
          if (dead || P) return;
          if (++tries < 2) setTimeout(loadPoints, 2000);
          else { clearTimeout(stillTimer); showStill(true); }
        });
    }

    // The graph file: one retry 2 s after a failure; without it the orbit keeps the TREE and ROW tags on the anchors of
    // pfAnalyse and draws no graph
    let gTries = 0;
    function makeGraph() {
      GR = pfGraphBuild(graphData, A);
      box.setAttribute('data-pf-graph', GR ? `trees ${GR.n} rows ${GR.rows.length}${GR.gold ? ' gold ' + GR.gold.tree.id + ' row ' + GR.gold.row.id : ''}` : 'none');
    }
    function loadGraph() {
      fetch(PF_GRAPH)
        .then(r => { if (!r.ok) throw new Error('graph ' + r.status); return r.json(); })
        .then(d => { if (dead) return; graphData = d; if (A) { makeGraph(); render(); } })
        .catch(() => { if (!dead && ++gTries < 2) setTimeout(loadGraph, 2000); });
    }

    // The ellipse file: asked for at mount, or when reduced motion is switched off, once a throwaway WebGL2 context has
    // started. The first request asks for the first PF_SMALL_G elements with one Range request at every width, retries
    // once 1 s after a failure, and counts when it has arrived within PF_G_WAIT s of the first ask; ?pf_t waits with
    // no limit. A 200 answer carries the whole file; Content-Range gives the file length of a 206 answer.
    function askGauss() {
      if (gAsked || gDone || dead || reduced()) return;
      gAsked = true;
      // a browser that cannot start a WebGL2 context keeps the dots and never fetches the file
      if (!pfHasGL2()) { giveUpGauss(); return; }
      if (!frozen) gTimer = setTimeout(() => { if (!gBuf && !G) giveUpGauss(); }, PF_G_WAIT * 1000);
      fetchGauss(0);
    }
    function fetchGauss(k) {
      const want = PF_SMALL_G * 32, opt = { headers: { Range: 'bytes=0-' + (want - 1) } };
      if (gAbort) opt.signal = gAbort.signal;
      fetch(PF_GAUSS, opt)
        .then(r => {
          if (!r.ok) throw new Error('ellipses ' + r.status);
          const cr = r.headers.get('Content-Range'), total = cr ? parseInt(cr.split('/')[1], 10) : NaN;
          return r.arrayBuffer().then(buf => ({
            buf, whole: r.status !== 206 || buf.byteLength < want || (isFinite(total) && total <= buf.byteLength),
          }));
        })
        .then(got => {
          if (dead || gDone) return;
          clearTimeout(gTimer);
          gBuf = got;
          startGauss();
        })
        .catch(() => {
          if (dead || gDone) return;
          if (k < 1) setTimeout(() => { if (!dead && !gDone) fetchGauss(k + 1); }, 1000);
          else giveUpGauss();
        });
    }
    function giveUpGauss() {
      if (G || gDone) return;
      gDone = true; gBuf = null;
      if (gAbort) gAbort.abort();
      box.setAttribute('data-pf-draw', 'points');
    }
    // A drawing object over the row-axis elements (at the front) and the model elements of the listed buffers, with
    // the model ranks rank; returns { g, mask, k } or null. The membership bits come from the gold tree that pfAnalyse
    // found in the points, and the row-axis elements take bit 8.
    function makeGauss(parts, rank) {
      const k = A.axisX.length;
      let nm = 0;
      parts.forEach((b) => { nm += Math.floor(b.byteLength / 32); });
      const out = new ArrayBuffer((k + nm) * 32), u8 = new Uint8Array(out), f = new Float32Array(out);
      for (let j = 0; j < k; j++) {
        const o = 8 * j, c = 32 * j + 24;
        f[o] = A.axisX[j]; f[o + 1] = A.axisY[j]; f[o + 2] = 0.04;
        f[o + 3] = PF_AXIS_S; f[o + 4] = PF_AXIS_S; f[o + 5] = PF_AXIS_S;
        u8[c] = 243; u8[c + 1] = 241; u8[c + 2] = 234; u8[c + 3] = 255;
        u8[c + 4] = 255; u8[c + 5] = 128; u8[c + 6] = 128; u8[c + 7] = 128;
      }
      let at = k * 32;
      parts.forEach((b) => { const m = Math.floor(b.byteLength / 32) * 32; u8.set(new Uint8Array(b, 0, m), at); at += m; });
      const R = new Float32Array(k + nm);
      R.set(rank.length > nm ? rank.subarray(0, nm) : rank, k);
      let g = null;
      const opt = { preserve: frozen, rank: R, front: { n: k, bias: PF_AXIS_BIAS } };
      try { g = pfGaussInit(glCanvas, out, opt); } catch (e) { g = null; }
      if (!g) return null;
      const mask = new Uint8Array(g.n);
      for (let i = 0; i < g.n; i++) mask[i] = i < k ? 8 : pfMember(g.pos[3 * i], g.pos[3 * i + 1], g.pos[3 * i + 2], A.tx, A.ty);
      return { g, mask, k };
    }
    // The ellipses take over from the dots once the first answer and the points are both in hand and WebGL2 has
    // started. Under 760 px the page keeps the first PF_SMALL_G elements of any answer; above it the rest of the file
    // is asked for next.
    function startGauss() {
      if (G || gDone || !gBuf || !P || dead || reduced()) return;
      const { buf, whole } = gBuf;
      gBuf = null; gDone = true;
      let n1 = Math.floor(buf.byteLength / 32);
      if (small && n1 > PF_SMALL_G) n1 = PF_SMALL_G;
      const bytes = n1 * 32 === buf.byteLength ? buf : buf.slice(0, n1 * 32);
      const keys = pfFootKeys(bytes, n1), rank = pfRanks(keys);
      const made = n1 > 0 ? makeGauss([bytes], rank) : null;
      if (!made) { box.setAttribute('data-pf-draw', 'points'); return; }
      G = made.g; gMask = made.mask; gK = made.k;
      gN1 = n1; gBytes1 = bytes; gKeys1 = keys; gRank1 = rank;
      gFull = whole && n1 * 32 >= buf.byteLength;
      G.resize(W, H, glDpr());
      gT0 = performance.now(); gT1 = gT0;
      box.setAttribute('data-pf-draw', 'ellipses ' + n1);
      render();
      if (!small && !gFull) fetchMore(0);
    }
    // The second request: the rest of the file from the end of the first set, with one retry 1 s after a failure and
    // no time limit. A 206 answer carries the rest, a 200 answer the whole file, and 416 means the file ends with the
    // first set.
    function fetchMore(k) {
      if (dead || !G || gFull || (gMore && k === 0)) return;
      gMore = true;
      const from = gN1 * 32, opt = { headers: { Range: 'bytes=' + from + '-' } };
      if (gAbort2) opt.signal = gAbort2.signal;
      fetch(PF_GAUSS, opt)
        .then(r => {
          if (r.status === 416) return null;
          if (!r.ok) throw new Error('ellipses ' + r.status);
          return r.arrayBuffer().then(buf => (r.status === 206 ? buf : buf.slice(from)));
        })
        .then(rest => {
          if (dead || !G) return;
          gFull = true;
          if (rest && rest.byteLength >= 32) joinGauss(rest);
        })
        .catch(() => {
          if (dead) return;
          if (k < 1) setTimeout(() => fetchMore(k + 1), 1000);
        });
    }
    // The joined set: a new drawing object over the first set and the rest, with the membership bits computed again.
    // While the build shows part of the model (0 < U < 1) the first set keeps its ranks and the new elements take
    // their place among them by footprint (pfSlot); the ranks over the joined set wait in gRankNext for draw() to put
    // them in place. The new elements fade in over PF_G_IN s from now where their turn has passed.
    function joinGauss(rest) {
      const n2 = Math.floor(rest.byteLength / 32);
      if (!n2) return;
      const keys2 = pfFootKeys(rest, n2), all = new Float64Array(gN1 + n2);
      all.set(gKeys1); all.set(keys2, gN1);
      const joined = pfRanks(all), U = buildU();
      let rank = joined, later = null;
      if (!frozen && U > 0 && U < 1) {
        rank = new Float32Array(gN1 + n2);
        rank.set(gRank1);
        rank.set(pfSlot(keys2, Float64Array.from(gKeys1).sort()), gN1);
        later = joined;
      }
      const made = makeGauss([gBytes1, rest], rank);
      if (!made) return;
      const old = G;
      G = made.g; gMask = made.mask; gK = made.k;
      old.dispose();
      if (later) { gRankNext = new Float32Array(gK + later.length); gRankNext.set(later, gK); } else gRankNext = null;
      gT1 = performance.now();
      G.resize(W, H, glDpr());
      box.setAttribute('data-pf-draw', 'ellipses ' + (gN1 + n2));
      render();
    }

    box.setAttribute('data-pf-draw', 'points');
    box.setAttribute('data-pf-graph', '');
    loadPoints();
    loadGraph();
    askGauss();

    return () => {
      dead = true;
      stop();
      clearTimeout(stillTimer);
      clearTimeout(gTimer);
      if (gAbort) gAbort.abort();
      if (gAbort2) gAbort2.abort();
      if (G) G.dispose();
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
                aria-label="The 3D model of a citrus orchard in California, turning with a graph over it that joins each tree to its row and each row to the orchard, then a flight along one lane of the model with questions answered and highlighted, and the robot's photograph of the same view"></canvas>
        <canvas ref={glRef} aria-hidden="true" style={{ opacity: 0 }}></canvas>
        <canvas ref={graphRef} aria-hidden="true"></canvas>
        <div className="pf__tag pf__tag--tree" ref={treeTagRef} aria-hidden="true">
          <span className="pf__mark"></span><span className="pf__line"></span><span className="pf__label mono">Tree</span>
        </div>
        <div className="pf__tag pf__tag--row" ref={rowTagRef} aria-hidden="true">
          <span className="pf__mark"></span><span className="pf__line"></span><span className="pf__label mono">Row</span>
        </div>
        <div className="pf__tag pf__tag--orch" ref={orchTagRef} aria-hidden="true">
          <span className="pf__mark"></span><span className="pf__line"></span><span className="pf__label mono">Orchard</span>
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
