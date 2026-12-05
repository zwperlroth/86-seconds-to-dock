import { CONFIG } from './physics.js?v=12';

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

// Folded solar wings sit inside the station rim. The torn corner is part of
// each panel's silhouette, so sky shows between the exposed cell leads.
function brokenWing(ctx, angle, length, notch) {
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(35, 0);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 1;
  wire(ctx, -10, 0, length + 2, 0);
  ctx.strokeStyle = ink;
  panel(ctx, -4, -3.5, 5, 7, shadow);
  const torn = [[0,-14],[length,-14],[length,-5],[length-3,-6],
    [length-3,-2],[length-notch,-3],[length-notch,3],[length-notch-5,3],
    [length-notch-4,8],[length-13,7],[length-12,13],[0,13]];
  ctx.strokeStyle = ivory;
  plate(ctx, torn, '#383a34');
  ctx.save();
  ctx.clip();
  ctx.lineWidth = .7;
  ctx.strokeStyle = '#de9858';
  for (let x = 2; x < length; x += 5.2) wire(ctx, x, -14, x, 13);
  for (let y = -9; y < 13; y += 5.2) wire(ctx, 0, y, length, y);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = shadow;
  wire(ctx, 0, -13, length, -13);
  wire(ctx, 0, 12, length, 12);
  ctx.restore();
  ctx.strokeStyle = '#a38f74';
  ctx.lineWidth = .65;
  wire(ctx, length-6, -2, length-1, 1);
  wire(ctx, length-notch-5, 5, length-notch-1, 7);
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
  const plateRadius = 100;
  const scale = CONFIG.stationRadius / plateRadius;
  const jawOffset = CONFIG.portHalfWidth / scale;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.15;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Clip the structure first to its circular collision envelope, then carve
  // the straight-sided opening to exactly the width checked by the simulator.
  ctx.beginPath();
  ctx.arc(0, 0, plateRadius, 0, tau);
  ctx.clip();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-110, -110, 220, 220);
  ctx.rect(28, -jawOffset, 82, jawOffset * 2);
  ctx.clip('evenodd');
  brokenWing(ctx, -2.52, 39, 9);
  brokenWing(ctx, -.84, 34, 11);
  brokenWing(ctx, 2.3, 36, 8);
  for (let i = 1; i < 4; i++) radialTruss(ctx, i * Math.PI / 2);
  radialTruss(ctx, .85);

  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ringSector(ctx, -Math.PI, Math.PI, 78.5, plateRadius, shadow);
  for (let i = 0; i < 16; i++) housing(ctx, i);
  for (let i = 1; i < 4; i++) collar(ctx, i * Math.PI / 2);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = .75;
  ctx.beginPath();
  ctx.arc(0, 0, plateRadius - .4, 0, tau);
  ctx.stroke();

  // Parabolic antenna and hinged feed bracket mounted in a free interior bay.
  ctx.save();
  ctx.translate(-24, -59);
  ctx.rotate(-.55);
  ctx.strokeStyle = ink;
  panel(ctx, -2, 4, 4, 12, ivory);
  panel(ctx, -5, 13, 10, 3, shadow);
  ctx.beginPath();
  ctx.moveTo(-10, -3);
  ctx.quadraticCurveTo(0, 12, 10, -3);
  ctx.closePath();
  ctx.fillStyle = ivory;
  ctx.fill(); ctx.stroke();
  ctx.lineWidth = .8;
  ctx.strokeStyle = highlight;
  wire(ctx, -9, -3, 0, -9);
  wire(ctx, 9, -3, 0, -9);
  disc(ctx, 0, -9, 1.1, orange);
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

  // Both jaw faces sit just outside the clear corridor. The stripes terminate
  // at the face rather than overlapping the passage used by the circular hull.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.translate(0, jawOffset);
    ctx.lineWidth = .65;
    ctx.strokeStyle = ink;
    plate(ctx, [[74,.4],[100,.4],[98,8],[78,8],[74,5]], shadow);
    plate(ctx, [[75,.4],[100,.4],[98.4,5.8],[75,5.8]], orange);
    ctx.save();
    ctx.clip();
    ctx.lineWidth = 2.2;
    for (let x = 70; x < 100; x += 5.5) wire(ctx, x,.2,x+3.8,6.2);
    ctx.restore();
    ctx.strokeStyle = highlight;
    ctx.lineWidth = .6;
    wire(ctx, 75, .4, 100, .4);
    ctx.restore();
  }
  ctx.restore();
}

