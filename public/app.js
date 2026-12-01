import { SECTOR_COORDS, createSoundFX, createWorldRenderer } from '/world.js';

const SESSION_KEY = 'herdion_session_id';
const STREAK_KEY = 'herdion_streak_v1';
const PROGRESS_PREFIX = 'herdion_progress_v1_';

const world = createWorldRenderer(
  document.getElementById('spaceCanvas'),
  document.getElementById('spaceBgLayer')
);
const sfx = createSoundFX();

const soundBtn = document.getElementById('soundToggle');
soundBtn.textContent = sfx.isEnabled() ? '🔊' : '🔇';
soundBtn.addEventListener('click', () => {
  soundBtn.textContent = sfx.toggle() ? '🔊' : '🔇';
});

function getSessionId() {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function getStreakData() {
  try {
    return JSON.parse(localStorage.getItem(STREAK_KEY) || '{"count":0,"lastDay":null}');
  } catch {
    return { count: 0, lastDay: null };
  }
}

function bumpStreakForDay(dayKey) {
  const data = getStreakData();
  if (data.lastDay === dayKey) return data.count;
  const prevDay = new Date(`${dayKey}T00:00:00Z`);
  prevDay.setUTCDate(prevDay.getUTCDate() - 1);
  const yesterdayKey = prevDay.toISOString().slice(0, 10);
  const nextCount = data.lastDay === yesterdayKey ? data.count + 1 : 1;
  localStorage.setItem(STREAK_KEY, JSON.stringify({ count: nextCount, lastDay: dayKey }));
  return nextCount;
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 2200);
}

