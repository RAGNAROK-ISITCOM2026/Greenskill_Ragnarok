// Production server: serves the built game (dist/) and the curl API on one port.
//   npm run build && npm run serve        →  http://localhost:8080
// Set PORT / HOST to change where it listens (default 0.0.0.0 so other machines can curl it).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archiveApi } from './api.mjs';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.env.PORT) || 8080;
const host = process.env.HOST || '0.0.0.0';
const api = archiveApi();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

if (!existsSync(join(dist, 'index.html'))) { console.error('dist/ is missing: run "npm run build" first.'); process.exit(1); }

createServer((req, res) => {
    api(req, res, () => {
        const path = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname);
        let file = normalize(join(dist, path));
        if (!file.startsWith(dist)) { res.writeHead(403); return res.end(); }
        // Unknown paths (/timeline, /exhibit/higgs…) are client-side routes: serve the app.
        if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
        res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
        createReadStream(file).pipe(res);
    });
}).listen(port, host, () => console.log(`The Human Archive is open on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}  (API: /api)`));