// Four inked exhaust silhouettes share an origin at the nozzle on the aft rim.
const exhaustFrames = [
  { edge: [[0,-2.5],[-4.6,-1.7],[-8,0],[-3.6,1.8],[0,2.5]],
    core: [[0,-1.2],[-3.9,0],[0,1.2]] },
  { edge: [[0,-2.8],[-5.4,-2.1],[-15,-.4],[-7,.8],[-4.4,1.9],[0,2.7]],
    core: [[0,-1.6],[-5.3,-.9],[-10.2,-.1],[-4.2,1.2],[0,1.4]] },
  { edge: [[0,-2.9],[-6,-2.1],[-21,-2.4],[-9,-.1],[-18.5,2.5],[-5,1.8],[0,2.8]],
    core: [[0,-1.5],[-5.2,-1],[-11.8,-1.1],[-6.2,.1],[-9.3,1],[-3.2,1],[0,1.4]] },
  { edge: [[0,-2.5],[-3.7,-2],[-10.7,-.5],[-7,.8],[-3.3,1.5],[0,2.4]],
    core: [[0,-1.4],[-3.8,-.7],[-6.6,0],[-3.2,.95],[0,1.3]] },
];
// Capsule plates and wreck cutouts share this ten-unit drawing scale.
const capsuleArtRadius = 10;
export const capsuleArtScale = CONFIG.shipRadius / capsuleArtRadius;
const artNose = CONFIG.noseOffset / capsuleArtScale;
const flameWidth = 24;
const flameHeight = 8;
const flameScale = 4;
let flameSheet;
function drawExhaust(ctx, frameIndex) {
  if (!flameSheet) {
    flameSheet = document.createElement('canvas');
    flameSheet.width = flameWidth * flameScale * exhaustFrames.length;
    flameSheet.height = flameHeight * flameScale;
    const pen = flameSheet.getContext('2d');
    pen.scale(flameScale, flameScale);
    pen.lineJoin = 'round';
    exhaustFrames.forEach(({ edge, core }, i) => {
      pen.save();
      pen.translate((i+1)*flameWidth-1, flameHeight/2);
      pen.lineWidth = .45;
      pen.strokeStyle = '#f1a757';
      plate(pen, edge, '#e88831');
      pen.strokeStyle = '#fff0bd';
      plate(pen, core, '#fff2ca');
      pen.restore();
    });
  }
  ctx.drawImage(flameSheet, frameIndex * flameWidth * flameScale, 0,
    flameWidth * flameScale, flameSheet.height,
    -capsuleArtRadius - flameWidth + 1, -flameHeight / 2, flameWidth, flameHeight);
}

export function drawCapsule(ctx, thrusting, frameIndex = 0, scale = capsuleArtScale) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  if (thrusting) drawExhaust(ctx, frameIndex);
  // The hull meets its ivory outer keyline at the collision radius. Only the
  // narrow tether ferrule projects beyond it, to the actual firing point.
  ctx.strokeStyle = highlight;
  ctx.lineWidth = .85;
  disc(ctx, 0, 0, capsuleArtRadius - ctx.lineWidth / 2, ink);
  ctx.lineWidth = .55;
  ctx.strokeStyle = ink;
  disc(ctx, .1, 0, 8.45, ivory);
  ringSector(ctx, 2.09, 4.19, 6.95, 8.48, orange);
  panel(ctx, -9.5, -2.45, 2.45, 4.9, ink);
  for (const y of [-1.5, 0, 1.5]) {
    ctx.strokeStyle = shadow;
    wire(ctx, -9.2, y, -7.5, y);
  }
  ctx.strokeStyle = ink;
  plate(ctx, [[-4,-5.8],[2,-5.25],[6.7,-2],[6.7,2],[2,5.25],[-4,5.8]], '#bdad8c');
  plate(ctx, [[-2.8,-4.4],[1.55,-4.1],[5.7,-1.5],[5.7,1.5],[1.55,4.1],[-2.8,4.4]], '#282c28');
  ctx.strokeStyle = '#f9eac7';
  wire(ctx, -1.8, -3.1, 1.2, -2.9);
  ctx.strokeStyle = ink;
  for (const y of [-6.6, 6.6]) {
    disc(ctx, -1.4, y, .48, ink);
    disc(ctx, .5, y, .48, ink);
  }
  panel(ctx, 7.2, -1.7, 2.2, 3.4, orange);
  ctx.lineWidth = .42;
  panel(ctx, 9.5, -.65, artNose-9.7, 1.3, highlight);
  panel(ctx, artNose-1.3, -1.2, 1.1, 2.4, ivory);
  ctx.restore();
}

