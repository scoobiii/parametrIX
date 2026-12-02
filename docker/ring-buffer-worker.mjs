import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.RING_BUFFER_PORT || 8788);
const SHM_ROOT = fs.existsSync('/dev/shm') ? '/dev/shm' : os.tmpdir();
const BUFFER_DIR =
  process.env.RING_BUFFER_DIR || path.join(SHM_ROOT, 'parametrix-ring-buffer');
const MAX_CAPACITY = Math.max(8, Number(process.env.RING_BUFFER_CAPACITY || 256));

fs.mkdirSync(BUFFER_DIR, { recursive: true });

const ringSlots = [];
let writeCursor = 0;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
      if (raw.length > 4 * 1024 * 1024) {
        reject(new Error('Payload do Ring Buffer excedeu 4MB.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.url === '/health' && req.method === 'GET') {
    res.end(
      JSON.stringify({
        ok: true,
        engine: 'docker-shm-ring-buffer-worker',
        bufferDir: BUFFER_DIR,
        capacity: MAX_CAPACITY,
        bufferedCount: ringSlots.length,
        pid: process.pid,
      })
    );
    return;
  }

  if (req.url === '/ring/state' && req.method === 'GET') {
    res.end(
      JSON.stringify({
        ok: true,
        capacity: MAX_CAPACITY,
        writeCursor,
        items: ringSlots,
      })
    );
    return;
  }

  if (req.url === '/ring/sync-batch' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const entries = Array.isArray(body.entries) ? body.entries : [body];
      const timestamp = new Date().toISOString();
      const batchHash = crypto
        .createHash('sha256')
        .update(JSON.stringify({ entries, timestamp }))
        .digest('hex');

      for (const item of entries) {
        const slot = { seq: writeCursor, payload: item, syncedAt: timestamp };
        if (ringSlots.length < MAX_CAPACITY) {
          ringSlots.push(slot);
        } else {
          ringSlots[writeCursor % MAX_CAPACITY] = slot;
        }
        writeCursor += 1;
      }

      const snapshotPath = path.join(BUFFER_DIR, 'ring-latest.json');
      fs.writeFileSync(
        snapshotPath,
        JSON.stringify({ batchHash, writeCursor, count: ringSlots.length, items: ringSlots }),
        'utf8'
      );

      res.end(
        JSON.stringify({
          ok: true,
          batchHash,
          accepted: entries.length,
          bufferedCount: ringSlots.length,
          snapshotPath,
        })
      );
    } catch (err) {
      res.statusCode = 400;
      res.end(
        JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'Not Found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ParametrIX Ring Buffer Worker ativo em http://0.0.0.0:${PORT} (${BUFFER_DIR})`);
});