function parseFriendChallenge() {
  const params = new URLSearchParams(window.location.search);
  const rawPicks = params.get('vs');
  if (!rawPicks) return null;
  const picks = rawPicks.split(',').map((p) => p.trim()).filter(Boolean);
  if (picks.length === 0) return null;
  const rawHits = Number.parseInt(params.get('vh') || '', 10);
  return { picks, hits: Number.isNaN(rawHits) ? null : rawHits };
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

const state = {
  sessionId: getSessionId(),
  friendChallenge: parseFriendChallenge(),
  pack: null,
  packIndexOverride: null,
  roundIdx: 0,
  phase: 'personal', // 'personal' | 'guess' | 'reveal' | 'summary'
  personalChoice: null,
  results: [],
  pos: { x: 50, y: 42 },
  trail: [{ x: 50, y: 42 }],
  tribeView: null,
  inspectedMemberKey: null,
  focusedTribeId: null
};

function totalScore() {
  return state.results.reduce((sum, r) => sum + r.points, 0);
}

function saveDailyProgress() {
  if (!state.pack || state.packIndexOverride !== null) return;
  localStorage.setItem(
    `${PROGRESS_PREFIX}${state.pack.dayKey}`,
    JSON.stringify({
      results: state.results,
      completed: state.phase === 'summary'
    })
  );
}

function loadDailyProgress(dayKey) {
  try {
    const raw = localStorage.getItem(`${PROGRESS_PREFIX}${dayKey}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function computeFlightTargetFromPicks(picks) {
  if (!state.pack || picks.length === 0) return { x: 50, y: 42 };
  let sumX = 0;
  let sumY = 0;
  let count = 0;

  picks.forEach((optId, idx) => {
    const q = state.pack.questions[idx];
    const opt = q?.options.find((o) => o.id === optId);
    const coord = SECTOR_COORDS[opt?.tribe];
    if (coord) {
      sumX += coord.x;
      sumY += coord.y;
      count += 1;
    }
  });

  if (count === 0) return { x: 50, y: 42 };
  // Blend center (50, 42) toward cumulative tribe sectors smoothly
  const weight = Math.min(0.88, 0.35 + count * 0.11);
  return {
    x: Math.max(20, Math.min(80, 50 * (1 - weight) + (sumX / count) * weight)),
    y: Math.max(26, Math.min(54, 42 * (1 - weight) + (sumY / count) * weight))
  };
}

function moveAstronaut(targetX, targetY, recordTrail = true) {
  const actor = document.getElementById('playerActor');
  const sprite = document.getElementById('astronautSprite');
  const dx = targetX - state.pos.x;

  actor.classList.add('flying');
  sprite.style.transform = `rotate(${Math.max(-18, Math.min(18, dx * 0.55))}deg)`;
  actor.style.left = `${targetX}%`;
  actor.style.top = `${targetY}%`;

  state.pos = { x: targetX, y: targetY };
  if (recordTrail) {
    state.trail.push({ x: targetX, y: targetY });
    renderFlightTrail();
  }
  world.focusCamera(targetX, targetY, 8);

  clearTimeout(moveAstronaut._timer);
  moveAstronaut._timer = setTimeout(() => {
    actor.classList.remove('flying');
    sprite.style.transform = 'rotate(0deg)';
  }, 850);
}

function renderFlightTrail() {
  const path = document.getElementById('flightTrailPath');
  if (state.trail.length < 2) {
    path.setAttribute('d', '');
    return;
  }
  const d = state.trail
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  path.setAttribute('d', d);
}

function renderHud() {
  document.getElementById('streakVal').textContent = String(getStreakData().count);
  const total = state.pack ? state.pack.questions.length : 5;
  const shownRound = state.phase === 'summary' ? total : state.roundIdx + 1;
  document.getElementById('roundVal').textContent = `${shownRound}/${total}`;
  document.getElementById('scoreVal').textContent = String(totalScore());

  if (state.pack) {
    const themeName = state.pack.theme || state.pack.title;
    document.getElementById('puzzleSubtitle').textContent = state.packIndexOverride !== null
      ? `Bonus Galaxy · ${themeName}`
      : `Daily #${state.pack.puzzleNumber} · ${themeName}`;
  }
}

function renderSectors(targetTribeId = null) {
  const container = document.getElementById('spaceSectors');
  container.replaceChildren();
  if (!state.pack?.tribes) return;

  const rankMap = new Map();
  if (state.tribeView?.leaderboard) {
    for (const item of state.tribeView.leaderboard) {
      rankMap.set(item.id, item);
    }
  }

  for (const tribe of state.pack.tribes) {
    const coord = SECTOR_COORDS[tribe.id] || { x: 50, y: 30 };
    const boardInfo = rankMap.get(tribe.id);

    const node = makeEl('div', 'sector-node');
    node.style.left = `${coord.x}%`;
    node.style.top = `${coord.y}%`;
    if (targetTribeId === tribe.id) node.classList.add('active-target');
    if (boardInfo?.isMine || state.focusedTribeId === tribe.id) node.classList.add('my-tribe');

    const orb = makeEl('div', `sector-orb planet-${tribe.id}`, tribe.emoji);
    node.appendChild(orb);

    const rankPrefix = boardInfo ? `#${boardInfo.rank} ` : '';
    node.appendChild(makeEl('div', 'sector-label', `${rankPrefix}${tribe.name}`));

    node.addEventListener('click', () => {
      state.focusedTribeId = tribe.id;
      const msg = boardInfo
        ? `${tribe.emoji} ${tribe.name} — Rank #${boardInfo.rank} (${boardInfo.avgScore} avg pts, ${boardInfo.memberCount} astronauts)`
        : `${tribe.emoji} ${tribe.name}: ${tribe.tagline}`;
      showToast(msg);
      renderSectors(targetTribeId);
      renderCrewAstronauts();
    });

    container.appendChild(node);
  }
}

function renderCrewAstronauts() {
  const layer = document.getElementById('crewLayer');
  layer.replaceChildren();
  if (!state.tribeView?.leaderboard) return;

  // Show tiny astronauts orbiting their respective sectors in space!
  for (const sector of state.tribeView.leaderboard) {
    const base = SECTOR_COORDS[sector.id];
    if (!base || !Array.isArray(sector.previewMembers)) continue;

    // On summary, show full roster around player's tribe; during gameplay show faint previews
    const membersToShow = sector.isMine && state.phase === 'summary' && state.tribeView.roster.length > 0
      ? state.tribeView.roster.filter((m) => !m.isYou).slice(0, 6)
      : sector.previewMembers.filter((m) => !m.isYou).slice(0, 2);

    membersToShow.forEach((member, idx) => {
      const angle = (idx / Math.max(1, membersToShow.length)) * Math.PI * 1.4 - 0.5;
      const radiusX = sector.id.includes('pragmatists') || sector.id.includes('comfort') ? 7.5 : -7.5;
      const offsetX = Math.cos(angle) * 6.5 + (base.x < 50 ? 6 : -6);
      const offsetY = Math.sin(angle) * 7.5 + 3;
      const x = Math.max(8, Math.min(92, base.x + offsetX + radiusX * 0.15));
      const y = Math.max(15, Math.min(64, base.y + offsetY));

      const key = `${sector.id}:${member.name}:${idx}`;
      const el = makeEl('div', 'crew-mate');
      if (member.matchCount >= 4) el.classList.add('is-twin');
      if (state.inspectedMemberKey === key) el.classList.add('selected');
      el.style.left = `${x}%`;
      el.style.top = `${y}%`;
      el.style.animationDelay = `${(idx * 0.55).toFixed(2)}s`;

      if (state.inspectedMemberKey === key) {
        const pop = makeEl('div', 'crew-bubble');
        if (x < 24) pop.classList.add('align-left');
        if (x > 76) pop.classList.add('align-right');
        if (y < 24) pop.classList.add('flip-down');
        const matchNote = member.matchCount ? ` · ${member.matchCount}/5 match` : '';
        const contNote = member.returnedFromYesterday ? ' · Stayed from yesterday!' : '';
        const takeText = member.hotTake ? `“${member.hotTake}”` : `${member.score} pts`;
        pop.textContent = `${member.name}${matchNote}${contNote} — ${takeText}`;
        el.appendChild(pop);
      }

      el.appendChild(makeEl('div', 'crew-dot', member.name.slice(0, 1).toUpperCase()));
      el.appendChild(makeEl('div', 'crew-name', member.name));

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        state.inspectedMemberKey = state.inspectedMemberKey === key ? null : key;
        if (state.phase === 'summary') {
          hidePlayerBubble();
        }
        renderCrewAstronauts();
      });

      layer.appendChild(el);
    });
  }
}

