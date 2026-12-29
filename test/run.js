// Runs tests side by side and prints one line for each: node test/run.js screen songs   (no names: all of them)
// Serves dist/ on port 8765 if nothing else does. Full output goes to /tmp/targetnote-tests/<name>.txt.
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LOGS = '/tmp/targetnote-tests';
const AT_ONCE = 3; // more than this skews the tests that measure timing
const TIME_LIMIT = 280; // seconds

const serving = () =>
  new Promise(done => {
    http.get('http://localhost:8765/index.html', res => done(res.resume().statusCode === 200)).on('error', () => done(false));
  });

const runTest = name =>
  new Promise(done => {
    const log = fs.createWriteStream(`${LOGS}/${name}.txt`);
    const started = Date.now();
    const child = spawn('node', [`test/${name}.js`], { cwd: ROOT, timeout: TIME_LIMIT * 1000 });
    let out = '';
    const keep = chunk => {
      out += chunk;
      log.write(chunk);
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    child.on('close', code => {
      log.end();
      // some tests report a failure in their output and still exit with 0
      const passed = code === 0 && !/^\s*FAIL\b|^(ERRORS|FAILS) (?!none)/m.test(out);
      console.log(`${passed ? 'pass' : 'FAIL'}  ${name}  ${Math.round((Date.now() - started) / 1000)} s`);
      done(passed);
    });
  });

(async () => {
  fs.mkdirSync(LOGS, { recursive: true });
  const all = fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'run.js' && !f.startsWith('render-'));
  const names = process.argv.length > 2 ? process.argv.slice(2) : all.map(f => f.slice(0, -3));
  const server = (await serving())
    ? null
    : spawn('python3', ['-m', 'http.server', '8765', '--directory', 'dist'], { cwd: ROOT, stdio: 'ignore' });
  while (!(await serving())) await new Promise(r => setTimeout(r, 100));

  const queue = [...names];
  let failed = 0;
  const worker = async () => {
    while (queue.length) if (!(await runTest(queue.shift()))) failed++;
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  if (server) server.kill();
  console.log(failed ? `${failed} of ${names.length} failed, see ${LOGS}` : `all ${names.length} passed`);
  process.exit(failed ? 1 : 0);
})();
