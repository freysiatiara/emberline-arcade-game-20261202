// Short-lived sparks and bursts: the catch flash, the debris explosion, the supernova
// flare. A fixed pool, allocated once at boot; nothing here allocates after that. The
// particles use the game's seeded random, so a screenshot scene renders the same every time.

export function createParticles(random) {
  const parts = [];
  for (let index = 0; index < 160; index += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  }

  function burst(x, y, color, count, speed, size) {
    let made = 0;
    for (let index = 0; index < parts.length && made < count; index += 1) {
      const part = parts[index];
      if (part.active) continue;
      const angle = random() * Math.PI * 2;
      const push = speed * (0.4 + random() * 0.6);
      part.active = true;
      part.x = x;
      part.y = y;
      part.vx = Math.cos(angle) * push;
      part.vy = Math.sin(angle) * push - speed * 0.3;
      part.maxLife = 0.45 + random() * 0.35;
      part.life = part.maxLife;
      part.size = size * (0.7 + random() * 0.6);
      part.color = color;
      made += 1;
    }
  }

  function step(dt) {
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      if (!part.active) continue;
      part.life -= dt;
      if (part.life <= 0) {
        part.active = false;
        continue;
      }
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.vy += 420 * dt;
      part.vx *= Math.max(0, 1 - 1.6 * dt);
    }
  }

  function draw(context) {
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      if (!part.active) continue;
      context.globalAlpha = Math.max(0, part.life / part.maxLife);
      context.fillStyle = part.color;
      context.beginPath();
      context.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function clear() {
    for (let index = 0; index < parts.length; index += 1) parts[index].active = false;
  }

  return { burst, step, draw, clear };
}