function updateSpeechBubble(tagText, mainText, phaseClass = '', collapsed = false) {
  const bubble = document.getElementById('speechBubble');
  bubble.className = `speech-bubble ${phaseClass} ${collapsed ? 'collapsed' : ''}`.trim();
  document.getElementById('bubbleTag').textContent = tagText;
  document.getElementById('bubbleText').textContent = mainText;
}

function hidePlayerBubble() {
  document.getElementById('speechBubble').classList.add('collapsed');
}

function togglePlayerBubble() {
  if (state.phase !== 'summary') return;
  const bubble = document.getElementById('speechBubble');
  const willOpen = bubble.classList.contains('collapsed');
  if (willOpen) {
    state.inspectedMemberKey = null;
    renderCrewAstronauts();
    bubble.classList.remove('collapsed');
  } else {
    bubble.classList.add('collapsed');
  }
}

function renderRound() {
  renderHud();
  document.getElementById('dockOverlay').classList.add('hidden');
  const orbit = document.getElementById('choicesOrbit');
  orbit.replaceChildren();

  const question = state.pack.questions[state.roundIdx];
  const latestResult = state.results[state.roundIdx];

  // Update astronaut head speech bubble
  if (state.phase === 'personal') {
    updateSpeechBubble(`Round ${state.roundIdx + 1}/5 · Your Honest Pick`, question.prompt, '');
    renderSectors(null);
  } else if (state.phase === 'guess') {
    updateSpeechBubble(
      'Step 2 · Read the Crowd',
      'Now guess: What did the MAJORITY pick?',
      'phase-guess'
    );
    const chosenOpt = question.options.find((o) => o.id === state.personalChoice);
    renderSectors(chosenOpt?.tribe || null);
  } else if (state.phase === 'reveal' && latestResult) {
    const hit = latestResult.hitMajority;
    const rarity = latestResult.personalRarityPct;
    const tag = hit
      ? `Boost! +${latestResult.points} pts${latestResult.bonusContrarian ? ' (Contrarian Read!)' : ''}`
      : 'Drifted off course · +0 pts';
    const msg = hit
      ? `Spot on! ${rarity}% matched your own pick.`
      : `The crowd went elsewhere! (${rarity}% matched your pick)`;
    updateSpeechBubble(tag, msg, hit ? 'phase-hit' : 'phase-miss');
    const majorityOpt = question.options.find((o) => o.id === latestResult.revealData.majorityOptionId);
    renderSectors(majorityOpt?.tribe || null);
  }

  // Floating beacons (no boxed card!)
  const grid = makeEl('div', 'beacons-grid');
  const breakdownMap = new Map();
  if (state.phase === 'reveal' && latestResult) {
    for (const item of latestResult.revealData.breakdown) {
      breakdownMap.set(item.id, item);
    }
  }

  for (const opt of question.options) {
    const btn = makeEl('button', 'beacon-btn');
    btn.type = 'button';

    if (state.phase === 'reveal' && latestResult) {
      btn.disabled = true;
      const stats = breakdownMap.get(opt.id);
      const isWinner = opt.id === latestResult.revealData.majorityOptionId;
      if (isWinner) btn.classList.add('winner');
      if (opt.id === latestResult.revealData.yourPersonalId) btn.classList.add('mine');

      const fill = makeEl('div', 'beacon-fill');
      requestAnimationFrame(() => {
        fill.style.width = `${stats ? stats.personalPct : 0}%`;
      });
      btn.appendChild(fill);

      const inner = makeEl('div', 'beacon-inner');
      const left = makeEl('div');
      left.appendChild(makeEl('div', '', opt.label));
      const tags = makeEl('div', 'beacon-sub');
      if (isWinner) tags.appendChild(makeEl('span', 'mini-tag crown', '👑 #1 Majority'));
      if (opt.id === latestResult.revealData.yourPersonalId) {
        tags.appendChild(makeEl('span', 'mini-tag mine', 'You'));
      }
      if (opt.id === latestResult.revealData.yourGuessId) {
        tags.appendChild(makeEl('span', 'mini-tag guess', 'Guess'));
      }
      if (tags.childNodes.length > 0) left.appendChild(tags);

      inner.appendChild(left);
      inner.appendChild(makeEl('span', 'beacon-pct', `${stats ? stats.personalPct : 0}%`));
      btn.appendChild(inner);
    } else {
      if (state.phase === 'guess' && opt.id === state.personalChoice) {
        btn.classList.add('mine');
      }
      const inner = makeEl('div', 'beacon-inner');
      const left = makeEl('div');
      left.appendChild(makeEl('div', '', opt.label));
      if (state.phase === 'guess' && opt.id === state.personalChoice) {
        const sub = makeEl('div', 'beacon-sub');
        sub.appendChild(makeEl('span', 'mini-tag mine', 'Your pick'));
        left.appendChild(sub);
      }
      inner.appendChild(left);
      btn.appendChild(inner);
      btn.addEventListener('click', () => handleOptionTap(opt));
    }

    grid.appendChild(btn);
  }
  orbit.appendChild(grid);

  const actionRow = makeEl('div', 'space-action-row');
  if (state.phase === 'guess') {
    const sameBtn = makeEl('button', 'space-cta', 'Same as my pick →');
    sameBtn.type = 'button';
    sameBtn.addEventListener('click', () => submitVote(state.personalChoice));
    actionRow.appendChild(sameBtn);

    const backBtn = makeEl('button', 'space-cta ghost', '← Change pick');
    backBtn.type = 'button';
    backBtn.addEventListener('click', () => {
      state.phase = 'personal';
      state.personalChoice = null;
      renderRound();
    });
    actionRow.appendChild(backBtn);
  } else if (state.phase === 'reveal' && latestResult) {
    const isLast = state.roundIdx >= state.pack.questions.length - 1;
    const nextBtn = makeEl(
      'button',
      'space-cta green',
      isLast ? 'Dock at Your Tribe Sector →' : 'Fly to Next Question →'
    );
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', () => {
      if (isLast) {
        state.phase = 'summary';
        if (state.packIndexOverride === null) {
          bumpStreakForDay(state.pack.dayKey);
          saveDailyProgress();
        }
        sfx.playFinish();
        renderSummary();
      } else {
        state.roundIdx += 1;
        state.phase = 'personal';
        state.personalChoice = null;
        renderRound();
      }
    });
    actionRow.appendChild(nextBtn);
  }

  if (actionRow.childNodes.length > 0) {
    orbit.appendChild(actionRow);
  }
}

