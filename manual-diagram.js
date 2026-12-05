import { CONFIG } from './physics.js?v=12';
import { drawCapsule, drawSuit, drawOrbitalPlate } from './flight-art.js?v=12';

const canvas = document.querySelector('#manualDiagram');
const ctx = canvas.getContext('2d');
const cream = '#e8d9b4';
const orange = '#ef9d60';
ctx.scale(2, 2);

function arrow(x, y, length) {
  ctx.strokeStyle = orange;
  ctx.fillStyle = orange;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + length - 6, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + length, y);
  ctx.lineTo(x + length - 9, y - 4);
  ctx.lineTo(x + length - 9, y + 4);
  ctx.fill();
}

function guide(y, objectX, name) {
  ctx.strokeStyle = '#adac9070';
  ctx.lineWidth = 0.75;
  ctx.setLineDash([2, 4]);
  ctx.beginPath();
  ctx.moveTo(20, y);
  ctx.lineTo(objectX - 26, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 12px monospace';
  const labelWidth = ctx.measureText(name).width;
  ctx.fillStyle = '#242a24';
  ctx.fillRect(19, y - 8, labelWidth + 10, 15);
  ctx.fillStyle = cream;
  ctx.fillText(name, 20, y + 4);
}

ctx.save();
ctx.translate(154, 55);
ctx.scale(2.25, 2.25);
drawCapsule(ctx, false);
ctx.restore();
ctx.save();
ctx.translate(154, 139);
ctx.scale(2.6, 2.6);
drawSuit(ctx, false);
ctx.restore();
guide(55, 142, 'SHIP');
guide(139, 120, 'ASTRONAUT');
arrow(208, 55, 96);
arrow(208, 139, 96);
ctx.fillStyle = cream;
ctx.font = '11px monospace';
ctx.fillText('TRAVEL', 208, 35);

// Enlarge the angular lead on this teaching plate so the two port positions
// remain distinct at manual size. In flight the amber marker uses the real rate.
function drawDockingDiagram() {
  const pen = document.querySelector('#dockDiagram').getContext('2d');
  pen.scale(2, 2);
  const hub = { x: 77, y: 81 };
  const rim = 55;
  const currentAngle = -0.62;
  const nowX = hub.x + rim * Math.cos(currentAngle);
  const nowY = hub.y + rim * Math.sin(currentAngle);
  const futureX = hub.x + rim;

  pen.save();
  pen.translate(hub.x, hub.y);
  pen.rotate(currentAngle);
  pen.scale(rim / CONFIG.stationRadius, rim / CONFIG.stationRadius);
  drawOrbitalPlate(pen);
  pen.restore();

  // Show the angular sweep, then the ship's straight coasting path to arrival.
  pen.lineWidth = 1.5;
  pen.strokeStyle = orange;
  pen.setLineDash([2, 3]);
  pen.beginPath();
  pen.arc(hub.x, hub.y, rim, currentAngle, 0);
  pen.stroke();
  pen.strokeStyle = cream;
  pen.beginPath();
  pen.moveTo(270, hub.y);
  pen.lineTo(futureX, hub.y);
  pen.stroke();
  pen.setLineDash([]);
  // The arrow tip meets the amber ring when the two forecasts coincide.
  pen.fillStyle = '#242a24';
  pen.strokeStyle = orange;
  pen.beginPath();
  pen.arc(futureX, hub.y, 8, 0, 2 * Math.PI);
  pen.fill();
  pen.stroke();
  pen.strokeStyle = cream;
  pen.beginPath();
  pen.moveTo(futureX + 6, hub.y - 4);
  pen.lineTo(futureX, hub.y);
  pen.lineTo(futureX + 6, hub.y + 4);
  pen.stroke();

  pen.save();
  pen.translate(290, hub.y);
  pen.rotate(Math.PI);
  pen.scale(1.8, 1.8);
  drawCapsule(pen, false);
  pen.restore();

  pen.strokeStyle = cream;
  pen.beginPath();
  pen.moveTo(250, hub.y);
  pen.lineTo(218, hub.y);
  pen.lineTo(224, hub.y - 3);
  pen.moveTo(218, hub.y);
  pen.lineTo(224, hub.y + 3);
  pen.stroke();
  pen.fillStyle = cream;
  pen.font = 'bold 12px monospace';
  pen.fillText('NOSE INWARD', 186, hub.y - 12);

  function callout(x, y, endX, endY, text, color) {
    pen.strokeStyle = color;
    pen.lineWidth = .85;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(endX - 8, endY);
    pen.lineTo(endX, endY);
    pen.stroke();
    pen.fillStyle = color;
    pen.fillText(text, endX + 5, endY + 4);
  }
  callout(nowX + 3, nowY - 3, 161, 28, 'PORT NOW', cream);
  callout(futureX + 5, hub.y + 8, 163, 110, 'PORT +3 s', orange);
  pen.fillStyle = '#c1b89c';
  pen.font = 'italic 11px Georgia, serif';
  pen.fillText('Port rotation enlarged for clarity.', 168, 136);
}
drawDockingDiagram();

// A copperplate-style station engraving is also the cover's mission emblem.
const seal = document.querySelector('#coverSeal').getContext('2d');
seal.scale(2, 2);
seal.translate(155, 130);
seal.strokeStyle = '#a39270';
seal.lineWidth = .7;
for (const radius of [110, 114]) {
  seal.beginPath();
  seal.arc(0, 0, radius, 0, 2 * Math.PI);
  seal.stroke();
}
for (let i = 0; i < 60; i++) {
  seal.rotate(Math.PI / 30);
  seal.beginPath();
  seal.moveTo(114, 0);
  seal.lineTo(i % 5 === 0 ? 123 : 117, 0);
  seal.stroke();
}
seal.rotate(-Math.PI / 5);
drawOrbitalPlate(seal);

const openButton = document.querySelector('#openManual');
const book = document.querySelector('#fieldBook');
openButton.addEventListener('click', () => {
  book.showModal();
  book.scrollTop = 0;
});
book.addEventListener('close', () => openButton.focus({ preventScroll: true }));
