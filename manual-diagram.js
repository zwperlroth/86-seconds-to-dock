import { drawCapsule, drawSuit } from './flight-art.js';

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
ctx.translate(154, 119);
ctx.scale(2.6, 2.6);
drawSuit(ctx, false);
ctx.restore();
guide(55, 142, 'SHIP');
guide(119, 145, 'ASTRONAUT');
arrow(208, 55, 96);
arrow(208, 119, 96);
ctx.fillStyle = cream;
ctx.font = '11px monospace';
ctx.fillText('TRAVEL', 208, 35);
