export const $ = (s) => document.querySelector(s);
export function rng(n) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
const alphabet = {
  S: "M28 6C4 -5 -3 16 16 20S29 46 3 35",
  N: "M3 39V2L30 39V2",
  A: "M1 39L15 2H19L33 39M7 27H27",
  K: "M4 2V39M31 1L5 22M16 16L32 39",
  E: "M28 2H4V39H29M6 20H24",
  P: "M4 39V2H15C36 2 34 24 16 24H6",
  L: "M3 2V39H27",
  T: "M0 2H31M15 3V39",
};
let letters = "";
["SNAKE", "PLANET"].forEach((w, l) => {
  let paths = w
    .split("")
    .map(
      (k, i) =>
        '<path transform="translate(' +
        [
          [30, 71, 113, 157, 200],
          [13, 53, 86, 129, 171, 209],
        ][l][i] +
        " " +
        ((l ? 82 : 19) + [4, 1, 0, 2, 3, 6][i]) +
        ") rotate(" +
        [-5, -3, 2, 1, 5, 4][i] +
        ' 15 20) translate(3 0) scale(.81 1)" d="' +
        alphabet[k] +
        '"/>',
    )
    .join("");
  letters +=
    '<g stroke-linecap="round" stroke-linejoin="round" fill="none">' +
    [
      [25, "#101332", 5],
      [24, "#101332", 0],
      [14, l ? "#ee8425" : "#a5b6da", 3],
      [13, l ? "#ffda39" : "#fff9e0", 0],
    ]
      .map(
        ([d, c, y]) =>
          '<g transform="translate(0 ' +
          y +
          ')" stroke-width="' +
          d +
          '" stroke="' +
          c +
          '">' +
          paths +
          "</g>",
      )
      .join("") +
    "</g>";
});
$("#brand").innerHTML =
  letters +
  '<g stroke="#151634" stroke-width="4" fill="#ffdc47" stroke-linejoin="round"><path d="M13 10Q15 23 26 25Q15 27 13 39Q11 27 1 25Q11 23 13 10"/><path d="M245 47Q248 59 259 62Q248 64 245 77Q243 64 232 62Q243 58 245 47"/></g>';
const bg = $("#space"),
  c = bg.getContext("2d");