function handleOptionTap(opt) {
  if (state.phase === 'personal') {
    state.personalChoice = opt.id;
    state.phase = 'guess';

    const picksSoFar = [
      ...state.results.map((r) => r.revealData.yourPersonalId),
      opt.id
    ];
    const nextPos = computeFlightTargetFromPicks(picksSoFar);
    moveAstronaut(nextPos.x, nextPos.y, true);
    world.pulseCharge(nextPos.x, nextPos.y);
    sfx.playCharge();

    renderRound();
    return;
  }

  if (state.phase === 'guess') {
    submitVote(opt.id);
  }
}

async function submitVote(guessOptionId) {
  const question = state.pack.questions[state.roundIdx];
  try {
    const res = await fetch('/api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayKey: state.pack.dayKey,
        sessionId: state.sessionId,
        questionId: question.id,
        personalOptionId: state.personalChoice,
        guessOptionId,
        packIndex: state.packIndexOverride
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Vote failed');

    const bonusContrarian = data.hitMajority && data.personalRarityPct < 20;
    const points = (data.hitMajority ? 100 : 0) + (bonusContrarian ? 25 : 0);

    state.results[state.roundIdx] = {
      questionId: question.id,
      hitMajority: data.hitMajority,
      points,
      bonusContrarian,
      personalRarityPct: data.personalRarityPct,
      revealData: data
    };
    state.phase = 'reveal';
    saveDailyProgress();

    if (data.hitMajority) {
      world.pulseHit(state.pos.x, state.pos.y, bonusContrarian);
      sfx.playHit(bonusContrarian);
    } else {
      world.pulseMiss(state.pos.x, state.pos.y);
      sfx.playMiss();
    }

    renderRound();
  } catch (err) {
    showToast(err.message || 'Could not submit vote');
  }
}

async function renderSummary() {
  renderHud();
  document.getElementById('choicesOrbit').replaceChildren();
  const dock = document.getElementById('dockOverlay');
  dock.classList.remove('hidden');
  dock.replaceChildren();

  const hits = state.results.filter((r) => r.hitMajority).length;
  const total = state.results.length;
  const points = totalScore();
  const myPicks = state.results.map((r) => r.revealData.yourPersonalId);

  // Auto-hide player's own bubble once docked; tap your astronaut anytime to open/close it
  updateSpeechBubble(
    `Journey Complete · ${hits}/${total} Majority`,
    'Tap any floating astronaut to read their take — or tap me to toggle this note.',
    hits >= 3 ? 'phase-hit' : '',
    true
  );

  await refreshTribeOverlay(myPicks, points, hits);
}

async function refreshTribeOverlay(myPicks, points, hits) {
  const params = new URLSearchParams({
    day: state.pack.dayKey,
    sessionId: state.sessionId,
    picks: myPicks.join(',')
  });
  if (state.packIndexOverride !== null) {
    params.set('pack', String(state.packIndexOverride));
  }

  const res = await fetch(`/api/tribes?${params.toString()}`);
  const view = await res.json();
  state.tribeView = view;

  if (view.myTribe) {
    const dest = SECTOR_COORDS[view.myTribe.id] || { x: 50, y: 40 };
    // Park astronaut gracefully near his Tribe's planet!
    const parkX = dest.x < 50 ? dest.x + 12 : dest.x - 12;
    const parkY = dest.y + 4;
    moveAstronaut(parkX, parkY, true);
    renderSectors(view.myTribe.id);
    renderCrewAstronauts();
  }

  const dock = document.getElementById('dockOverlay');
  dock.replaceChildren();

  const total = state.results.length;
  const avgRarity = total > 0
    ? Math.round(state.results.reduce((s, r) => s + r.personalRarityPct, 0) / total)
    : 0;

  const topRow = makeEl('div', 'dock-top-row');
  const titleText = view.myTribe
    ? `${view.myTribe.emoji} ${view.myTribe.name} · Rank #${view.myTribe.rank}`
    : `${hits}/${total} Majority`;
  topRow.appendChild(makeEl('strong', '', titleText));
  topRow.appendChild(
    makeEl('span', 'mini-tag crown', `${hits}/${total} · ${points} pts · 🔥 ${getStreakData().count}`)
  );
  dock.appendChild(topRow);

  if (state.friendChallenge && state.friendChallenge.picks.length === total) {
    const agreed = state.results.filter(
      (r, idx) => r.revealData.yourPersonalId === state.friendChallenge.picks[idx]
    ).length;
    const matchBadge = makeEl(
      'div',
      'mini-tag mine',
      `🤝 Friend Match: ${agreed}/${total} picks agreed (${Math.round((agreed / total) * 100)}%)`
    );
    matchBadge.style.marginTop = '6px';
    matchBadge.style.display = 'inline-block';
    dock.appendChild(matchBadge);
  }

  // Tribe rank chips (click any planet chip to inspect it!)
  const rankStrip = makeEl('div', 'dock-rank-strip');
  for (const t of view.leaderboard || []) {
    const chip = makeEl(
      'button',
      `rank-chip ${t.isMine ? 'mine' : ''}`,
      `#${t.rank} ${t.emoji} ${t.name} (${t.avgScore})`
    );
    chip.type = 'button';
    chip.addEventListener('click', () => {
      state.focusedTribeId = t.id;
      const coord = SECTOR_COORDS[t.id];
      if (coord) world.focusCamera(coord.x, coord.y, 6);
      showToast(`${t.emoji} ${t.name}: ${t.memberCount} astronauts, ${t.avgScore} avg pts`);
      renderSectors(t.id);
    });
    rankStrip.appendChild(chip);
  }
  dock.appendChild(rankStrip);

  if (!view.hasJoined) {
    const form = makeEl('form', 'dock-inline-form');
    const nameIn = document.createElement('input');
    nameIn.className = 'dock-input';
    nameIn.placeholder = 'Your name (no login)';
    nameIn.maxLength = 24;
    nameIn.required = true;

    const takeIn = document.createElement('input');
    takeIn.className = 'dock-input';
    takeIn.placeholder = '1-line take for your bubble (optional)';
    takeIn.maxLength = 90;

    const joinBtn = makeEl('button', 'space-cta green', 'Spawn in Sector →');
    joinBtn.type = 'submit';
    form.append(nameIn, takeIn, joinBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const jRes = await fetch('/api/tribes/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dayKey: state.pack.dayKey,
            sessionId: state.sessionId,
            displayName: nameIn.value.trim(),
            hotTake: takeIn.value.trim(),
            picks: myPicks,
            score: points,
            hits,
            packIndex: state.packIndexOverride
          })
        });
        const jData = await jRes.json();
        if (!jRes.ok) throw new Error(jData.error || 'Could not join');
        showToast(`Welcome to ${jData.myTribe.name}, ${nameIn.value.trim()}!`);
        updateSpeechBubble(
          `${nameIn.value.trim()} · ${jData.myTribe.emoji} ${jData.myTribe.name}`,
          takeIn.value.trim() || jData.myTribe.tagline,
          'phase-hit',
          true
        );
        await refreshTribeOverlay(myPicks, points, hits);
      } catch (err) {
        showToast(err.message || 'Could not join');
      }
    });
    dock.appendChild(form);
  } else {
    const joinedNote = makeEl(
      'div',
      'hud-theme',
      `Docked as ${view.myDisplayName} · Tap any floating astronaut in space to read their take!`
    );
    joinedNote.style.maxWidth = '100%';
    joinedNote.style.marginTop = '6px';
    dock.appendChild(joinedNote);
  }

  const emojis = state.results.map((r) => (r.hitMajority ? '🟩' : '🟥')).join('');
  const challengeUrl = `${window.location.origin}/?vs=${encodeURIComponent(myPicks.join(','))}&vh=${hits}`;
  const shareText = [
    `🚀 Herdion #${state.pack.puzzleNumber} — ${hits}/${total} Majority`,
    `${emojis} | ${points} pts | ${view.myTribe ? `${view.myTribe.emoji} ${view.myTribe.name}` : ''}`,
    `Avg crowd match: ${avgRarity}%`,
    window.location.origin
  ].join('\n');

  const actions = makeEl('div', 'space-action-row');
  actions.style.marginTop = '10px';

  const shareBtn = makeEl('button', 'space-cta', 'Share Flight');
  shareBtn.type = 'button';
  shareBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Flight result copied!');
    } catch {
      showToast('Copy failed — screenshot your space view!');
    }
  });

  const challengeBtn = makeEl('button', 'space-cta green', 'Challenge Friend');
  challengeBtn.type = 'button';
  challengeBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(
        `I landed in ${view.myTribe?.name || 'space'} (${hits}/${total}) on Herdion! Fly the same route:\n${challengeUrl}`
      );
      showToast('Friend challenge link copied!');
    } catch {
      showToast('Copy failed!');
    }
  });

  const nextPackIdx = state.packIndexOverride === null ? 1 : state.packIndexOverride + 1;
  const bonusBtn = makeEl('button', 'space-cta ghost', 'Next Galaxy →');
  bonusBtn.type = 'button';
  bonusBtn.addEventListener('click', () => loadGame(nextPackIdx));

  actions.append(shareBtn, challengeBtn, bonusBtn);
  dock.appendChild(actions);
}

