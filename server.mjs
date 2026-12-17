import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { forecast, workingDate } from './src/app/planner.ts';
import { decisionBy, plan, scenarios } from './src/app/program.ts';

const site = fileURLToPath(new URL('./dist/delivery-dependency-planner/browser/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.ico': 'image/x-icon',
};

function respond(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

export function plannerServer(siteRoot = site) {
  const root = resolve(siteRoot);
  return createServer(async (request, response) => {
    if (request.method !== 'GET') return respond(response, 405, { error: 'Use GET' });
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/healthz') return respond(response, 200, { status: 'ok' });
    if (url.pathname === '/api/forecast') {
      const id = url.searchParams.get('scenario') ?? 'baseline';
      const scenario = scenarios.find(item => item.id === id);
      if (!scenario) return respond(response, 400, { error: 'Unknown scenario' });
      const result = forecast(plan, scenario);
      return respond(response, 200, {
        scenario: id,
        committed: workingDate(plan.start, plan.committedDay, plan.holidays),
        forecast: workingDate(plan.start, result.current.ready, plan.holidays),
        ...result, decisionBy,
      });
    }
    const path = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(root + sep) || !types[extname(path)]) {
      return respond(response, 404, { error: 'Resource unavailable' });
    }
    try {
      if (!(await stat(path)).isFile()) return respond(response, 404, { error: 'Resource unavailable' });
    } catch {
      return respond(response, 404, { error: 'Resource unavailable' });
    }
    response.writeHead(200, { 'Content-Type': types[extname(path)], 'X-Content-Type-Options': 'nosniff' });
    createReadStream(path).on('error', () => response.destroy()).pipe(response);
  });
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 8722);
  const address = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
  plannerServer().listen(port, address, () => console.log('Delivery planner listening on port ' + port));
}