function suitArm(ctx, side, shoulder, elbow, cloth) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.translate(1.85, -.95);
  ctx.rotate(shoulder);
  plate(ctx, [[-.4,-.8],[1.6,-.65],[1.9,.58],[0,.8]], cloth);
  // One ivory shoulder band makes the turning sleeve legible in flight.
  if (side === 1) {
    ctx.fillStyle = ivory;
    ctx.fillRect(.62, -.65, .62, 1.17);
  }
  ctx.translate(1.65, 0);
  ctx.rotate(elbow);
  plate(ctx, [[-.35,-.57],[1.72,-.48],[1.82,.48],[-.2,.61]], cloth);
  panel(ctx, 1.08, -.51, .5, 1.02, ivory);
  disc(ctx, 1.99, -.06, .57, highlight);
  ctx.restore();
}

function suitLeg(ctx, side, hip, knee, cloth) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.translate(1.04, 1.85);
  ctx.rotate(hip);
  plate(ctx, [[-.82,-.32],[.85,-.32],[.73,1.65],[-.59,1.75]], cloth);
  ctx.translate(0, 1.6);
  ctx.rotate(knee);
  plate(ctx, [[-.62,-.24],[.65,-.18],[.59,1.72],[-.61,1.83]], cloth);
  ctx.fillStyle = ink;
  ctx.fillRect(-.53, -.03, 1.05, .5); // knee pad
  plate(ctx, [[-.64,1.25],[.63,1.21],[1.02,1.64],[.87,2.14],[-.72,2.15]], ivory);
  ctx.restore();
}

export function drawSuit(ctx, dead, elapsed = 0, index = 0) {
  // Art is drawn in a seven-unit radius; the joint angles stay inside the pickup disk.
  const phase = dead ? 0 : elapsed * 3.8 + index * 2.2;
  const cloth = dead ? shadow : '#ff8c32';
  ctx.save();
  ctx.scale(CONFIG.astronautRadius / 7, CONFIG.astronautRadius / 7);
  ctx.rotate(dead ? 1.05 : -.26 + .12 * Math.sin(phase * .5));
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = .49;
  for (const side of [-1, 1]) {
    const swing = Math.sin(phase + side * 1.3);
    const curl = Math.cos(phase + side * .7);
    suitArm(ctx, side, dead ? .75 : -.2 + .65 * swing, dead ? .35 : -.45 + .85 * curl, cloth);
    suitLeg(ctx, side, dead ? -.12 : -.32 - .39 * swing, dead ? .2 : .35 + .55 * curl, cloth);
  }
  // Backpack cylinder and sling. The hose loops to the chest regulator.
  ctx.fillStyle = ivory;
  ctx.beginPath();
  ctx.roundRect(-3.08, -1.68, 1.57, 3.98, .7);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillRect(-3.03, .42, 1.48, .64);
  plate(ctx, [[-2.16,-1.5],[1.92,-1.63],[2.28,-.62],[1.64,2.4],[-1.67,2.51],[-2.31,.28]], cloth);
  ctx.lineWidth = .65;
  wire(ctx, 1.48, -1.34, -.92, 2.2);
  ctx.lineWidth = .24;
  panel(ctx, -.67, -.22, 1.83, 1.07, ivory);
  ctx.fillStyle = ink;
  ctx.fillRect(-.38, .01, .66, .49);
  ctx.fillStyle = dead ? shadow : '#bd4933';
  ctx.fillRect(.49, .03, .42, .45);
  ctx.beginPath(); ctx.moveTo(-2.9, 1.21);
  ctx.bezierCurveTo(-2.75, 3.2, -.84, 2.82, -.48, .85);
  ctx.strokeStyle = ink; ctx.lineWidth = .73; ctx.stroke();
  ctx.strokeStyle = shadow; ctx.lineWidth = .32; ctx.stroke();

  ctx.strokeStyle = ink; ctx.lineWidth = .46;
  disc(ctx, -.05, -3.72, 2.63, highlight);
  plate(ctx, [[-1.75,-4.66],[.75,-5.24],[1.94,-4.38],[1.72,-3.04],[.5,-2.59],[-1.35,-2.96]], '#272f2c');
  // Reflected gold along the visor brow and a dark communications earpiece.
  ctx.fillStyle = dead ? shadow : '#ebb164';
  ctx.beginPath();
  ctx.moveTo(-1.43, -4.47); ctx.lineTo(.66, -4.96);
  ctx.lineTo(1.55, -4.4); ctx.lineTo(-1.18, -3.83);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = .22;
  disc(ctx, -2.01, -3.49, .44, shadow);
  ctx.restore();
}

