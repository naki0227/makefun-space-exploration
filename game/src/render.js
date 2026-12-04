// Canvas 2D renderer: the star system with a camera that follows the ship, the HUD
// (fuel, hull, credits, ore, survey, minimap, discovery log), and the title / pause /
// docked / win / game-over screens. All drawing is vector shapes and gradients, no assets.
import { ECONOMY, PALETTE, STAR, STATIONS, VIEW } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_DOCKED = 3;
export const SCREEN_WIN = 4;
export const SCREEN_OVER = 5;

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let camX = 0;
  let camY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  /** Convert a pointer position on the canvas (CSS pixels) to world coordinates. */
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return {
      x: camX + (px - offsetX - (VIEW.width * scale) / 2) / scale,
      y: camY + (py - offsetY - (VIEW.height * scale) / 2) / scale,
    };
  }

  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${label} ${value}`, x + 6, y + h / 2 + 0.5);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawStarfield() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawWorld(world, time) {
    const s = world.state;
    camX = s.ship.x;
    camY = s.ship.y;
    ctx.save();
    ctx.translate(offsetX + (VIEW.width * scale) / 2, offsetY + (VIEW.height * scale) / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    // Orbit rings.
    ctx.strokeStyle = 'rgba(140,170,220,0.10)';
    ctx.lineWidth = 1;
    for (const p of s.planets) {
      ctx.beginPath();
      ctx.arc(STAR.x, STAR.y, p.orbit, 0, TAU);
      ctx.stroke();
    }
    // Asteroid belt band.
    ctx.strokeStyle = 'rgba(160,150,130,0.10)';
    ctx.lineWidth = 260;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, 2770, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1;

    // The star.
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, STAR.radius * 0.4, STAR.x, STAR.y, STAR.radius * 2.6);
    glow.addColorStop(0, 'rgba(255,190,90,0.55)');
    glow.addColorStop(0.5, 'rgba(255,94,58,0.16)');
    glow.addColorStop(1, 'rgba(255,94,58,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * 2.6, 0, TAU);
    ctx.fill();
    const core = ctx.createRadialGradient(STAR.x - 30, STAR.y - 30, 10, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, PALETTE.starCore);
    core.addColorStop(0.55, PALETTE.starMid);
    core.addColorStop(1, PALETTE.starEdge);
    circle(STAR.x, STAR.y, STAR.radius, core);
    ctx.strokeStyle = 'rgba(255,120,60,0.35)';
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.dangerRadius, 0, TAU);
    ctx.setLineDash([6, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Planets.
    for (const p of s.planets) {
      const pos = world.planetPos(p);
      const g = ctx.createRadialGradient(pos.x - p.size * 0.35, pos.y - p.size * 0.35, p.size * 0.1, pos.x, pos.y, p.size);
      g.addColorStop(0, p.glow);
      g.addColorStop(0.6, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0.55)');
      circle(pos.x, pos.y, p.size, g);
      ctx.strokeStyle = p.scanned ? 'rgba(126,231,135,0.85)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = p.scanned ? 2 : 1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size + 3, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 1;
      // Surface detail: a couple of darker patches.
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      circle(pos.x - p.size * 0.3, pos.y + p.size * 0.2, p.size * 0.28, 'rgba(0,0,0,0.22)');
      circle(pos.x + p.size * 0.35, pos.y - p.size * 0.3, p.size * 0.18, 'rgba(0,0,0,0.18)');
      if (p.scanned || Math.hypot(s.ship.x - pos.x, s.ship.y - pos.y) < 500) {
        ctx.fillStyle = p.scanned ? '#a9ecc0' : PALETTE.text;
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${p.name}${p.scanned ? ' ✓' : ''}`, pos.x, pos.y - p.size - 12);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText(p.kind, pos.x, pos.y + p.size + 16);
      }
      // Scan progress ring.
      if (world.state.scanning === p) {
        ctx.strokeStyle = PALETTE.shipAccent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, p.size + 12, -Math.PI / 2, -Math.PI / 2 + TAU * world.state.scanProgress);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }

    // Asteroids.
    for (const r of s.rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * TAU;
        const rr = r.r * (0.75 + 0.25 * Math.sin(i * 2.7));
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = r.ore ? '#8a6d2f' : '#5a6068';
      ctx.fill();
      ctx.strokeStyle = r.ore ? PALETTE.gold : '#3a3f47';
      ctx.stroke();
      if (r.ore) {
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Stations.
    for (const st of STATIONS) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(time * 0.15);
      ctx.strokeStyle = '#9fb6d8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, st.radius, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, st.radius * 0.55, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#cdd9ea';
      circle(st.x, st.y, 7, '#cdd9ea');
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.name, st.x, st.y - st.radius - 12);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('station — press E to dock', st.x, st.y + st.radius + 16);
    }

    // Found anomalies.
    for (const a of s.anomalies) {
      if (!a.found) continue;
      ctx.save();
      ctx.translate(a.x, a.y);
      const pulse = 1 + 0.12 * Math.sin(time * 2);
      ctx.strokeStyle = '#c792ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16 * pulse, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#e6ccff';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆ ' + a.name, 0, -26);
      ctx.restore();
    }

    // Waypoint.
    if (s.waypoint) {
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.ship.x, s.ship.y);
      ctx.lineTo(s.waypoint.x, s.waypoint.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const pr = 10 + 3 * Math.sin(time * 4);
      ctx.beginPath();
      ctx.arc(s.waypoint.x, s.waypoint.y, pr, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = PALETTE.waypoint;
      ctx.beginPath();
      ctx.arc(s.waypoint.x, s.waypoint.y, 3, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 1;
    }

    // The ship.
    const sh = s.ship;
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.angle);
    const thrusting = Math.hypot(sh.vx, sh.vy) > 30 && sh.fuel > 0;
    if (thrusting) {
      const fl = 12 + 6 * Math.sin(time * 30);
      ctx.fillStyle = 'rgba(255,170,60,0.9)';
      ctx.beginPath();
      ctx.moveTo(-12, 5);
      ctx.lineTo(-12 - fl, 0);
      ctx.lineTo(-12, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipAccent;
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawHud(world, time) {
    const s = world.state;
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Top-left resource panel.
    panel(12, 12, 250, 108);
    bar(22, 22, 150, 16, s.ship.fuel / 100, s.ship.fuel < 25 ? PALETTE.warn : PALETTE.fuel, 'FUEL', `${Math.round(s.ship.fuel)}`);
    bar(22, 44, 150, 16, s.ship.hull / 100, s.ship.hull < 30 ? PALETTE.warn : PALETTE.hull, 'HULL', `${Math.round(s.ship.hull)}`);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${s.credits} cr`, 22, 78);
    ctx.fillText(`⬢ Ore ${s.ore}`, 110, 78);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Survey ${Math.round(s.survey)}%  (${s.scansDone}/7 planets · ${s.anomalyCount}/3 anomalies)`, 22, 102);

    // Top-right objective.
    panel(VIEW.width - 312, 12, 300, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('MISSION — chart the whole system', VIEW.width - 300, 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    const mm = String(Math.floor(s.elapsed / 60)).padStart(2, '0');
    const ss = String(Math.floor(s.elapsed % 60)).padStart(2, '0');
    ctx.fillText(`Time ${mm}:${ss}   ·   Score ${Math.round(s.survey * 10 + s.credits + s.ore * 5)}`, VIEW.width - 300, 54);

    // Minimap.
    const mapSize = 150;
    const mapX = 12;
    const mapY = VIEW.height - mapSize - 12;
    panel(mapX - 6, mapY - 6, mapSize + 12, mapSize + 12);
    const range = 4000;
    const toMap = (x, y) => ({
      x: mapX + mapSize / 2 + (x / range) * (mapSize / 2),
      y: mapY + mapSize / 2 + (y / range) * (mapSize / 2),
    });
    ctx.fillStyle = '#0a0f1e';
    ctx.fillRect(mapX, mapY, mapSize, mapSize);
    ctx.fillStyle = '#ffb347';
    const star = toMap(0, 0);
    ctx.beginPath(); ctx.arc(star.x, star.y, 4, 0, TAU); ctx.fill();
    for (const p of s.planets) {
      const pos = world.planetPos(p);
      const m = toMap(pos.x, pos.y);
      ctx.fillStyle = p.scanned ? '#7ee787' : p.color;
      ctx.beginPath(); ctx.arc(m.x, m.y, p.scanned ? 3.5 : 2.5, 0, TAU); ctx.fill();
    }
    for (const a of s.anomalies) {
      if (!a.found) continue;
      const m = toMap(a.x, a.y);
      ctx.fillStyle = '#c792ff';
      ctx.fillRect(m.x - 2, m.y - 2, 4, 4);
    }
    ctx.fillStyle = '#e8f4ff';
    const sm = toMap(s.ship.x, s.ship.y);
    ctx.beginPath(); ctx.arc(sm.x, sm.y, 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapSize, mapSize);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('SYSTEM MAP', mapX, mapY - 12);

    // Discovery log, right side.
    const logLines = s.log.slice(-6);
    const logH = 24 + logLines.length * 18;
    panel(VIEW.width - 312, 88, 300, logH);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('— DISCOVERY LOG —', VIEW.width - 300, 106);
    ctx.font = '12px system-ui, sans-serif';
    logLines.forEach((entry, i) => {
      const t = `${String(Math.floor(entry.t / 60)).padStart(2, '0')}:${String(Math.floor(entry.t % 60)).padStart(2, '0')}`;
      ctx.fillStyle = PALETTE.log;
      const text = entry.text.length > 40 ? entry.text.slice(0, 40) + '…' : entry.text;
      ctx.fillText(`${t}  ${text}`, VIEW.width - 300, 126 + i * 18);
    });

    // Context hint, bottom centre.
    let hint = 'WASD / arrows thrust · click to set waypoint · Space brake · P pause';
    const near = world.nearestPlanet();
    const st = world.nearestStation();
    if (world.state.scanning) hint = `Scanning ${world.state.scanning.name}… hold E (${Math.round(world.state.scanProgress * 100)}%)`;
    else if (near && !near.planet.scanned && near.d < 170) hint = `Hold E to scan ${near.planet.name} — ${near.planet.kind}`;
    else if (st && st.d < 170) hint = 'Press E to dock at ' + st.station.name;
    else if (s.ship.fuel < 25) hint = 'Low fuel — dock at a station to refuel (1)';
    ctx.font = '600 13px system-ui, sans-serif';
    const w = ctx.measureText(hint).width;
    panel(VIEW.width / 2 - w / 2 - 14, VIEW.height - 34, w + 28, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 20);
    ctx.textAlign = 'left';

    ctx.restore();
  }

  function overlay(title, lines, accent) {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(3,5,12,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = accent || PALETTE.text;
    ctx.font = '700 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '17px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 268 + i * 30));
    ctx.restore();
  }

  function draw(world, screen, best, time) {
    const s = world.state;
    resize();
    drawStarfield();
    // Distant stars, slight parallax, wrapped so the field is uniform everywhere.
    ctx.save();
    ctx.translate(offsetX + (VIEW.width * scale) / 2, offsetY + (VIEW.height * scale) / 2);
    ctx.scale(scale, scale);
    for (const st of s.stars) {
      const a = 0.35 + 0.3 * Math.sin(time * 0.7 + st.tw);
      const x = (((st.x - camX * 0.15) % 2600) + 2600) % 2600 - 1300;
      const y = (((st.y - camY * 0.15) % 1600) + 1600) % 1600 - 800;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(x, y, st.r, st.r);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (screen === SCREEN_TITLE) {
      drawWorld(world, time);
      overlay('STARFALL CARTOGRAPHER', [
        'A lone survey ship. One uncharted system. Seven worlds, three mysteries.',
        'Chart every planet and anomaly — scan with E, mine gold ore rocks, trade at stations.',
        'WASD / arrows to thrust · click anywhere to set a waypoint · Space to brake · P to pause',
        best > 0 ? `Best score: ${best}` : 'No survey on record yet.',
        'Press Enter or click to launch',
      ], '#8fd0ff');
      return;
    }
    drawWorld(world, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_DOCKED) drawHud(world, time);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Enter to resume', 'M to mute sound'], '#ffd166');
    } else if (screen === SCREEN_DOCKED) {
      const d = s.docked;
      overlay(`${d.name} — DOCKED`, [
        `Fuel ${Math.round(s.ship.fuel)} / 100 · Hull ${Math.round(s.ship.hull)} / 100 · ${s.credits} cr · Ore ${s.ore}`,
        `1 — Refuel +${ECONOMY.fuelAmount}  (${ECONOMY.fuelPrice} cr)`,
        `2 — Repair hull +${ECONOMY.repairAmount}  (${ECONOMY.repairPrice} cr)`,
        `3 — Sell all ore  (${ECONOMY.orePrice} cr each)`,
        '0 — Undock and fly on',
      ], '#7ee787');
    } else if (screen === SCREEN_WIN) {
      overlay('SURVEY COMPLETE', [
        'The system is fully charted — every world, every mystery, logged.',
        `Planets charted ${s.scansDone}/7 · Anomalies found ${s.anomalyCount}/3`,
        `Final score: ${s.score}`,
        best > 0 ? `Best score: ${best}` : '',
        'Press Enter to fly again',
      ], '#7ee787');
    } else if (screen === SCREEN_OVER) {
      overlay('MISSION LOST', [
        s.overReason,
        `Survey reached ${Math.round(s.survey)}% · Planets ${s.scansDone}/7 · Anomalies ${s.anomalyCount}/3`,
        best > 0 ? `Best score: ${best}` : '',
        'Press Enter to try again',
      ], '#ff6b5e');
    }
  }

  return { draw, screenToWorld };
}