// Tap your own astronaut in summary mode to toggle his bubble
document.getElementById('astronautSprite').addEventListener('click', (ev) => {
  ev.stopPropagation();
  togglePlayerBubble();
});

// Dismiss open bubbles when tapping empty space
document.getElementById('spaceViewport').addEventListener('click', () => {
  let changed = false;
  if (state.inspectedMemberKey) {
    state.inspectedMemberKey = null;
    changed = true;
  }
  if (state.phase === 'summary') {
    hidePlayerBubble();
  }
  if (changed) renderCrewAstronauts();
});

async function loadGame(packIndexOverride = null) {
  state.packIndexOverride = packIndexOverride;
  state.roundIdx = 0;
  state.phase = 'personal';
  state.personalChoice = null;
  state.results = [];
  state.pos = { x: 50, y: 42 };
  state.trail = [{ x: 50, y: 42 }];
  state.inspectedMemberKey = null;
  state.focusedTribeId = null;

  const actor = document.getElementById('playerActor');
  actor.style.left = '50%';
  actor.style.top = '42%';
  renderFlightTrail();
  world.focusCamera(50, 42, 6);

  const query = packIndexOverride !== null ? `?pack=${packIndexOverride}` : '';
  const pack = await (await fetch(`/api/daily${query}`)).json();
  state.pack = pack;

  // Fetch initial tribe/sector preview so space is alive from Round 1!
  try {
    const tParams = new URLSearchParams({ day: pack.dayKey, sessionId: state.sessionId });
    if (packIndexOverride !== null) tParams.set('pack', String(packIndexOverride));
    state.tribeView = await (await fetch(`/api/tribes?${tParams.toString()}`)).json();
  } catch {
    state.tribeView = null;
  }

  renderSectors(null);
  renderCrewAstronauts();

  if (packIndexOverride === null) {
    const saved = loadDailyProgress(pack.dayKey);
    if (saved && Array.isArray(saved.results) && saved.results.length > 0) {
      state.results = saved.results;
      const savedPicks = saved.results.map((r) => r.revealData.yourPersonalId);
      const pos = computeFlightTargetFromPicks(savedPicks);
      state.pos = pos;
      state.trail = [{ x: 50, y: 42 }, pos];
      actor.style.left = `${pos.x}%`;
      actor.style.top = `${pos.y}%`;
      renderFlightTrail();

      if (saved.completed || saved.results.length >= pack.questions.length) {
        state.phase = 'summary';
        renderSummary();
        return;
      }
      state.roundIdx = saved.results.length;
    }
  }

  renderRound();
}

loadGame();