// Each piece uses normalized coordinates inside its actual collision disk.
const wreckage = [
  [[-.93,-.22],[-.47,-.85],[.25,-.94],[.75,-.58],[.95,.15],
    [.56,.31],[.55,.68],[.22,.94],[-.5,.78],[-.84,.48]],
  [[-.94,-.18],[-.55,-.8],[.03,-.97],[.68,-.69],[.96,-.08],
    [.72,.49],[.36,.89],[-.23,.91],[-.65,.65],[-.88,.36]],
  [[-.96,-.05],[-.62,-.71],[-.14,-.97],[.54,-.79],[.92,-.25],
    [.87,.41],[.37,.87],[-.2,.95],[-.71,.6]],
];

export function drawFragment(ctx, radius, index) {
  const kind = index % wreckage.length;
  ctx.save();
  ctx.scale(radius, radius);
  ctx.lineWidth = .085;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#e7d6b2';
  plate(ctx, wreckage[kind], ['#544e40', '#766c58', '#615a4b'][kind]);
  ctx.clip();
  ctx.strokeStyle = ink;
  ctx.lineWidth = .07;
  if (kind === 0) {
    // Splintered photovoltaic tile, with foil visible at the fracture.
    ctx.rotate(-.38);
    ctx.strokeStyle = '#c38d58';
    for (const k of [-.66,-.33,0,.33,.66]) {
      wire(ctx, k,-1,k,1);
      wire(ctx, -1,k,1,k);
    }
    ctx.strokeStyle = ivory;
    wire(ctx,-.85,-.51,.52,-.86);
    wire(ctx,.21,.61,.56,.29);
  } else if (kind === 1) {
    // A severed pressure collar with a canted, open bore.
    ctx.rotate(-.56);
    ctx.scale(.74,1);
    disc(ctx,.08,-.07,.67,shadow);
    disc(ctx,.12,-.12,.49,'#292b25');
    ctx.strokeStyle = ivory;
    wire(ctx,-.77,.37,-.16,.89);
    wire(ctx,-.66,.28,-.06,.8);
  } else {
    // Riveted insulation skin folded over a dark diagonal crease.
    plate(ctx,[[-1,-.08],[-.15,-1],[.58,-.69],[.14,-.18],[-.32,.1]],shadow);
    plate(ctx,[[-.62,.55],[-.29,.02],[.57,-.59],[.18,-.07],[.47,.68]],'#47463b');
    for (const [x,y] of [[-.5,-.41],[-.2,-.61],[.13,-.75]]) disc(ctx,x,y,.06,ivory);
    ctx.strokeStyle = '#e3a66d';
    wire(ctx,.38,.63,.82,-.13);
  }
  ctx.restore();
}
