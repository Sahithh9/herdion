import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

describe('Herdion API & Game Loop', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp({ dbPath: ':memory:' });
    server = app.server;
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves the game and partner studio pages', async () => {
    const home = await fetch(`${baseUrl}/`);
    assert.equal(home.status, 200);
    const homeHtml = await home.text();
    assert.match(homeHtml, /Herdion/);

    const insightsPage = await fetch(`${baseUrl}/insights`);
    assert.equal(insightsPage.status, 200);
    const insightsHtml = await insightsPage.text();
    assert.match(insightsHtml, /Partner Studio/);
  });

  it('returns daily questions without leaking vote counts', async () => {
    const res = await fetch(`${baseUrl}/api/daily?day=2026-11-29`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.questions.length, 5);
    assert.equal(data.questions[0].options[0].seedPersonal, undefined);
  });

  it('records votes idempotently per session and updates insights', async () => {
    const daily = await (await fetch(`${baseUrl}/api/daily?day=2026-11-29`)).json();
    const q = daily.questions[0];

    const voteRes1 = await fetch(`${baseUrl}/api/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayKey: '2026-11-29',
        sessionId: 'test-session-1',
        questionId: q.id,
        personalOptionId: q.options[0].id,
        guessOptionId: q.options[1].id
      })
    });
    assert.equal(voteRes1.status, 200);
    const v1 = await voteRes1.json();
    assert.equal(v1.alreadyVoted, false);
    assert.equal(typeof v1.hitMajority, 'boolean');
    const firstTotal = v1.totalPersonalVotes;

    // Submitting again for same session/day/question must not double-count
    const voteRes2 = await fetch(`${baseUrl}/api/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayKey: '2026-11-29',
        sessionId: 'test-session-1',
        questionId: q.id,
        personalOptionId: q.options[2].id,
        guessOptionId: q.options[2].id
      })
    });
    const v2 = await voteRes2.json();
    assert.equal(v2.alreadyVoted, true);
    assert.equal(v2.totalPersonalVotes, firstTotal);
    assert.equal(v2.yourPersonalId, q.options[0].id);
  });

  it('supports creating a custom partner question and exporting CSV insights', async () => {
    const createRes = await fetch(`${baseUrl}/api/partner-questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandName: 'Acme Coffee',
        category: 'Beverage',
        prompt: 'What stops you from buying bottled cold brew?',
        options: ['Too pricey', 'Too sweet', 'Prefer fresh', 'Never tried'],
        activeDay: '2026-12-01'
      })
    });
    assert.equal(createRes.status, 201);

    const updatedDaily = await (await fetch(`${baseUrl}/api/daily?day=2026-12-01`)).json();
    assert.equal(updatedDaily.questions.length, 5);
    assert.equal(updatedDaily.questions[4].sponsor, 'Sponsored • Acme Coffee');

    const csvRes = await fetch(`${baseUrl}/api/insights/export.csv?day=2026-12-01`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.match(csvText, /Actual Preference \(%\)/);
    assert.match(csvText, /Acme Coffee/);
  });

  it('assigns Taste Tribes, ranks daily leaderboard, and tracks yesterday continuity', async () => {
    const yesterdayRes = await fetch(`${baseUrl}/api/tribes/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayKey: '2026-11-28',
        sessionId: 'tribe-tester',
        displayName: 'Sahith',
        hotTake: 'Yesterday take',
        picks: ['a', 'd', 'c', 'a', 'a'],
        score: 400,
        hits: 4,
        packIndex: 0
      })
    });
    assert.equal(yesterdayRes.status, 200);

    const todayRes = await fetch(`${baseUrl}/api/tribes/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayKey: '2026-11-29',
        sessionId: 'tribe-tester',
        displayName: 'Sahith',
        hotTake: '$7 coffee is wild',
        picks: ['a', 'd', 'c', 'a', 'a'],
        score: 500,
        hits: 5,
        packIndex: 0
      })
    });
    assert.equal(todayRes.status, 200);
    const view = await todayRes.json();
    assert.equal(view.hasJoined, true);
    assert.equal(view.myTribe.id, 'pragmatists');
    assert.equal(view.leaderboard.length, 4);
    assert.equal(view.roster[0].name, 'Sahith');
    assert.equal(view.roster[0].returnedFromYesterday, true);
    assert.ok(view.roster.some((m) => !m.isYou && m.matchCount >= 3));
  });
});
