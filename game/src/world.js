// Match simulation: players, ball physics, team AI, goalkeepers, restarts and the clock.
import { PITCH, GOAL, MATCH_SECONDS, TEAMS, FORMATION, DIFFICULTY, clamp, dist, pitchPoint } from './config.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;
const goalY = (team) => CY;
const goalX = (attack) => attack > 0 ? PITCH.x + PITCH.w : PITCH.x;

export class World {
  constructor() {
    this.rngState = 20261207;
    this.difficulty = 1;
    this.resetMatch();
    this.phase = 'menu';
  }
  rand() {
    this.rngState |= 0; this.rngState = this.rngState + 0x6D2B79F5 | 0;
    let t = Math.imul(this.rngState ^ this.rngState >>> 15, 1 | this.rngState);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  resetMatch() {
    this.players = [];
    TEAMS.forEach((team, ti) => {
      FORMATION.forEach((slot, i) => {
        const home = pitchPoint(slot.x, slot.y, team.attack);
        this.players.push({
          team: ti, idx: i, role: slot.role, number: [1, 4, 5, 8, 10, 9, 11][i],
          home, x: home.x, y: home.y, vx: 0, vy: 0, face: team.attack > 0 ? 0 : Math.PI,
          pace: slot.pace, stamina: 1, cooldown: 0, tackleTimer: 0, celebrate: 0,
          anim: this.rand() * 6.28, skin: team.skin[i % team.skin.length], hair: ['#241a12', '#0d0d0f', '#5a3a1a', '#d9c27a'][i % 4],
        });
      });
    });
    this.ball = { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, spin: 0, trail: [] };
    this.score = [0, 0];
    this.elapsed = 0;
    this.phase = 'kickoff';
    this.phaseTimer = 1.6;
    this.banner = 'KICK OFF';
    this.subBanner = 'Azure Comets to play';
    this.controlled = this.players[6];
    this.receiver = null;
    this.charge = 0;
    this.aiTimer = 1.2;
    this.gkTimer = 0;
    this.particles = [];
    this.events = [];
    this.stats = { shots: [0, 0], passes: [0, 0], possession: [0, 0], saves: [0, 0] };
    this.scorer = null;
    this.setupKickoff(0);
  }
  setupKickoff(team) {
    for (const p of this.players) {
      const slot = FORMATION[p.idx];
      const home = pitchPoint(slot.x, slot.y, TEAMS[p.team].attack);
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0;
      p.face = TEAMS[p.team].attack > 0 ? 0 : Math.PI;
    }
    const taker = this.players[team * 7 + 6];
    taker.x = CX - TEAMS[team].attack * 24; taker.y = CY;
    const partner = this.players[team * 7 + 5];
    partner.x = CX - TEAMS[team].attack * 54; partner.y = CY - 42;
    this.ball.x = CX; this.ball.y = CY; this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.owner = taker; this.ball.lastTouch = team;
    this.receiver = null; this.charge = 0;
    if (team === 0) this.controlled = taker;
  }
  startMatch() {
    this.resetMatch();
    this.phase = 'kickoff'; this.phaseTimer = 1.4;
    this.banner = 'KICK OFF'; this.subBanner = 'First to shape the move wins the Rooftop Cup';
    this.events.push('whistle');
  }
  minute() { return Math.min(90, Math.floor(this.elapsed / MATCH_SECONDS * 90)); }
  clockText() {
    const left = Math.max(0, MATCH_SECONDS - this.elapsed);
    return `${String(Math.floor(left / 60))}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  }
  nearest(team, point, excludeGk = false) {
    let best = null, bd = 1e9;
    for (const p of this.players) {
      if (p.team !== team || (excludeGk && p.role === 'GK')) continue;
      const d = dist(p, point); if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  moveToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const want = Math.min(speed, d * 3.2);
    p.vx += (dx / d * want - p.vx) * Math.min(1, dt * 7);
    p.vy += (dy / d * want - p.vy) * Math.min(1, dt * 7);
    p.face = Math.atan2(p.vy, p.vx);
  }
  integratePlayers(dt) {
    for (const p of this.players) {
      p.x = clamp(p.x + p.vx * dt, PITCH.x - 26, PITCH.x + PITCH.w + 26);
      p.y = clamp(p.y + p.vy * dt, PITCH.y - 18, PITCH.y + PITCH.h + 18);
      p.anim += Math.hypot(p.vx, p.vy) * dt * 0.055;
      p.cooldown = Math.max(0, p.cooldown - dt);
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      p.celebrate = Math.max(0, p.celebrate - dt);
      const effort = Math.hypot(p.vx, p.vy) / 300;
      p.stamina = clamp(p.stamina + (effort > 0.82 ? -dt * 0.055 : dt * 0.035), 0.18, 1);
    }
    // Soft separation so kits stay readable and nobody stacks on the ball.
    for (let i = 0; i < this.players.length; i++) for (let j = i + 1; j < this.players.length; j++) {
      const a = this.players[i], b = this.players[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 27) {
        const push = (27 - d) * 0.32;
        a.x -= dx / d * push; a.y -= dy / d * push;
        b.x += dx / d * push; b.y += dy / d * push;
      }
    }
  }
  kick(p, tx, ty, speed, lift = 0) {
    const dx = tx - this.ball.x, dy = ty - this.ball.y, d = Math.hypot(dx, dy) || 1;
    this.ball.vx = dx / d * speed; this.ball.vy = dy / d * speed;
    this.ball.vz = lift; this.ball.owner = null; this.ball.lastTouch = p.team;
    p.face = Math.atan2(dy, dx); p.cooldown = 0.45;
    this.events.push(speed > 620 ? 'shot' : 'kick');
  }
  passTo(p, mate, through = false) {
    const lead = through ? 0.55 : 0.28;
    const tx = mate.x + mate.vx * lead + (through ? TEAMS[p.team].attack * 74 : 0);
    const ty = mate.y + mate.vy * lead;
    const d = Math.hypot(tx - this.ball.x, ty - this.ball.y);
    this.kick(p, tx, ty, clamp(300 + d * 0.95, 350, 680), through ? 90 : 0);
    this.receiver = mate;
    this.stats.passes[p.team]++;
    if (p.team === 0) this.controlled = mate;
  }
  bestPass(p, aim) {
    let best = null, bs = -1e9;
    for (const mate of this.players) {
      if (mate.team !== p.team || mate === p || mate.role === 'GK') continue;
      const dx = mate.x - p.x, dy = mate.y - p.y, d = Math.hypot(dx, dy) || 1;
      const align = (dx / d) * Math.cos(aim) + (dy / d) * Math.sin(aim);
      const forward = TEAMS[p.team].attack * dx / PITCH.w;
      const score = align * 2.4 + forward * 0.8 - d / 900;
      if (score > bs) { bs = score; best = mate; }
    }
    return best;
  }
  shoot(p, aimX, aimY, power) {
    const attack = TEAMS[p.team].attack;
    const tx = goalX(attack) + attack * 18;
    const ty = clamp(aimY, CY - GOAL.mouth / 2 + 12, CY + GOAL.mouth / 2 - 12);
    this.kick(p, tx, ty, 620 + power * 560, 130 + power * 260);
    this.stats.shots[p.team]++;
    this.receiver = null;
  }
  humanControl(c, dt) {
    const p = this.controlled;
    if (!p) return;
    const sprint = c.sprint && p.stamina > 0.22;
    const speed = (sprint ? 318 : 238) * p.pace * (0.72 + p.stamina * 0.28);
    if (c.axis.active) {
      p.vx += (c.axis.x * speed - p.vx) * Math.min(1, dt * 10);
      p.vy += (c.axis.y * speed - p.vy) * Math.min(1, dt * 10);
      p.face = Math.atan2(c.axis.y, c.axis.x);
      if (sprint) p.stamina = clamp(p.stamina - dt * 0.09, 0.15, 1);
    } else { p.vx *= Math.pow(0.0015, dt); p.vy *= Math.pow(0.0015, dt); }
    const mine = this.ball.owner === p;
    if (mine && c.pass) {
      const aim = c.mouseClicked ? Math.atan2(c.mouse.y - p.y, c.mouse.x - p.x) : p.face;
      const mate = this.bestPass(p, aim);
      if (mate) this.passTo(p, mate, false);
    } else if (mine && c.through) {
      const mate = this.bestPass(p, p.face);
      if (mate) this.passTo(p, mate, true);
    }
    if (mine && c.shootDown) this.charge = clamp(this.charge + dt * 1.45, 0, 1);
    if (mine && c.shootReleased && this.charge > 0.04) {
      this.shoot(p, c.mouse.x, c.mouse.y, this.charge);
      this.charge = 0;
    }
    if (!mine && c.tackle) this.tackle(p);
    if (c.switchPlayer) {
      const next = this.nearest(0, this.ball, true);
      if (next) this.controlled = next;
    }
  }
  tackle(p) {
    if (p.cooldown > 0) return;
    p.cooldown = 0.75; p.tackleTimer = 0.34;
    p.stamina = clamp(p.stamina - 0.06, 0.15, 1);
    const owner = this.ball.owner;
    p.vx += Math.cos(p.face) * 190; p.vy += Math.sin(p.face) * 190;
    if (owner && owner.team !== p.team && dist(p, owner) < 46) {
      if (this.rand() < 0.72) {
        this.ball.owner = p; this.ball.lastTouch = p.team; this.receiver = null;
        if (p.team === 0) this.controlled = p;
        this.events.push('tackle');
      } else {
        this.kick(owner, this.ball.x + (this.rand() - 0.5) * 220, this.ball.y + (this.rand() - 0.5) * 220, 300);
        this.events.push('tackle');
      }
    }
  }
  aiPlayer(p, dt) {
    const diff = DIFFICULTY[this.difficulty];
    const team = TEAMS[p.team];
    const owner = this.ball.owner;
    const ballSide = (this.ball.x - CX) / PITCH.w;
    if (p.role === 'GK') {
      const lineX = goalX(-team.attack) + team.attack * 42;
      const ty = CY + clamp((this.ball.y - CY) * 0.62, -GOAL.mouth / 2 + 8, GOAL.mouth / 2 - 8);
      if (owner === p) {
        this.gkTimer -= dt;
        p.vx *= 0.9; p.vy *= 0.9;
        if (this.gkTimer <= 0) {
          const mate = this.bestPass(p, team.attack > 0 ? 0 : Math.PI);
          if (mate) this.passTo(p, mate, false);
        }
      } else this.moveToward(p, lineX, ty, 235 * diff.aiPace, dt);
      return;
    }
    if (owner === p) {
      // Crimson carrier: drive at goal, veer from the nearest presser, release under pressure.
      const gx = goalX(team.attack), gy = CY + (p.y < CY ? 34 : -34);
      const presser = this.nearest(1 - p.team, p, true);
      let tx = gx, ty = gy;
      if (presser && dist(presser, p) < 120) { tx = p.x + team.attack * 180; ty = p.y + (p.y < CY ? -150 : 150); }
      this.moveToward(p, tx, ty, 252 * diff.aiPace * p.pace, dt);
      this.aiTimer -= dt;
      const goalDist = Math.abs(gx - p.x);
      if (goalDist < 300 && Math.abs(p.y - CY) < 230 && this.aiTimer <= 0) {
        this.shoot(p, gx, CY + (this.rand() - 0.5) * 84, 0.55 + this.rand() * 0.4 * diff.shot);
        this.aiTimer = 1.4;
      } else if (this.aiTimer <= 0 && presser && dist(presser, p) < 105) {
        const mate = this.bestPass(p, team.attack > 0 ? 0 : Math.PI);
        if (mate) this.passTo(p, mate, this.rand() < 0.3);
        this.aiTimer = 0.9 + this.rand();
      } else if (this.aiTimer <= 0) this.aiTimer = 0.55;
      return;
    }
    const isReceiver = this.receiver === p;
    const loose = !owner;
    const myNearest = this.nearest(p.team, this.ball, true) === p;
    const secondPress = [...this.players].filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a, this.ball) - dist(b, this.ball))[1] === p;
    if (isReceiver || (loose && myNearest)) {
      this.moveToward(p, this.ball.x + this.ball.vx * 0.12, this.ball.y + this.ball.vy * 0.12, 286 * p.pace, dt);
      return;
    }
    if (owner && owner.team !== p.team && (myNearest || (secondPress && p.team === 1))) {
      const pace = (p.team === 1 ? 278 * diff.press + 40 : 262) * p.pace;
      this.moveToward(p, owner.x + owner.vx * 0.18, owner.y + owner.vy * 0.18, pace, dt);
      if (p.team === 1 && dist(p, owner) < 40 && p.cooldown <= 0 && this.rand() < dt * 1.7 * diff.press) this.tackle(p);
      return;
    }
    // Formation shape slides with the ball; forwards offer a lane beyond it.
    const slot = FORMATION[p.idx];
    const shift = ballSide * 0.16 * team.attack + (owner && owner.team === p.team ? 0.045 : -0.03);
    const home = pitchPoint(clamp(slot.x + shift, 0.06, 0.92), slot.y + (this.ball.y - CY) / PITCH.h * 0.10, team.attack);
    const speed = owner && owner.team === p.team ? 218 : 198;
    this.moveToward(p, home.x, home.y, speed * p.pace * (p.team === 1 ? diff.aiPace : 1), dt);
  }
  updateBall(dt) {
    const b = this.ball;
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 14) b.trail.shift();
    if (b.owner) {
      const o = b.owner;
      const reach = o.role === 'GK' ? 20 : 19;
      b.x = o.x + Math.cos(o.face) * reach;
      b.y = o.y + Math.sin(o.face) * reach;
      b.vx = o.vx; b.vy = o.vy; b.z = 0; b.vz = 0;
      if (this.phase === 'play') this.stats.possession[o.team] += dt;
      return;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.z = Math.max(0, b.z + b.vz * dt); b.vz -= 620 * dt;
    if (b.z === 0) b.vz = 0;
    const friction = Math.pow(b.z > 2 ? 0.72 : 0.36, dt);
    b.vx *= friction; b.vy *= friction;
    b.spin += Math.hypot(b.vx, b.vy) * dt * 0.045;
    this.checkPostsAndGoals();
    if (this.phase !== 'play') return;
    this.checkPickup();
    if (this.phase === 'play') this.checkOut();
  }
  checkPostsAndGoals() {
    const b = this.ball;
    for (const attack of [1, -1]) {
      const gx = goalX(attack);
      for (const side of [-1, 1]) {
        const px = gx, py = CY + side * GOAL.mouth / 2;
        if (Math.hypot(b.x - px, b.y - py) < 13 && Math.hypot(b.vx, b.vy) > 180) {
          b.vx = -b.vx * 0.62; b.vy = (b.y - py) * 7;
          b.x += b.vx * 0.02;
          this.events.push('post');
          this.banner = 'OFF THE POST!'; this.subBanner = 'So close — play on'; this.bannerTimer = 1.1;
        }
      }
      const crossed = attack > 0 ? b.x > gx + 8 : b.x < gx - 8;
      if (crossed && Math.abs(b.y - CY) < GOAL.mouth / 2 - 4 && b.z < 74) {
        this.goal(attack > 0 ? 0 : 1);
        return;
      }
    }
  }
  checkPickup() {
    const b = this.ball;
    const speed = Math.hypot(b.vx, b.vy);
    let best = null, bd = 1e9;
    for (const p of this.players) {
      if (p.cooldown > 0.18) continue;
      const d = dist(p, b);
      const radius = p.role === 'GK' ? 36 : 30;
      if (d < radius && d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    if (best.role === 'GK' && speed > 430) {
      // A strong shot is parried away unless it is right at the keeper.
      if (bd > 17 && this.rand() < 0.78) {
        const away = TEAMS[best.team].attack;
        b.vx = away * (260 + this.rand() * 180);
        b.vy = (b.y < CY ? -1 : 1) * (180 + this.rand() * 220);
        b.vz = 120; best.cooldown = 0.5; best.tackleTimer = 0.4;
        this.stats.saves[best.team]++;
        this.banner = 'SAVED!'; this.subBanner = `${TEAMS[best.team].name} keeper turns it away`; this.bannerTimer = 1.2;
        this.events.push('save');
        return;
      }
      this.stats.saves[best.team]++;
    }
    if (speed > 820 && best.role !== 'GK') return;
    b.owner = best; b.lastTouch = best.team; b.vx = 0; b.vy = 0; b.z = 0;
    this.receiver = null;
    if (best.role === 'GK') this.gkTimer = 1.15;
    if (best.team === 0 && best.role !== 'GK') this.controlled = best;
    if (best.team === 1) this.aiTimer = 0.85;
  }
  restart(kind, team, x, y) {
    this.phase = 'restart'; this.phaseTimer = 0.9;
    this.banner = kind;
    this.subBanner = `${TEAMS[team].name} ball`;
    const taker = this.nearest(team, { x, y }, kind !== 'GOAL KICK');
    taker.x = clamp(x, PITCH.x + 18, PITCH.x + PITCH.w - 18);
    taker.y = clamp(y, PITCH.y + 18, PITCH.y + PITCH.h - 18);
    taker.face = Math.atan2(CY - taker.y, CX - taker.x);
    this.ball.x = taker.x + Math.cos(taker.face) * 19;
    this.ball.y = taker.y + Math.sin(taker.face) * 19;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.owner = taker; this.ball.lastTouch = team;
    this.receiver = null;
    if (team === 0 && taker.role !== 'GK') this.controlled = taker;
    this.events.push('whistle');
  }
  checkOut() {
    const b = this.ball;
    if (b.y < PITCH.y - 8 || b.y > PITCH.y + PITCH.h + 8) {
      const team = 1 - b.lastTouch;
      this.restart('THROW-IN', team, clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30), b.y < CY ? PITCH.y + 22 : PITCH.y + PITCH.h - 22);
      return;
    }
    if (b.x < PITCH.x - 10 || b.x > PITCH.x + PITCH.w + 10) {
      const rightSide = b.x > CX;
      const defending = rightSide ? 1 : 0;
      if (b.lastTouch === defending) {
        const team = 1 - defending;
        this.restart('CORNER', team, rightSide ? PITCH.x + PITCH.w - 24 : PITCH.x + 24, b.y < CY ? PITCH.y + 24 : PITCH.y + PITCH.h - 24);
      } else {
        const gk = this.players[defending * 7];
        this.restart('GOAL KICK', defending, gk.x, CY);
      }
    }
  }
  goal(team) {
    this.score[team]++;
    this.phase = 'goal'; this.phaseTimer = 3.4;
    this.scorer = this.ball.lastTouch === team ? this.nearest(team, this.ball, true) : null;
    this.banner = 'GOAL!';
    this.subBanner = `${TEAMS[team].name}  ${this.score[0]} — ${this.score[1]}  ${TEAMS[1].short}`;
    for (const p of this.players) if (p.team === team) p.celebrate = 3.2;
    const gx = goalX(TEAMS[team].attack);
    for (let i = 0; i < 150; i++) {
      this.particles.push({
        x: gx, y: CY + (this.rand() - 0.5) * 130,
        vx: -TEAMS[team].attack * (60 + this.rand() * 360), vy: -240 + this.rand() * 330,
        life: 1.6 + this.rand() * 1.6, size: 3 + this.rand() * 6,
        color: [TEAMS[team].kit, '#ffffff', '#ffd94d', TEAMS[team].trim][i % 4],
        rot: this.rand() * 6.28,
      });
    }
    this.events.push('goal');
  }
  updateParticles(dt) {
    for (const q of this.particles) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 330 * dt; q.life -= dt; q.rot += dt * 7;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
  }
  update(c, dt) {
    this.bannerTimer = Math.max(0, (this.bannerTimer || 0) - dt);
    this.updateParticles(dt);
    if (this.phase === 'menu' || this.phase === 'fulltime') {
      for (const p of this.players) { p.vx *= 0.92; p.vy *= 0.92; }
      this.integratePlayers(dt);
      return;
    }
    if (this.phase === 'kickoff' || this.phase === 'restart') {
      this.phaseTimer -= dt;
      this.integratePlayers(dt);
      this.updateBall(dt);
      if (this.phaseTimer <= 0) { this.phase = 'play'; this.bannerTimer = 0.4; }
      return;
    }
    if (this.phase === 'goal') {
      this.phaseTimer -= dt;
      for (const p of this.players) {
        if (p.celebrate > 0) this.moveToward(p, CX + (p.team === 0 ? -120 : 120), CY + (p.idx - 3) * 42, 150, dt);
        else { p.vx *= 0.9; p.vy *= 0.9; }
      }
      this.integratePlayers(dt);
      if (this.phaseTimer <= 0) {
        if (this.elapsed >= MATCH_SECONDS) this.finish();
        else {
          const conceding = this.score[0] + this.score[1] > 0 ? 1 - this.ball.lastTouch : 0;
          this.setupKickoff(conceding);
          this.phase = 'kickoff'; this.phaseTimer = 1.25;
          this.banner = 'KICK OFF'; this.subBanner = `${TEAMS[conceding].name} to restart`;
          this.events.push('whistle');
        }
      }
      return;
    }
    // Live play.
    this.elapsed += dt;
    this.humanControl(c, dt);
    for (const p of this.players) {
      if (p === this.controlled && p.team === 0) continue;
      this.aiPlayer(p, dt);
    }
    this.integratePlayers(dt);
    this.updateBall(dt);
    if (this.elapsed >= MATCH_SECONDS && this.phase === 'play') this.finish();
  }
  finish() {
    this.phase = 'fulltime';
    this.banner = 'FULL TIME';
    this.subBanner = this.score[0] === this.score[1] ? 'Honours even at the Rooftop Cup'
      : `${TEAMS[this.score[0] > this.score[1] ? 0 : 1].name} lift the Rooftop Cup`;
    this.events.push('fulltime');
  }
  // Deterministic staged states for the maker's screenshots: real positions, real render.
  stage(name) {
    this.resetMatch();
    if (name === 'menu') { this.phase = 'menu'; return; }
    if (name === 'cover') {
      this.score = [2, 1]; this.elapsed = MATCH_SECONDS * 0.74; this.phase = 'play';
      this.stats = { shots: [7, 5], passes: [31, 24], possession: [48, 39], saves: [2, 3] };
      const spots = [
        [150, 364], [430, 210], [405, 520], [610, 300], [585, 455], [845, 235], [905, 390],
        [1132, 364], [985, 245], [960, 500], [760, 330], [735, 470], [520, 250], [555, 500],
      ];
      this.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.face = p.team === 0 ? -0.25 : Math.PI + 0.3; });
      const carrier = this.players[6];
      carrier.face = -0.32; this.controlled = carrier;
      this.ball.owner = carrier; this.ball.lastTouch = 0;
      this.ball.x = carrier.x + 20; this.ball.y = carrier.y - 7;
      this.charge = 0.62;
      this.banner = ''; this.bannerTimer = 0;
      return;
    }
    if (name === 'goal') {
      this.score = [3, 1]; this.elapsed = MATCH_SECONDS * 0.82;
      this.ball.x = PITCH.x + PITCH.w + 12; this.ball.y = CY - 22; this.ball.lastTouch = 0;
      this.goal(0); this.score = [3, 1];
      this.subBanner = 'AZURE COMETS  3 — 1  CRI';
      this.phaseTimer = 3.2;
      const spots = [[210, 364], [520, 220], [500, 515], [700, 310], [690, 450], [930, 300], [1010, 395],
        [1132, 390], [980, 240], [965, 505], [800, 350], [790, 470], [610, 260], [625, 505]];
      this.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; });
      return;
    }
    if (name === 'fulltime') {
      this.score = [3, 2]; this.elapsed = MATCH_SECONDS;
      this.stats = { shots: [11, 9], passes: [46, 39], possession: [62, 58], saves: [4, 5] };
      this.finish();
      return;
    }
    this.phase = 'kickoff';
  }
}
