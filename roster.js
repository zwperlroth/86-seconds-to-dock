import { LEVELS, isUnlocked } from './campaign.js?v=16';
import { createMission } from './layouts.js?v=16';
import { CONFIG } from './physics.js?v=16';

import { drawStationCourse } from './camera.js?v=16';

function drawChart(canvas, level) {
  const state = createMission({ level, layout: 0, turn: 0 });
  const ctx = canvas.getContext('2d');
  const { worldWidth: width, worldHeight: height } = state;
  const { boundaryInset, stationRadius } = CONFIG;
  ctx.scale(canvas.width / width, canvas.height / height);
  const symbolScale = width / CONFIG.width;

  ctx.fillStyle = '#202c29';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#394a42';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 100; x < width; x += 100) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 100; y < height; y += 100) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  ctx.strokeStyle = '#827f67';
  ctx.lineWidth = 3;
  ctx.strokeRect(boundaryInset, boundaryInset, width - 2 * boundaryInset, height - 2 * boundaryInset);

  const { x, y, angle } = state.station;
  if (state.station.vx || state.station.vy) {
    const scale = canvas.width / width;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawStationCourse(ctx, state.station, x * scale, y * scale, scale, state.oxygen);
    ctx.restore();
  }
  ctx.strokeStyle = '#cabf9f';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(x, y, stationRadius, angle + .25, angle + 2 * Math.PI - .25);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let n = 0; n < 4; n++) {
    const a = angle + (n + .5) * Math.PI / 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + stationRadius * Math.cos(a), y + stationRadius * Math.sin(a));
  }
  ctx.stroke();
  ctx.fillStyle = '#cabf9f';
  ctx.beginPath(); ctx.arc(x, y, 16, 0, 2 * Math.PI); ctx.fill();

  ctx.fillStyle = '#ada789';
  for (const part of state.debris) {
    ctx.save(); ctx.translate(part.x, part.y); ctx.rotate(Math.PI / 4);
    ctx.scale(symbolScale, symbolScale); ctx.fillRect(-8, -8, 16, 16); ctx.restore();
  }
  for (const suit of state.astronauts) {
    ctx.strokeStyle = '#ffb06e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(suit.x, suit.y);
    ctx.lineTo(suit.x + suit.vx * 13, suit.y + suit.vy * 13);
    ctx.stroke();
    ctx.fillStyle = '#ff9e54';
    ctx.beginPath(); ctx.arc(suit.x, suit.y, 16 * symbolScale, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.translate(state.x, state.y); ctx.rotate(state.heading); ctx.scale(symbolScale, symbolScale);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-16, 15); ctx.lineTo(-10, 0);
  ctx.lineTo(-16, -15); ctx.closePath(); ctx.fill();
}

function textSpan(className, value) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = value;
  return span;
}

export function renderRoster(completed, best, playtest, onLaunch) {
  const list = document.getElementById('rosterEntries');
  document.getElementById('playtestStamp').hidden = !playtest;
  list.replaceChildren();
  for (const level of LEVELS) {
    const open = isUnlocked(level.id, completed, playtest);
    const cleared = completed.includes(level.id);
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'roster-entry';
    button.disabled = !open;

    const chart = document.createElement('canvas');
    chart.width = 350; chart.height = 210;
    chart.className = 'roster-chart';
    chart.setAttribute('aria-hidden', 'true');
    drawChart(chart, level.id);

    const copy = document.createElement('span');
    copy.className = 'roster-copy';
    copy.append(textSpan('roster-index', 'Level ' + level.id),
      textSpan('roster-name', level.name), textSpan('roster-brief', level.brief));
    const orders = document.createElement('span');
    orders.className = 'roster-orders';
    orders.append(textSpan('roster-quota', 'Return ' + level.quota + ' of ' + level.crew));
    orders.append(textSpan('roster-best', level.thrust + ' u/s² · ' + level.burnSeconds + ' s burn'));
    if (cleared) orders.append(textSpan('roster-cleared', '✓ Cleared'));
    if (best[level.id] > 0) orders.append(textSpan('roster-best', 'Best ' + best[level.id] + ' / ' + level.crew));
    if (!open) {
      const next = LEVELS.find(entry => !completed.includes(entry.id));
      orders.append(textSpan('roster-locked', 'Next prerequisite · Level ' + next.id));
    }
    const arrow = textSpan('roster-arrow', open ? '→' : '—');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(chart, copy, orders, arrow);
    button.addEventListener('click', () => onLaunch(level.id));
    item.append(button);
    list.append(item);
  }
}
