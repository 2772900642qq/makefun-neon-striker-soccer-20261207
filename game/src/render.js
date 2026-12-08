// Canvas rendering: rooftop stadium, marked pitch, kits, scoreboard, clock and overlays.
import { VIEW, PITCH, GOAL, TEAMS, DIFFICULTY, clamp } from './config.js';

export const BUTTONS = {
  start: { x: 452, y: 512, w: 376, h: 62, label: '▶  KICK OFF' },
  restart: { x: 452, y: 548, w: 376, h: 58, label: '↻  PLAY AGAIN' },
};
const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }
  draw(world, paused, muted) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    this.stadium(ctx, world);
    this.pitch(ctx);
    this.goals(ctx);
    // Depth order by y so lower players overlap upper ones naturally.
    const order = [...world.players].sort((a, b) => a.y - b.y);
    for (const p of order) this.player(ctx, world, p);
    this.ball(ctx, world);
    this.particles(ctx, world);
    this.hud(ctx, world, muted);
    if (world.phase === 'menu') this.menu(ctx, world);
    if (world.phase === 'fulltime') this.fulltime(ctx, world);
    if (world.phase === 'goal' || world.phase === 'kickoff' || world.phase === 'restart' || world.bannerTimer > 0) this.banner(ctx, world);
    if (paused) this.pause(ctx);
  }
  stadium(ctx, world) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
    g.addColorStop(0, '#0a1626'); g.addColorStop(0.5, '#10233a'); g.addColorStop(1, '#071018');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    // Crowd banks above and below the pitch; they bounce harder after a goal.
    const bounce = world.phase === 'goal' ? 5 : 1.6;
    for (let i = 0; i < 900; i++) {
      const top = i < 540;
      const x = 18 + hash(i) * (VIEW.w - 36);
      const y = top ? 34 + hash(i + 2000) * 48 : 646 + hash(i + 3000) * 48;
      const bob = Math.sin(this.time * 6 + i) * bounce * hash(i + 7);
      ctx.fillStyle = ['#d9e7f5', '#7fb2e5', '#e58a96', '#f2d38a', '#9fd8c9'][i % 5];
      ctx.globalAlpha = 0.5 + hash(i + 11) * 0.5;
      ctx.beginPath(); ctx.arc(x, y + bob, 2.6, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Floodlight glow in the corners.
    for (const [x, y] of [[70, 60], [1210, 60], [70, 660], [1210, 660]]) {
      const rg = ctx.createRadialGradient(x, y, 4, x, y, 230);
      rg.addColorStop(0, 'rgba(255,244,190,0.34)'); rg.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = rg; ctx.fillRect(x - 230, y - 230, 460, 460);
      ctx.fillStyle = '#fff6cf';
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) ctx.fillRect(x - 22 + c * 13, y - 12 + r * 13, 8, 8);
    }
    // Advertising boards with original names.
    ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    const boards = ['NEON STRIKER', 'ROOFTOP CUP', 'AZURE COMETS', 'CRIMSON ROVERS', 'PASS · PRESS · SCORE'];
    boards.forEach((text, i) => {
      const x = 110 + i * 216;
      ctx.fillStyle = i % 2 ? '#123a63' : '#5c1420';
      roundRect(ctx, x, 82, 204, 20, 5); ctx.fill();
      ctx.fillStyle = '#eaf6ff'; ctx.fillText(text, x + 102, 97);
      ctx.fillStyle = i % 2 ? '#5c1420' : '#123a63';
      roundRect(ctx, x, 626, 204, 20, 5); ctx.fill();
      ctx.fillStyle = '#eaf6ff'; ctx.fillText(boards[(i + 2) % boards.length], x + 102, 641);
    });
  }
  pitch(ctx) {
    const { x, y, w, h } = PITCH;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#1d7a3a'; ctx.fillRect(x, y, w, h);
    ctx.restore();
    const stripes = 14;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#218544' : '#1a7436';
      ctx.fillRect(x + i * w / stripes, y, w / stripes + 1, h);
    }
    // Mowing sheen and worn centre.
    const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.10)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.13)');
    ctx.fillStyle = sheen; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.94)'; ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath(); ctx.moveTo(CX, y); ctx.lineTo(CX, y + h); ctx.stroke();
    ctx.beginPath(); ctx.arc(CX, CY, 78, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(CX, CY, 4, 0, 6.29); ctx.fill();
    for (const side of [0, 1]) {
      const gx = side ? x + w : x;
      const dir = side ? -1 : 1;
      ctx.strokeRect(side ? gx - 150 : gx, CY - 150, 150, 300);       // penalty box
      ctx.strokeRect(side ? gx - 62 : gx, CY - 78, 62, 156);          // six-yard box
      ctx.beginPath(); ctx.arc(gx + dir * 104, CY, 4, 0, 6.29); ctx.fill(); // penalty spot
      ctx.beginPath(); ctx.arc(gx + dir * 104, CY, 62, side ? 2.25 : -0.89, side ? 4.03 : 0.89); ctx.stroke();
      for (const cornerY of [y, y + h]) {
        const a0 = side ? (cornerY === y ? Math.PI / 2 : Math.PI) : (cornerY === y ? 0 : -Math.PI / 2);
        ctx.beginPath(); ctx.arc(gx, cornerY, 16, a0, a0 + Math.PI / 2); ctx.stroke();
        ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(gx, cornerY); ctx.lineTo(gx, cornerY + (cornerY === y ? -20 : 20)); ctx.stroke();
        ctx.fillStyle = side ? '#e63b4e' : '#1e7fe8';
        const flagDir = cornerY === y ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(gx, cornerY + flagDir * -20); ctx.lineTo(gx + dir * 16, cornerY + flagDir * -14); ctx.lineTo(gx, cornerY + flagDir * -8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.94)';
      }
    }
  }
  goals(ctx) {
    for (const side of [0, 1]) {
      const gx = side ? PITCH.x + PITCH.w : PITCH.x;
      const dir = side ? 1 : -1;
      const top = CY - GOAL.mouth / 2;
      ctx.fillStyle = 'rgba(230,245,255,0.20)';
      ctx.fillRect(dir > 0 ? gx : gx - GOAL.depth, top, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(gx + dir * i * GOAL.depth / 4, top); ctx.lineTo(gx + dir * i * GOAL.depth / 4, top + GOAL.mouth); ctx.stroke();
      }
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath(); ctx.moveTo(gx, top + i * GOAL.mouth / 8); ctx.lineTo(gx + dir * GOAL.depth, top + i * GOAL.mouth / 8); ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + GOAL.mouth); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx + dir * GOAL.depth, top + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx, top + GOAL.mouth); ctx.lineTo(gx + dir * GOAL.depth, top + GOAL.mouth - 10); ctx.stroke();
    }
  }
  player(ctx, world, p) {
    const team = TEAMS[p.team];
    const speed = Math.hypot(p.vx, p.vy);
    const jump = p.celebrate > 0 ? Math.abs(Math.sin(this.time * 9 + p.idx)) * 13 : 0;
    const slide = p.tackleTimer > 0 ? 0.55 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(3, 17, 19, 6.5, 0, 0, 6.29); ctx.fill();
    if (world.controlled === p && p.team === 0 && world.phase === 'play') {
      ctx.strokeStyle = '#ffe94d'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, 15, 25 + Math.sin(this.time * 7) * 2, 9, 0, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#ffe94d';
      ctx.beginPath(); ctx.moveTo(0, -40 - Math.sin(this.time * 7) * 3); ctx.lineTo(-8, -52 - Math.sin(this.time * 7) * 3); ctx.lineTo(8, -52 - Math.sin(this.time * 7) * 3); ctx.fill();
    }
    ctx.translate(0, -jump);
    ctx.scale(1, slide);
    const stride = Math.sin(p.anim) * clamp(speed / 240, 0, 1) * 11;
    // Legs and boots.
    ctx.strokeStyle = p.skin; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(-7 + stride, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, 8); ctx.lineTo(7 - stride, 20); ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.ellipse(-7 + stride, 22, 6, 3.4, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7 - stride, 22, 6, 3.4, 0, 0, 6.29); ctx.fill();
    // Shorts and striped shirt.
    ctx.fillStyle = team.shorts; roundRect(ctx, -13, 0, 26, 13, 5); ctx.fill();
    const shirt = ctx.createLinearGradient(-16, -22, 16, 6);
    shirt.addColorStop(0, team.kit); shirt.addColorStop(1, team.kitDark);
    ctx.fillStyle = shirt; roundRect(ctx, -16, -23, 32, 27, 10); ctx.fill();
    ctx.fillStyle = team.trim;
    ctx.save(); roundRect(ctx, -16, -23, 32, 27, 10); ctx.clip();
    ctx.translate(0, -10); ctx.rotate(-0.42); ctx.fillRect(-22, -3, 44, 6); ctx.restore();
    ctx.fillStyle = team.kitDark; ctx.fillRect(-16, -23, 32, 4);
    // Arms swing against the stride.
    ctx.strokeStyle = team.kitDark; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-14, -17); ctx.lineTo(-21, -2 - stride * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -17); ctx.lineTo(21, -2 + stride * 0.55); ctx.stroke();
    ctx.strokeStyle = p.skin; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-21, -2 - stride * 0.55); ctx.lineTo(-23, 4 - stride * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(21, -2 + stride * 0.55); ctx.lineTo(23, 4 + stride * 0.55); ctx.stroke();
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(-23, 5 - stride * 0.55, 6, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(23, 5 + stride * 0.55, 6, 0, 6.29); ctx.fill();
    }
    // Head, hair and shirt number.
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(0, -31, 10.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0, -34.5, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(p.number), 0, -2);
    ctx.restore();
  }
  ball(ctx, world) {
    const b = world.ball;
    for (let i = 0; i < b.trail.length; i++) {
      const t = b.trail[i];
      ctx.globalAlpha = i / b.trail.length * 0.20;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(t.x, t.y - t.z * 0.55, 5 + i * 0.35, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 8, 11 - Math.min(5, b.z * 0.03), 4.5, 0, 0, 6.29); ctx.fill();
    const r = 10.5 + b.z * 0.035;
    const y = b.y - b.z * 0.55;
    const g = ctx.createRadialGradient(b.x - 4, y - 4, 2, b.x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#eef3f7'); g.addColorStop(1, '#9fb2c2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, y, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(20,35,50,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#16232f';
    for (let i = 0; i < 5; i++) {
      const a = b.spin + i * 6.283 / 5;
      ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.20, 0, 6.29); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(b.x, y, r * 0.24, 0, 6.29); ctx.fill();
  }
  particles(ctx, world) {
    for (const q of world.particles) {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
      ctx.globalAlpha = clamp(q.life, 0, 1);
      ctx.fillStyle = q.color; ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  hud(ctx, world, muted) {
    // Broadcast scoreboard: teams, score, match minute and real clock left.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
    ctx.fillStyle = 'rgba(5,16,28,0.92)'; roundRect(ctx, 28, 16, 472, 58, 14); ctx.fill();
    ctx.restore();
    ctx.fillStyle = TEAMS[0].kit; roundRect(ctx, 28, 16, 10, 58, 5); ctx.fill();
    ctx.fillStyle = TEAMS[1].kit; roundRect(ctx, 490, 16, 10, 58, 5); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bfe9ff'; ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText('AZU', 92, 53);
    ctx.fillStyle = '#ffe3e7'; ctx.fillText('CRI', 436, 53);
    ctx.fillStyle = '#fff'; ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(`${world.score[0]} — ${world.score[1]}`, 264, 57);
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(`${world.minute()}'`, 352, 53);
    ctx.fillStyle = '#c9d8e6'; ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(world.clockText(), 176, 53);
    // Right-hand match state.
    ctx.fillStyle = 'rgba(5,16,28,0.88)'; roundRect(ctx, 946, 16, 306, 58, 14); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 20px system-ui, sans-serif';
    const state = world.phase === 'menu' ? 'ROOFTOP CUP' : world.phase === 'fulltime' ? 'FULL TIME' : DIFFICULTY[world.difficulty].label;
    ctx.fillText(state, 1099, 43);
    ctx.fillStyle = '#a9c2d8'; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(muted ? 'sound off · M' : 'WASD move · Space pass · K shoot', 1099, 64);
    // Bottom control strip: stamina, shot power and the next useful action.
    ctx.fillStyle = 'rgba(5,16,28,0.90)'; roundRect(ctx, 28, 656, 1224, 50, 14); ctx.fill();
    const p = world.controlled;
    ctx.textAlign = 'left'; ctx.fillStyle = '#bfe9ff'; ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(`#${p ? p.number : 9} STAMINA`, 48, 687);
    ctx.fillStyle = '#24384c'; roundRect(ctx, 168, 672, 190, 15, 7); ctx.fill();
    ctx.fillStyle = p && p.stamina > 0.35 ? '#43e08a' : '#ffb02e';
    roundRect(ctx, 168, 672, 190 * (p ? p.stamina : 1), 15, 7); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.fillText('SHOT POWER', 392, 687);
    ctx.fillStyle = '#24384c'; roundRect(ctx, 512, 672, 190, 15, 7); ctx.fill();
    ctx.fillStyle = world.charge > 0.78 ? '#ff4757' : '#ffd94d';
    if (world.charge > 0) { roundRect(ctx, 512, 672, 190 * world.charge, 15, 7); ctx.fill(); }
    const owner = world.ball.owner;
    const prompt = world.phase !== 'play' ? 'Enter start · R restart · P pause'
      : owner && owner.team === 0 ? 'Space / click pass · J through ball · hold K shoot · Shift sprint'
      : owner ? 'Q switch · L tackle · press together, then break'
      : 'Chase the loose ball · Q switch player';
    ctx.fillStyle = '#eaf6ff'; ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(prompt, 738, 687);
  }
  banner(ctx, world) {
    if (!world.banner) return;
    const big = world.phase === 'goal';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
    ctx.fillStyle = big ? '#ffd94d' : '#ffffff';
    ctx.font = `900 ${big ? 104 : 54}px system-ui, sans-serif`;
    ctx.fillText(world.banner, CX, big ? 300 : 238);
    ctx.font = '900 27px system-ui, sans-serif'; ctx.fillStyle = '#eaf6ff';
    ctx.fillText(world.subBanner || '', CX, big ? 348 : 278);
    ctx.restore();
  }
  panel(ctx, x, y, w, h) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = 'rgba(5,18,32,0.90)'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(140,210,255,0.55)'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 24); ctx.stroke();
  }
  button(ctx, b, hot) {
    ctx.fillStyle = hot ? '#2f9df0' : '#1e7fe8';
    roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 2; roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 27px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 10);
  }
  menu(ctx, world) {
    this.panel(ctx, 332, 128, 616, 452);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('★  THE ROOFTOP CUP  ★', CX, 176);
    ctx.fillStyle = '#fff'; ctx.font = '900 68px system-ui, sans-serif';
    ctx.fillText('NEON STRIKER', CX, 242);
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillStyle = '#7fc4ff'; ctx.fillText('AZURE COMETS', CX - 150, 292);
    ctx.fillStyle = '#fff'; ctx.fillText('v', CX, 292);
    ctx.fillStyle = '#ff8b99'; ctx.fillText('CRIMSON ROVERS', CX + 158, 292);
    ctx.fillStyle = '#d7e7f5'; ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('7-a-side · 2-minute match · shape the move, beat the keeper', CX, 338);
    ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#a9c2d8';
    ctx.fillText('WASD / arrows move · Shift sprint · Space or click pass', CX, 382);
    ctx.fillText('J through ball · hold K shoot · L tackle · Q switch', CX, 414);
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText(`Difficulty: ${DIFFICULTY[world.difficulty].label}   (keys 1 · 2 · 3)`, CX, 462);
    this.button(ctx, BUTTONS.start, true);
  }
  fulltime(ctx, world) {
    this.panel(ctx, 352, 132, 576, 478);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CX, 182);
    ctx.fillStyle = '#fff'; ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText(`${world.score[0]} — ${world.score[1]}`, CX, 262);
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillStyle = '#7fc4ff'; ctx.fillText('AZURE COMETS', CX - 150, 306);
    ctx.fillStyle = '#ff8b99'; ctx.fillText('CRIMSON ROVERS', CX + 158, 306);
    const poss = world.stats.possession;
    const share = poss[0] + poss[1] > 0 ? Math.round(poss[0] / (poss[0] + poss[1]) * 100) : 50;
    const rows = [
      ['Shots', world.stats.shots[0], world.stats.shots[1]],
      ['Passes', world.stats.passes[0], world.stats.passes[1]],
      ['Saves', world.stats.saves[0], world.stats.saves[1]],
      ['Possession', `${share}%`, `${100 - share}%`],
    ];
    ctx.font = '800 21px system-ui, sans-serif';
    rows.forEach((row, i) => {
      const y = 356 + i * 38;
      ctx.fillStyle = '#fff'; ctx.fillText(String(row[1]), CX - 150, y);
      ctx.fillStyle = '#a9c2d8'; ctx.fillText(row[0], CX, y);
      ctx.fillStyle = '#fff'; ctx.fillText(String(row[2]), CX + 158, y);
    });
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(world.subBanner, CX, 522);
    this.button(ctx, BUTTONS.restart, true);
  }
  pause(ctx) {
    ctx.fillStyle = 'rgba(3,10,18,0.62)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = '900 64px system-ui, sans-serif'; ctx.fillText('PAUSED', CX, 350);
    ctx.font = '800 22px system-ui, sans-serif'; ctx.fillStyle = '#c9d8e6';
    ctx.fillText('P resume · R restart · M sound', CX, 396);
  }
}
