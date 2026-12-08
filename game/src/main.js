// Neon Striker entry point: game loop, controls wiring, menus and screenshot staging.
import { World } from './world.js';
import { Renderer, BUTTONS } from './render.js';
import { Input } from './input.js';
import { MatchAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = new World();
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const audio = new MatchAudio();
let paused = false;
let shootWasDown = false;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) world.stage(shot);

function inside(point, button) {
  return point.x >= button.x && point.x <= button.x + button.w
    && point.y >= button.y && point.y <= button.y + button.h;
}
function announce(text) { status.textContent = text; }
function handleEvents() {
  for (const event of world.events.splice(0)) {
    if (event === 'whistle') { audio.whistle(false); announce(world.banner); }
    if (event === 'kick') audio.kick(0.35);
    if (event === 'shot') { audio.kick(1); announce('Shot on goal'); }
    if (event === 'tackle') { audio.kick(0.55); announce('Tackle won'); }
    if (event === 'post') { audio.post(); announce('Off the post'); }
    if (event === 'save') { audio.cheer(); announce('Saved by the keeper'); }
    if (event === 'goal') { audio.cheer(); audio.whistle(false); announce(`Goal. ${world.subBanner}`); }
    if (event === 'fulltime') { audio.whistle(true); announce(`Full time. ${world.subBanner}`); }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, Math.max(0.001, (now - (frame.last || now)) / 1000));
  frame.last = now;

  if (input.pressed.size || input.mouse.clicked) audio.unlock();
  if (input.take('m')) announce(audio.toggleMute() ? 'Sound off' : 'Sound on');
  if (input.take('p') || input.take('escape')) paused = !paused;
  for (const key of ['1', '2', '3']) {
    if (input.take(key)) world.difficulty = Number(key) - 1;
  }
  const startPressed = input.take('enter') || ((world.phase === 'menu' || world.phase === 'fulltime') && input.take(' '));
  if (world.phase === 'menu' && (startPressed || (input.mouse.clicked && inside(input.mouse, BUTTONS.start)))) {
    world.startMatch();
    announce('Kick off. Azure Comets against Crimson Rovers');
  } else if (world.phase === 'fulltime' && (startPressed || input.take('r') || (input.mouse.clicked && inside(input.mouse, BUTTONS.restart)))) {
    world.startMatch();
  } else if (input.take('r') && world.phase !== 'menu') {
    world.startMatch();
    paused = false;
  }

  const shootDown = input.keys.has('k') || input.keys.has('x');
  const controls = {
    axis: input.axis(),
    sprint: input.keys.has('shift'),
    pass: input.take(' ') || input.take('z') || (input.mouse.clicked && world.phase === 'play'),
    through: input.take('j') || input.take('c'),
    shootDown,
    shootReleased: shootWasDown && !shootDown,
    tackle: input.take('l') || input.take('v'),
    switchPlayer: input.take('q'),
    mouse: input.mouse,
    mouseClicked: input.mouse.clicked,
  };
  shootWasDown = shootDown;
  if (!paused && !shot) world.update(controls, dt);
  handleEvents();
  renderer.draw(world, paused, audio.muted);
  input.endFrame();
}
requestAnimationFrame(frame);
