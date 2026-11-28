module.exports = { fn: () => {
  const r = []; const keys = Object.keys(POSES.P);
  for (const k of keys) { const a = RIG.actor(0); POSES.build(a, k, 0); r.push(RIG.render(a, -0.35, 3, [64, 64])); }
  return r;
} };
