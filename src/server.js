import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db.js';
import { getTodayKey } from './questions.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = join(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 64 * 1024) {
      throw new Error('Request body too large');
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function escapeCsvCell(value) {
  const text = String(value ?? '');
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function stripSeedsForClient(pack) {
  return {
    dayKey: pack.dayKey,
    puzzleNumber: pack.puzzleNumber,
    packId: pack.packId,
    theme: pack.theme || pack.title,
    title: pack.title,
    tribes: (pack.tribes || []).map((t) => ({
      id: t.id,
      name: t.name,
      emoji: t.emoji,
      tagline: t.tagline
    })),
    questions: pack.questions.map((q) => ({
      id: q.id,
      category: q.category,
      sponsor: q.isPartnerCustom ? q.sponsor : null,
      prompt: q.prompt,
      options: q.options.map((o) => ({ id: o.id, label: o.label, tribe: o.tribe }))
    }))
  };
}

export function createApp({ dbPath = process.env.DB_PATH } = {}) {
  const store = createDatabase(dbPath);

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const pathname = url.pathname;

      if (req.method === 'GET' && pathname === '/healthz') {
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'GET' && pathname === '/api/daily') {
        const dayKey = url.searchParams.get('day') || getTodayKey();
        const packParam = url.searchParams.get('pack');
        const packIndex = packParam !== null ? Number.parseInt(packParam, 10) : null;
        const pack = store.getQuestionsForDay(
          dayKey,
          Number.isNaN(packIndex) ? null : packIndex
        );
        return sendJson(res, 200, stripSeedsForClient(pack));
      }

      if (req.method === 'POST' && pathname === '/api/vote') {
        const body = await readJsonBody(req);
        const dayKey = String(body.dayKey || getTodayKey());
        const sessionId = String(body.sessionId || '').trim();
        const questionId = String(body.questionId || '').trim();
        const personalOptionId = String(body.personalOptionId || '').trim();
        const guessOptionId = String(body.guessOptionId || '').trim();
        const packIndex = body.packIndex !== undefined && body.packIndex !== null
          ? Number.parseInt(body.packIndex, 10)
          : null;

        if (!sessionId || !questionId || !personalOptionId || !guessOptionId) {
          return sendJson(res, 400, { error: 'Missing required vote fields.' });
        }

        const result = store.recordVote({
          dayKey,
          sessionId,
          questionId,
          personalOptionId,
          guessOptionId,
          packIndex: Number.isNaN(packIndex) ? null : packIndex
        });
        return sendJson(res, 200, result);
      }

      if (req.method === 'GET' && pathname === '/api/tribes') {
        const dayKey = url.searchParams.get('day') || getTodayKey();
        const sessionId = url.searchParams.get('sessionId') || null;
        const picksParam = url.searchParams.get('picks');
        const picks = picksParam ? picksParam.split(',').filter(Boolean) : null;
        const packParam = url.searchParams.get('pack');
        const packIndex = packParam !== null ? Number.parseInt(packParam, 10) : null;

        const view = store.buildTribeView({
          dayKey,
          sessionId,
          picks,
          packIndex: Number.isNaN(packIndex) ? null : packIndex
        });
        return sendJson(res, 200, view);
      }

      if (req.method === 'POST' && pathname === '/api/tribes/join') {
        const body = await readJsonBody(req);
        const dayKey = String(body.dayKey || getTodayKey());
        const sessionId = String(body.sessionId || '').trim();
        const packIndex = body.packIndex !== undefined && body.packIndex !== null
          ? Number.parseInt(body.packIndex, 10)
          : null;

        if (!sessionId) {
          return sendJson(res, 400, { error: 'Missing sessionId.' });
        }

        const view = store.joinTribe({
          dayKey,
          sessionId,
          displayName: body.displayName,
          hotTake: body.hotTake || '',
          picks: body.picks,
          score: body.score,
          hits: body.hits,
          packIndex: Number.isNaN(packIndex) ? null : packIndex
        });
        return sendJson(res, 200, view);
      }

      if (req.method === 'GET' && pathname === '/api/insights') {
        const dayKey = url.searchParams.get('day') || getTodayKey();
        const packParam = url.searchParams.get('pack');
        const packIndex = packParam !== null ? Number.parseInt(packParam, 10) : null;
        const insights = store.getInsights(
          dayKey,
          Number.isNaN(packIndex) ? null : packIndex
        );
        return sendJson(res, 200, insights);
      }

      if (req.method === 'GET' && pathname === '/api/insights/export.csv') {
        const dayKey = url.searchParams.get('day') || getTodayKey();
        const insights = store.getInsights(dayKey);
        const rows = [
          [
            'Day',
            'Question ID',
            'Category',
            'Sponsor Slot',
            'Prompt',
            'Option',
            'Actual Preference (%)',
            'Perceived Majority (%)',
            'Perception Gap (%)',
            'Actual Votes',
            'Guess Votes'
          ].join(',')
        ];

        for (const q of insights.questions) {
          for (const opt of q.breakdown) {
            rows.push(
              [
                escapeCsvCell(insights.dayKey),
                escapeCsvCell(q.id),
                escapeCsvCell(q.category),
                escapeCsvCell(q.sponsor),
                escapeCsvCell(q.prompt),
                escapeCsvCell(opt.label),
                opt.personalPct,
                opt.guessPct,
                opt.perceptionGap,
                opt.personalVotes,
                opt.guessVotes
              ].join(',')
            );
          }
        }

        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="herdion-insights-${dayKey}.csv"`,
          'Cache-Control': 'no-store'
        });
        res.end(rows.join('\n'));
        return;
      }

      if (req.method === 'POST' && pathname === '/api/partner-questions') {
        const body = await readJsonBody(req);
        const created = store.createPartnerQuestion({
          brandName: body.brandName,
          category: body.category,
          prompt: body.prompt,
          options: body.options,
          activeDay: body.activeDay || getTodayKey()
        });
        return sendJson(res, 201, created);
      }

      // Static frontend routing
      if (req.method === 'GET') {
        let target = pathname === '/' ? '/index.html' : pathname;
        if (target === '/insights') target = '/insights.html';

        const safePath = normalize(target).replace(/^(\.\.[/\\])+/, '');
        const filePath = join(PUBLIC_DIR, safePath);
        if (!filePath.startsWith(PUBLIC_DIR)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        try {
          const content = await readFile(filePath);
          const ext = extname(filePath);
          res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': 'no-cache'
          });
          res.end(content);
          return;
        } catch {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
      }

      res.writeHead(405);
      res.end('Method not allowed');
    } catch (error) {
      sendJson(res, 400, { error: error.message || 'Bad request' });
    }
  });

  return { server, store };
}

// Start server when executed directly
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  const { server } = createApp();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Herdion running at http://0.0.0.0:${port}`);
    console.log(`Partner Insights Studio at http://0.0.0.0:${port}/insights`);
  });
}
