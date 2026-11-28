const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log('LOG', m.text()));
  await p.goto('http://localhost:8765/render.html'); await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
  await p.addScriptTag({ path: __dirname + '/rig.js' }); await p.addScriptTag({ path: __dirname + '/poses.js' }); await p.addScriptTag({ path: __dirname + '/nature.js' }); await p.addScriptTag({ path: __dirname + '/tanks.js' }); await p.addScriptTag({ path: __dirname + '/fort.js' }); await p.addScriptTag({ path: __dirname + '/house3d.js' });
  const job = process.argv[2] ? require(process.argv[2]) : null;
  const out = await p.evaluate(job ? job.fn : (() => {
    const a = RIG.actor(0); RIG.setPose(a, { anim: 'Idle_Gun_Pointing' }); const r = [];
    for (const fa of [0, 1.57, 3.14, -0.35]) r.push(RIG.render(a, fa, 4, [64, 64]));
    return r;
  }), job ? job.arg : undefined);
  out.forEach((o, i) => { if (o.url.startsWith('data:,')) fs.writeFileSync(__dirname + '/' + ((job && job.out) || 'sprites.json'), decodeURIComponent(o.url.slice(6))); else fs.writeFileSync(__dirname + `/o${i}.png`, Buffer.from(o.url.split(',')[1], 'base64')); });
  await b.close();
})();
