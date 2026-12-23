const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const assets = path.resolve(__dirname, '../android/assets');
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.dict': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream',
};

async function serveVoice(request, response, port) {
  if (process.platform !== 'win32') { response.writeHead(503).end(); return; }
  if (request.method !== 'POST' || request.headers.origin !== `http://127.0.0.1:${port}`
      || request.headers['content-type'] !== 'application/json') { response.writeHead(403).end(); return; }
  let input = '';
  try {
    request.setEncoding('utf8');
    for await (const chunk of request) {
      input += chunk;
      if (input.length > 3600) { response.writeHead(413).end(); return; }
    }
    const { text, rate } = JSON.parse(input);
    if (typeof text !== 'string' || text.length > 280 || !text.trim() || ![0.8, 1].includes(rate)) throw new Error('invalid speech');
    const shell = process.env.SPEAK_POWERSHELL || (process.platform === 'win32' ? 'powershell.exe' : 'pwsh.exe');
    const engine = spawn(shell, ['-NoProfile', '-NonInteractive', '-File', path.join(__dirname, 'preview-voice.ps1')], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
    });
    const output = [];
    const timer = setTimeout(() => engine.kill(), 15000);
    engine.stdout.on('data', chunk => output.push(chunk));
    engine.stdin.on('error', () => {});
    engine.on('error', () => { if (!response.writableEnded) response.writeHead(503).end(); });
    engine.on('close', code => {
      clearTimeout(timer);
      if (response.writableEnded) return;
      const wave = Buffer.concat(output);
      if (code || wave.toString('ascii', 0, 4) !== 'RIFF') { response.writeHead(503).end(); return; }
      response.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' }).end(wave);
    });
    response.on('close', () => { if (!response.writableEnded) engine.kill(); });
    engine.stdin.end(JSON.stringify({ text, rate }), 'utf8');
  } catch (error) {
    if (!response.writableEnded) response.writeHead(400).end();
  }
}

function startPreview(port = 0) {
  const server = http.createServer(async (request, response) => {
    let file;
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      if (url.pathname === '/local-voice') { await serveVoice(request, response, server.address().port); return; }
      const name = decodeURIComponent(url.pathname === '/' ? '/reader.html' : url.pathname);
      file = path.resolve(assets, `.${name}`);
      const relative = path.relative(assets, file);
      if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('invalid path');
      const stat = await fs.promises.stat(file);
      if (!stat.isFile()) throw new Error('not a file');
      response.writeHead(200, {
        'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
      });
      if (request.method === 'HEAD') response.end();
      else fs.createReadStream(file).on('error', () => response.destroy()).pipe(response);
    } catch (error) {
      response.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      server,
      url: `http://127.0.0.1:${server.address().port}/reader.html`,
      homeUrl: `http://127.0.0.1:${server.address().port}/index.html`,
    }));
  });
}

if (require.main === module) {
  const port = Number(process.env.SPEAK_PREVIEW_PORT) || 4173;
  startPreview(port).then(({ url, homeUrl }) => {
    console.log(`Reader ${url}`);
    console.log(`Home   ${homeUrl}`);
    if (process.argv.includes('--open') && process.platform === 'win32') {
      const browser = spawn('explorer.exe', [homeUrl], { detached: true, stdio: 'ignore', windowsHide: true });
      browser.on('error', () => console.log('Open the URL in Edge or Chrome.'));
      browser.unref();
    }
  }).catch(error => {
    console.error(`${error.message}（端口 ${port} 被占用时可设置 SPEAK_PREVIEW_PORT 换一个）`);
    process.exitCode = 1;
  });
}

module.exports = { startPreview };
