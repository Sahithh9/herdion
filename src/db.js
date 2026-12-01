import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DAILY_PACKS,
  getPackForDay,
  getPreviousDayKey,
  getTodayKey,
  resolveTribeForPicks
} from './questions.js';

export function createDatabase(dbPath = join(process.cwd(), 'data', 'herdion.sqlite')) {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS vote_counts (
      day_key TEXT NOT NULL,
      question_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      personal_votes INTEGER NOT NULL DEFAULT 0,
      guess_votes INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (day_key, question_id, option_id)
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      personal_option_id TEXT NOT NULL,
      guess_option_id TEXT NOT NULL,
      is_majority_hit INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (day_key, session_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS partner_questions (
      id TEXT PRIMARY KEY,
      brand_name TEXT NOT NULL,
      category TEXT NOT NULL,
      prompt TEXT NOT NULL,
      options_json TEXT NOT NULL,
      active_day TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tribe_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_key TEXT NOT NULL,
      pack_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      hot_take TEXT NOT NULL DEFAULT '',
      tribe_id TEXT NOT NULL,
      tribe_name TEXT NOT NULL,
      picks_json TEXT NOT NULL,
      score INTEGER NOT NULL,
      hits INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (day_key, pack_id, session_id)
    );
  `);

  const upsertSeedStmt = db.prepare(`
    INSERT INTO vote_counts (day_key, question_id, option_id, personal_votes, guess_votes)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(day_key, question_id, option_id) DO NOTHING
  `);

  const selectCountsStmt = db.prepare(`
    SELECT option_id, personal_votes, guess_votes
    FROM vote_counts
    WHERE day_key = ? AND question_id = ?
  `);

  const incrementPersonalStmt = db.prepare(`
    UPDATE vote_counts
    SET personal_votes = personal_votes + 1
    WHERE day_key = ? AND question_id = ? AND option_id = ?
  `);

  const incrementGuessStmt = db.prepare(`
    UPDATE vote_counts
    SET guess_votes = guess_votes + 1
    WHERE day_key = ? AND question_id = ? AND option_id = ?
  `);

  const insertSubmissionStmt = db.prepare(`
    INSERT INTO submissions (
      day_key, session_id, question_id, personal_option_id, guess_option_id, is_majority_hit
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(day_key, session_id, question_id) DO NOTHING
  `);

  const existingSubmissionStmt = db.prepare(`
    SELECT personal_option_id, guess_option_id, is_majority_hit
    FROM submissions
    WHERE day_key = ? AND session_id = ? AND question_id = ?
  `);

  const getPartnerQuestionsForDayStmt = db.prepare(`
    SELECT id, brand_name, category, prompt, options_json, active_day
    FROM partner_questions
    WHERE active_day = ?
    ORDER BY created_at DESC
  `);

  const insertPartnerQuestionStmt = db.prepare(`
    INSERT INTO partner_questions (id, brand_name, category, prompt, options_json, active_day)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const upsertTribeMemberStmt = db.prepare(`
    INSERT INTO tribe_members (
      day_key, pack_id, session_id, display_name, hot_take, tribe_id, tribe_name, picks_json, score, hits
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(day_key, pack_id, session_id) DO UPDATE SET
      display_name = excluded.display_name,
      hot_take = excluded.hot_take,
      tribe_id = excluded.tribe_id,
      tribe_name = excluded.tribe_name,
      picks_json = excluded.picks_json,
      score = excluded.score,
      hits = excluded.hits
  `);

  const listTribeMembersStmt = db.prepare(`
    SELECT session_id, display_name, hot_take, tribe_id, tribe_name, picks_json, score, hits, created_at
    FROM tribe_members
    WHERE day_key = ? AND pack_id = ?
    ORDER BY id DESC
  `);

  const listYesterdaySessionsStmt = db.prepare(`
    SELECT session_id, tribe_id
    FROM tribe_members
    WHERE day_key = ?
  `);

  function getQuestionsForDay(dayKey = getTodayKey(), packIndex = null) {
    const basePack = getPackForDay(dayKey, packIndex);
    const customRows = getPartnerQuestionsForDayStmt.all(dayKey);
    const customQuestions = customRows.map((row) => {
      const parsedOptions = JSON.parse(row.options_json);
      return {
        id: row.id,
        category: row.category,
        sponsor: `Sponsored • ${row.brand_name}`,
        prompt: row.prompt,
        isPartnerCustom: true,
        options: parsedOptions.map((label, idx) => ({
          id: String.fromCharCode(97 + idx),
          label,
          tribe: basePack.tribes[idx % basePack.tribes.length].id,
          seedPersonal: 0,
          seedGuess: 0
        }))
      };
    });

    const questions = customQuestions.length > 0
      ? [...basePack.questions.slice(0, 4), customQuestions[0]]
      : basePack.questions;

    return {
      ...basePack,
      questions
    };
  }

  function ensureQuestionSeeded(dayKey, question) {
    for (const opt of question.options) {
      upsertSeedStmt.run(
        dayKey,
        question.id,
        opt.id,
        opt.seedPersonal ?? 0,
        opt.seedGuess ?? 0
      );
    }
  }

  function computeStats(dayKey, question) {
    ensureQuestionSeeded(dayKey, question);
    const rows = selectCountsStmt.all(dayKey, question.id);
    const countMap = new Map(rows.map((r) => [r.option_id, r]));

    const totalPersonal = rows.reduce((sum, r) => sum + r.personal_votes, 0);
    const totalGuess = rows.reduce((sum, r) => sum + r.guess_votes, 0);

    let majorityOptionId = question.options[0].id;
    let maxPersonalVotes = -1;

    const breakdown = question.options.map((opt) => {
      const counts = countMap.get(opt.id) || { personal_votes: 0, guess_votes: 0 };
      if (counts.personal_votes > maxPersonalVotes) {
        maxPersonalVotes = counts.personal_votes;
        majorityOptionId = opt.id;
      }
      const personalPct = totalPersonal > 0
        ? Math.round((counts.personal_votes / totalPersonal) * 1000) / 10
        : 0;
      const guessPct = totalGuess > 0
        ? Math.round((counts.guess_votes / totalGuess) * 1000) / 10
        : 0;
      return {
        id: opt.id,
        label: opt.label,
        personalVotes: counts.personal_votes,
        guessVotes: counts.guess_votes,
        personalPct,
        guessPct,
        perceptionGap: Math.round((guessPct - personalPct) * 10) / 10
      };
    });

    return {
      questionId: question.id,
      totalPersonalVotes: totalPersonal,
      totalGuessVotes: totalGuess,
      majorityOptionId,
      breakdown
    };
  }

  function findQuestion(dayKey, questionId, packIndex = null) {
    const pack = getQuestionsForDay(dayKey, packIndex);
    const found = pack.questions.find((q) => q.id === questionId);
    if (found) return found;
    for (const p of DAILY_PACKS) {
      const q = p.questions.find((item) => item.id === questionId);
      if (q) return q;
    }
    return null;
  }

  function recordVote({ dayKey, sessionId, questionId, personalOptionId, guessOptionId, packIndex = null }) {
    const question = findQuestion(dayKey, questionId, packIndex);
    if (!question) {
      throw new Error('Question not found');
    }
    const validIds = new Set(question.options.map((o) => o.id));
    if (!validIds.has(personalOptionId) || !validIds.has(guessOptionId)) {
      throw new Error('Invalid option selected');
    }

    ensureQuestionSeeded(dayKey, question);

    const existing = existingSubmissionStmt.get(dayKey, sessionId, questionId);
    if (!existing) {
      incrementPersonalStmt.run(dayKey, questionId, personalOptionId);
      incrementGuessStmt.run(dayKey, questionId, guessOptionId);
    }

    const stats = computeStats(dayKey, question);
    const actualGuessId = existing ? existing.guess_option_id : guessOptionId;
    const actualPersonalId = existing ? existing.personal_option_id : personalOptionId;
    const hitMajority = actualGuessId === stats.majorityOptionId;

    if (!existing) {
      insertSubmissionStmt.run(
        dayKey,
        sessionId,
        questionId,
        personalOptionId,
        guessOptionId,
        hitMajority ? 1 : 0
      );
    }

    const personalEntry = stats.breakdown.find((b) => b.id === actualPersonalId);
    return {
      ...stats,
      alreadyVoted: Boolean(existing),
      yourPersonalId: actualPersonalId,
      yourGuessId: actualGuessId,
      hitMajority,
      personalRarityPct: personalEntry ? personalEntry.personalPct : 0
    };
  }

  function countPickMatches(picksA = [], picksB = []) {
    let matches = 0;
    const len = Math.min(picksA.length, picksB.length);
    for (let i = 0; i < len; i++) {
      if (picksA[i] === picksB[i]) matches += 1;
    }
    return matches;
  }

  function buildTribeView({ dayKey, sessionId = null, picks = null, packIndex = null }) {
    const pack = getQuestionsForDay(dayKey, packIndex);
    const liveRows = listTribeMembersStmt.all(dayKey, pack.packId);
    const yesterdayRows = listYesterdaySessionsStmt.all(getPreviousDayKey(dayKey));
    const yesterdayMap = new Map(yesterdayRows.map((r) => [r.session_id, r.tribe_id]));

    const liveByTribe = new Map(pack.tribes.map((t) => [t.id, []]));
    let myRecord = null;

    for (const row of liveRows) {
      const memberPicks = JSON.parse(row.picks_json || '[]');
      const member = {
        sessionId: row.session_id,
        name: row.display_name,
        hotTake: row.hot_take,
        tribeId: row.tribe_id,
        picks: memberPicks,
        score: row.score,
        hits: row.hits,
        isLivePlayer: true,
        isYou: Boolean(sessionId && row.session_id === sessionId),
        returnedFromYesterday: yesterdayMap.get(row.session_id) === row.tribe_id
      };
      if (liveByTribe.has(row.tribe_id)) {
        liveByTribe.get(row.tribe_id).push(member);
      }
      if (member.isYou) {
        myRecord = member;
      }
    }

    const activePicks = myRecord ? myRecord.picks : picks;
    const assignedTribe = activePicks
      ? resolveTribeForPicks(pack, activePicks)
      : null;

    const leaderboard = pack.tribes.map((tribe) => {
      const liveMembers = liveByTribe.get(tribe.id) || [];
      const seededMembers = (tribe.seedMembers || []).map((m) => ({
        ...m,
        tribeId: tribe.id,
        isLivePlayer: false,
        isYou: false
      }));
      const allMembers = [...liveMembers, ...seededMembers];
      const totalScore = allMembers.reduce((sum, m) => sum + m.score, 0);
      const avgScore = allMembers.length > 0 ? Math.round(totalScore / allMembers.length) : 0;

      return {
        id: tribe.id,
        name: tribe.name,
        emoji: tribe.emoji,
        tagline: tribe.tagline,
        memberCount: allMembers.length,
        totalScore,
        avgScore,
        isMine: assignedTribe ? assignedTribe.id === tribe.id : false,
        members: allMembers
      };
    });

    leaderboard.sort((a, b) => b.avgScore - a.avgScore || b.memberCount - a.memberCount);
    leaderboard.forEach((item, idx) => {
      item.rank = idx + 1;
    });

    const myTribeBoard = assignedTribe
      ? leaderboard.find((t) => t.id === assignedTribe.id)
      : null;

    const roster = myTribeBoard
      ? myTribeBoard.members.map((m) => ({
          name: m.name,
          hotTake: m.hotTake,
          score: m.score,
          hits: m.hits,
          isLivePlayer: m.isLivePlayer,
          isYou: m.isYou,
          returnedFromYesterday: Boolean(m.returnedFromYesterday),
          matchCount: activePicks ? countPickMatches(activePicks, m.picks) : 0,
          totalQuestions: pack.questions.length
        }))
      : [];

    roster.sort((a, b) => {
      if (a.isYou !== b.isYou) return a.isYou ? -1 : 1;
      if (a.isLivePlayer !== b.isLivePlayer) return a.isLivePlayer ? -1 : 1;
      return b.matchCount - a.matchCount || b.score - a.score;
    });

    return {
      dayKey,
      packId: pack.packId,
      theme: pack.theme,
      hasJoined: Boolean(myRecord),
      myDisplayName: myRecord ? myRecord.name : null,
      myTribe: myTribeBoard
        ? {
            id: myTribeBoard.id,
            name: myTribeBoard.name,
            emoji: myTribeBoard.emoji,
            tagline: myTribeBoard.tagline,
            rank: myTribeBoard.rank,
            avgScore: myTribeBoard.avgScore,
            memberCount: myTribeBoard.memberCount
          }
        : null,
      roster,
      leaderboard: leaderboard.map(({ members, ...summary }) => ({
        ...summary,
        previewMembers: members.slice(0, 4).map((m) => ({
          name: m.name,
          hotTake: m.hotTake,
          score: m.score,
          isYou: Boolean(m.isYou),
          isLivePlayer: Boolean(m.isLivePlayer),
          returnedFromYesterday: Boolean(m.returnedFromYesterday),
          matchCount: activePicks ? countPickMatches(activePicks, m.picks) : 0,
          totalQuestions: pack.questions.length
        }))
      }))
    };
  }

  function joinTribe({ dayKey, sessionId, displayName, hotTake = '', picks, score, hits, packIndex = null }) {
    const cleanName = String(displayName || '').trim().slice(0, 24);
    const cleanTake = String(hotTake || '').trim().slice(0, 90);
    if (!cleanName) {
      throw new Error('Please enter a display name.');
    }
    if (!Array.isArray(picks) || picks.length === 0) {
      throw new Error('Complete today’s questions before joining a tribe.');
    }

    const pack = getQuestionsForDay(dayKey, packIndex);
    const tribe = resolveTribeForPicks(pack, picks);
    const cleanScore = Math.max(0, Number.parseInt(score, 10) || 0);
    const cleanHits = Math.max(0, Number.parseInt(hits, 10) || 0);

    upsertTribeMemberStmt.run(
      dayKey,
      pack.packId,
      sessionId,
      cleanName,
      cleanTake,
      tribe.id,
      tribe.name,
      JSON.stringify(picks),
      cleanScore,
      cleanHits
    );

    return buildTribeView({ dayKey, sessionId, picks, packIndex });
  }

  function getInsights(dayKey = getTodayKey(), packIndex = null) {
    const pack = getQuestionsForDay(dayKey, packIndex);
    const items = pack.questions.map((question) => {
      const stats = computeStats(dayKey, question);
      const topPersonal = [...stats.breakdown].sort((a, b) => b.personalPct - a.personalPct)[0];
      const topPerceived = [...stats.breakdown].sort((a, b) => b.guessPct - a.guessPct)[0];
      const maxGap = [...stats.breakdown].sort(
        (a, b) => Math.abs(b.perceptionGap) - Math.abs(a.perceptionGap)
      )[0];

      return {
        id: question.id,
        category: question.category,
        sponsor: question.sponsor || 'Organic Daily Culture',
        prompt: question.prompt,
        totalResponses: stats.totalPersonalVotes,
        actualWinner: topPersonal,
        perceivedWinner: topPerceived,
        hasPerceptionMismatch: topPersonal.id !== topPerceived.id,
        biggestGapOption: maxGap,
        breakdown: stats.breakdown
      };
    });

    const totalVotes = items.reduce((sum, item) => sum + item.totalResponses, 0);
    const realSubmissionCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM submissions WHERE day_key = ?')
      .get(dayKey).cnt;

    return {
      dayKey,
      puzzleNumber: pack.puzzleNumber,
      title: pack.title,
      totalAggregatedResponses: totalVotes,
      livePlayerSubmissions: realSubmissionCount,
      questions: items
    };
  }

  function createPartnerQuestion({ brandName, category, prompt, options, activeDay = getTodayKey() }) {
    const cleanBrand = String(brandName || '').trim();
    const cleanCategory = String(category || 'Brand Pulse').trim();
    const cleanPrompt = String(prompt || '').trim();
    const cleanOptions = Array.isArray(options)
      ? options.map((o) => String(o).trim()).filter(Boolean)
      : [];

    if (!cleanBrand || !cleanPrompt || cleanOptions.length < 2 || cleanOptions.length > 4) {
      throw new Error('Provide a brand name, prompt, and 2 to 4 options.');
    }

    const id = `partner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    insertPartnerQuestionStmt.run(
      id,
      cleanBrand,
      cleanCategory,
      cleanPrompt,
      JSON.stringify(cleanOptions),
      activeDay
    );
    return { id, brandName: cleanBrand, category: cleanCategory, prompt: cleanPrompt, options: cleanOptions, activeDay };
  }

  return {
    db,
    getQuestionsForDay,
    recordVote,
    buildTribeView,
    joinTribe,
    getInsights,
    createPartnerQuestion
  };
}
