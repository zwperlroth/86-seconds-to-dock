// Vector artwork in local world coordinates. The caller places and rotates each piece.
const ink = '#28241e';
const ivory = '#e7d6b2';
const shadow = '#ac9b7e';
const highlight = '#fae8c5';
const orange = '#e88432';
const tau = Math.PI * 2;

function plate(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
}

function wire(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function ringSector(ctx, start, end, inner, outer, fill) {
  ctx.beginPath();
  ctx.arc(0, 0, outer, start, end);
  ctx.arc(0, 0, inner, end, start, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function housing(ctx, index) {
  ctx.save();
  ctx.rotate(index * tau / 16);
  ctx.lineWidth = 1;
  ringSector(ctx, -.188, .188, 79, 101, index % 3 ? ivory : '#cfbb97');
  ringSector(ctx, -.174, .174, 96, 98.7, highlight);
  ringSector(ctx, -.166, .166, 80.4, 83, shadow);
  if (index % 4 === 1) {
    ringSector(ctx, -.11, -.057, 83.6, 95.5, orange);
    panel(ctx, 85, 4, 7, 6, shadow);
    panel(ctx, 87, 5, 3, 4, ink);
  } else {
    ctx.lineWidth = .65;
    panel(ctx, 85, -9, 8, 18, ivory);
    panel(ctx, 87, -5, 3.5, 10, index % 2 ? ink : shadow);
  }
  ctx.fillStyle = ink;
  for (const y of [-12.5, 12.5]) {
    ctx.fillRect(85, y, 1.2, 1.3);
    ctx.fillRect(93, y, 1.2, 1.3);
  }
  ctx.restore();
}

function solarArray(ctx, angle, wingLength) {
  ctx.save();
  ctx.rotate(angle);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.25;
  panel(ctx, 99, -2, 14, 4, shadow);
  panel(ctx, 104, -4, 3, 8, ivory);
  ctx.translate(112, 0);
  ctx.rotate(.1);
  panel(ctx, 0, -13, wingLength, 26, ivory);
  panel(ctx, 1.4, -11.5, wingLength - 2.8, 23, '#393831');
  ctx.strokeStyle = '#da9451';
  ctx.lineWidth = .66;
  for (let x = 4.8; x < wingLength - 2; x += 4.8) wire(ctx, x, -11, x, 11);
  for (let y = -7; y < 11; y += 4.7) wire(ctx, 2, y, wingLength - 2, y);
  ctx.restore();
}

function radialTruss(ctx, angle) {
  ctx.save();
  ctx.rotate(angle);
  panel(ctx, 20, -4.8, 64, 9.6, shadow);
  panel(ctx, 25, -3, 48, 6, ink);
  ctx.strokeStyle = ivory;
  ctx.lineWidth = .65;
  for (let x = 27; x < 70; x += 6) {
    wire(ctx, x, -3, x, 3);
    wire(ctx, x, 3, x + 5, -3);
  }
  ctx.strokeStyle = ink;
  panel(ctx, 70, -6.3, 8, 12.6, ivory);
  panel(ctx, 22, -5.6, 6, 11.2, ivory);
  ctx.restore();
}

function collar(ctx, angle) {
  ctx.save();
  ctx.rotate(angle);
  plate(ctx, [[78,-10],[82,-14],[100,-15],[104,-10],[104,10],[100,15],[82,14],[78,10]], ivory);
  panel(ctx, 84, -11, 12, 22, '#e4cba4');
  ctx.fillStyle = orange;
  ctx.fillRect(91, -10.5, 2, 21);
  for (const y of [-10,10]) {
    disc(ctx, 81, y, .52, ink);
    disc(ctx, 99, y, .6, ink);
  }
  panel(ctx, 104, -5, 4.8, 10, shadow);
  ctx.restore();
}

export function drawOrbitalPlate(ctx) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.15;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Cut the radial approach corridor through the rim and its supporting truss.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-160, -160, 320, 320);
  ctx.rect(28, -18, 132, 36);
  ctx.clip('evenodd');
  solarArray(ctx, -2.64, 37);
  solarArray(ctx, -.74, 25);
  solarArray(ctx, 2.2, 29);
  for (let i = 1; i < 4; i++) radialTruss(ctx, i * Math.PI / 2);
  radialTruss(ctx, .85);

  for (let i = 0; i < 16; i++) housing(ctx, i);
  for (let i = 1; i < 4; i++) collar(ctx, i * Math.PI / 2);

  // Communications mast, dish and parallel feed lines.
  panel(ctx, -14, -108, 28, 8, ivory);
  panel(ctx, 8, -136, 1.6, 28, ivory);
  panel(ctx, 3.4, -127, 1.5, 19, shadow);
  panel(ctx, 2, -125, 8.4, 1.7, ivory);
  panel(ctx, -12, -114, 4, 6, shadow);
  ctx.save();
  ctx.translate(-11, -118);
  ctx.rotate(-.75);
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = ivory;
  ctx.fill(); ctx.stroke();
  ctx.lineWidth = .7;
  wire(ctx, -7.5, 0, 0, -3.5);
  wire(ctx, 7.5, 0, 0, -3.5);
  ctx.restore();

  // Hub, viewport and segmented access flange.
  disc(ctx, 0, 0, 27.5, shadow);
  disc(ctx, 0, 0, 25.4, ivory);
  ctx.lineWidth = .75;
  ringSector(ctx, -2.87, -1.94, 21.4, 23.2, orange);
  ringSector(ctx, -1.1, -.5, 21.4, 23.2, ink);
  ringSector(ctx, .17, 1.18, 21.4, 23.2, orange);
  ringSector(ctx, 2.49, 2.96, 21.4, 23.2, ink);
  disc(ctx, 0, 0, 17.6, '#e9d9bb');
  panel(ctx, -5.1, -5.1, 10.2, 10.2, shadow);
  panel(ctx, -3.4, -3.4, 6.8, 6.8, ink);
  ctx.fillStyle = highlight;
  ctx.fillRect(-1.8, -2, 1.6, 1.6);

  ctx.restore();

  // Opposed safety-striped jaws mark the mouth of the approach corridor.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    plate(ctx, [[76,18],[98,18],[97,23],[77,23]], shadow);
    plate(ctx, [[77,18],[98,18],[97,21.8],[77,21.8]], orange);
    for (let x = 77; x < 95; x += 5) {
      plate(ctx, [[x,18],[x+1.5,18],[x+4.3,21.8],[x+2.8,21.8]], ink);
    }
    panel(ctx, 77, 23.3, 4.5, 2, highlight);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCapsule(ctx, thrusting) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = .65;
  ctx.lineJoin = 'round';
  if (thrusting) {
    plate(ctx, [[-8,-3],[-15,-1.8],[-21,0],[-15,1.8],[-8,3]], orange);
    plate(ctx, [[-8,-1.3],[-16,0],[-8,1.3]], highlight);
  }
  panel(ctx, -10, -4.2, 3.7, 8.4, shadow);
  ctx.beginPath();
  ctx.moveTo(-6.8, -8.6);
  ctx.bezierCurveTo(-4, -10.2, 3.5, -9.8, 8.8, -5);
  ctx.lineTo(13, -2.3); ctx.lineTo(13, 2.3); ctx.lineTo(8.8, 5);
  ctx.bezierCurveTo(2, 9.8, -4.5, 10.2, -6.8, 8.6);
  ctx.quadraticCurveTo(-10.8, 0, -6.8, -8.6);
  ctx.closePath(); ctx.fillStyle = ivory; ctx.fill(); ctx.stroke();
  plate(ctx, [[-6,-8.6],[-4.5,-9],[-4.5,9],[-6,8.6]], orange);
  wire(ctx, -1, -9.1, -.3, 9);
  plate(ctx, [[2.1,-4.3],[6.8,-2.7],[8.4,0],[6.8,2.7],[2.1,4.3]], ink);
  wire(ctx, 10, -3.8, 10, 3.8);
  panel(ctx, 12.1, -1.5, 2.9, 3, highlight);
  ctx.fillStyle = ink;
  for (const y of [-6.6, 6.6]) ctx.fillRect(-3.2, y, 1.2, .8);
  ctx.restore();
}

export function drawSuit(ctx, dead) {
  ctx.save();
  ctx.rotate(.26);
  ctx.lineJoin = 'round';
  ctx.lineWidth = .6;
  ctx.strokeStyle = ink;
  const suit = dead ? shadow : orange;
  panel(ctx, -4, -2.4, 2.4, 5.1, ivory);
  plate(ctx, [[-2,-1],[1.8,-1.1],[2.1,2.3],[.3,3],[-2.5,2]], suit);
  plate(ctx, [[-2,1.6],[-.3,2.5],[-1.7,5.4],[-3.7,5.9],[-4,4.9],[-2.7,4.1]], suit);
  plate(ctx, [[.3,2.3],[1.9,2],[2.8,4],[2.3,5.7],[.8,5.6],[1.1,4.2]], suit);
  plate(ctx, [[1.4,-.9],[3,.3],[4.5,-.6],[5.1,.4],[3.1,2],[1.4,1]], suit);
  disc(ctx, -.1, -2.6, 2.45, highlight);
  plate(ctx, [[-.5,-4],[1.3,-4],[2.1,-2.8],[1.7,-1.6],[.2,-1.7]], ink);
  ctx.restore();
}