const tau = Math.PI * 2;
function oval(x, y, r, h, col, a = 0) {
  c.beginPath();
  c.ellipse(x, y, r, h, a, 0, tau);
  c.fillStyle = col;
  c.fill();
}
function star(x, y, r, col) {
  c.beginPath();
  for (let j = 0; j < 4; j++) {
    let a = (j * tau) / 4,
      b = a + tau / 4;
    c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    c.quadraticCurveTo(
      x + 0.14 * r * (Math.cos(a) + Math.cos(b)),
      y + 0.14 * r * (Math.sin(a) + Math.sin(b)),
      x + r * Math.cos(b),
      y + r * Math.sin(b),
    );
  }
  c.fillStyle = col;
  c.fill();
}
function planet(x, y, r, sat) {
  c.save();
  c.translate(x, y);
  c.rotate(sat ? -0.43 : 0.44);
  c.scale(r, r);
  c.lineWidth = 0.038;
  c.strokeStyle = "#171839";
  c.save();
  oval(0, 0, 1, 1, sat ? "#ff9960" : "#a199ed");
  c.clip();
  if (sat)
    for (const [y, h, col] of [
      [-0.71, 0.12, "#ffb568"],
      [-0.5, 0.055, "#ffd27b"],
      [-0.22, 0.2, "#ffbe6b"],
      [0.1, 0.06, "#fd7757"],
      [0.39, 0.11, "#ffce76"],
      [0.7, 0.055, "#ffdf9b"],
    ]) {
      c.beginPath();
      c.moveTo(-1.2, y);
      c.quadraticCurveTo(0, y + 0.21, 1.2, y);
      c.lineWidth = h;
      c.strokeStyle = col;
      c.stroke();
    }
  else
    for (let [u, v, w] of [
      [-0.42, -0.35, 0.26],
      [0.45, 0.23, 0.24],
      [-0.25, 0.62, 0.13],
      [0.16, -0.57, 0.11],
      [-0.58, 0.14, 0.09],
      [0.65, -0.28, 0.08],
    ]) {
      oval(u, v + 0.04, w * 0.91, w, "#cfcaff", -0.4);
      oval(u, v, w * 0.91, w, "#7268ca", -0.4);
      oval(u, v + 0.05, w * 0.85, w * 0.85, "#837adb", -0.4);
    }
  let grad = c.createRadialGradient(-0.32, -0.45, 0.2, -0.28, -0.28, 1.25);
  grad.addColorStop(0, "#fff9c452");
  grad.addColorStop(0.54, "#ffffff00");
  grad.addColorStop(0.72, sat ? "#d6385350" : "#37319066");
  grad.addColorStop(0.73, sat ? "#cd315a85" : "#44389b99");
  grad.addColorStop(1, "#2b25648a");
  oval(0, 0, 1, 1, grad);
  c.restore();
  if (sat)
    for (let [w, col] of [
      [0.22, "#eb7840"],
      [0.15, "#ffcf73"],
      [0.065, "#fff2aa"],
    ]) {
      c.beginPath();
      c.ellipse(0, 0, 1.56, 0.37, 0, -0.82, Math.PI + 0.82);
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    }
  c.restore();
}
export function backdrop(W, H, x, y, R) {
  let random = rng(1242),
    d = Math.min(devicePixelRatio, 2),
    m = W < 760,
    s = Math.min(W / 1160, H / 790);
  bg.width = W * d;
  bg.height = H * d;
  c.scale(d, d);
  const glow = c.createRadialGradient(x, y, R * 0.92, x, y, R * 1.23);
  glow.addColorStop(0, "#7de6ff80");
  glow.addColorStop(0.48, "#5a9cff35");
  glow.addColorStop(1, "#5abeff00");
  oval(x, y, R * 1.24, R * 1.24, glow);
  for (let i = 0; i < (W * H) / 1660; i++) {
    let X = W * random(),
      Y = H * random(),
      r = (0.46 + random() ** 4 * 1.55) * Math.max(0.78, s);
    c.globalAlpha = 0.22 + random() * 0.65;
    oval(X, Y, r, r, random() < 0.6 ? "#b3bdff" : "white");
  }
  c.globalAlpha = 1;
  for (let [u, v, r, a] of [
    [0.075, 0.44, 7, 1],
    [0.19, 0.284, 9, 0],
    [0.259, 0.74, 8, 1],
    [0.068, 0.88, 5, 0],
    [0.348, 0.157, 5, 1],
    [0.711, 0.164, 9, 0],
    [0.916, 0.501, 8, 0],
    [0.81, 0.68, 7, 1],
    [0.706, 0.86, 6, 0],
    [0.935, 0.878, 10, 1],
    [0.24, 0.53, 4, 0],
    [0.3, 0.93, 4, 0],
    [0.844, 0.92, 3, 0],
    [0.969, 0.317, 5, 1],
    [0.589, 0.935, 6, 1],
    [0.653, 0.044, 5, 0],
  ]) {
    star(W * u, H * v, r * Math.max(0.68, s), a ? "#ffe58a" : "#ebf6ff");
  }
  if (!m) {
    c.save();
    c.strokeStyle = "#abbdff50";
    c.setLineDash([4 * s, 10 * s]);
    c.lineCap = "round";
    c.lineWidth = 1.8 * s;
    c.beginPath();
    c.ellipse(x, y, Math.max(W * 0.395, R * 1.38), R * 0.72, -0.32, 0, tau);
    c.stroke();
    c.restore();
    for (let [u, v, z] of [
      [0.225, 0.39, 95],
      [0.846, 0.805, 122],
      [0.739, 0.087, 74],
    ]) {
      c.save();
      c.translate(u * W, v * H);
      c.rotate(-0.61);
      let g = c.createLinearGradient(0, 0, z * s, 0);
      g.addColorStop(0, "#a6e0ffad");
      g.addColorStop(1, "#8fafff00");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -1.8 * s);
      c.lineTo(z * s, 0);
      c.lineTo(0, 1.8 * s);
      c.fill();
      oval(0, 0, 2 * s, 2 * s, "#ceefff");
      c.restore();
    }
    planet(0.139 * W, 0.723 * H, 40 * s, true);
    planet(0.867 * W, 0.307 * H, 31 * s, false);
  } else {
    planet(0.13 * W, 0.76 * H, 0.053 * W, true);
    planet(0.88 * W, 0.26 * H, 0.043 * W, false);
  }
}
