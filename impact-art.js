import { capsuleArtScale, drawCapsule } from './flight-art.js?v=11';

const tau = Math.PI * 2;
const blood = ['#b93b3a', '#dd5047', '#972e37', '#eb7062'];

// Cut along the painted capsule's window frame, engine collar and hatch.
// Each clip stays in ship-local coordinates as its piece spins about its own center.
const wreck = [
  { pivot: [1, 0], drift: [4, 18], spin: -2.3,
    outline: [[-4,-5.8],[2,-5.25],[6.7,-2],[6.7,2],[2,5.25],[-4,5.8]] },
  { pivot: [-1, -7], drift: [9, -37], spin: 4.4,
    outline: [[-11,-11],[6.7,-11],[6.7,-2],[2,-5.25],[-4,-5.8],[-4,-1.5],[-7,-3.5],[-11,-3.5]] },
  { pivot: [-1, 7], drift: [-13, 31], spin: 3.1,
    outline: [[-11,11],[6.7,11],[6.7,2],[2,5.25],[-4,5.8],[-4,1.5],[-7,3.5],[-11,3.5]] },
  { pivot: [-8, 0], drift: [-34, -10], spin: -4.5,
    outline: [[-11,-3.5],[-7,-3.5],[-4,-1.5],[-4,1.5],[-7,3.5],[-11,3.5]] },
  { pivot: [8, 0], drift: [29, -13], spin: 3.6,
    outline: [[6.7,-11],[9.5,-11],[9.5,11],[6.7,11]] },
  { pivot: [12, 0], drift: [43, 12], spin: -5.2,
    outline: [[9.5,-2],[16,-2],[16,2],[9.5,2]] },
];

export function drawShipImpact(ctx, impact, age) {
  ctx.save();
  ctx.translate(impact.x + impact.vx * age, impact.y + impact.vy * age);
  ctx.rotate(impact.heading);
  ctx.scale(capsuleArtScale, capsuleArtScale);
  for (const { pivot, drift, spin, outline } of wreck) {
    ctx.save();
    ctx.translate(pivot[0] + drift[0] * age, pivot[1] + drift[1] * age);
    ctx.rotate(spin * age);
    ctx.translate(-pivot[0], -pivot[1]);
    ctx.beginPath();
    ctx.moveTo(...outline[0]);
    for (let i = 1; i < outline.length; i++) ctx.lineTo(...outline[i]);
    ctx.closePath();
    ctx.clip();
    drawCapsule(ctx, false, 0, 1);
    ctx.restore();
  }

  // Bits of insulation and glowing metal fan out faster than the hull plates.
  ctx.globalAlpha *= Math.max(0, 1 - age);
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4;
    const distance = 3 + age * (24 + i * 17 % 42);
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(distance, 0);
    ctx.rotate(age * ((i % 7) - 3));
    ctx.fillStyle = i % 3 === 0 ? '#fae8c5' : '#ed944c';
    ctx.fillRect(-1.5, -.55, 2 + (i % 3), 1.1);
    ctx.restore();
  }
  ctx.restore();
}

export function drawSuitImpact(ctx, impact, age) {
  if (age >= 1) return;
  ctx.save();
  ctx.translate(impact.x + impact.vx * age, impact.y + impact.vy * age);
  ctx.rotate(impact.heading);
  ctx.globalAlpha *= Math.min(1, (1 - age) * 2.2);
  for (let i = 0; i < 24; i++) {
    // Most of the spray follows the blow; a few beads scatter sideways.
    const angle = i % 4 === 0 ? i * 2.4 : Math.sin(i * 2.4) * 1.13;
    const speed = 9 + (i * 23 % 40);
    const distance = (i % 5) + speed * age;
    const size = .65 + (i * 11 % 9) * .16;
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = blood[i % blood.length];
    ctx.beginPath();
    ctx.ellipse(distance, (i % 3) - 1, size * (1.8 - .6 * age), size, 0, 0, tau);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
