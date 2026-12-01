function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 2400);
}

async function loadInsights() {
  const res = await fetch('/api/insights');
  const data = await res.json();

  document.getElementById('exportCsvLink').href = `/api/insights/export.csv?day=${encodeURIComponent(data.dayKey)}`;

  const kpiRow = document.getElementById('kpiRow');
  kpiRow.replaceChildren();

  const kpis = [
    { val: `#${data.puzzleNumber}`, lbl: `Active Pack (${data.dayKey})` },
    { val: data.totalAggregatedResponses.toLocaleString(), lbl: 'Total Poll Signals' },
    { val: String(data.livePlayerSubmissions), lbl: 'Live Session Plays Today' },
    {
      val: String(data.questions.filter((q) => q.hasPerceptionMismatch).length),
      lbl: 'Perception Mismatches Found'
    }
  ];

  for (const k of kpis) {
    const box = makeEl('div', 'stat-box');
    box.appendChild(makeEl('div', 'stat-val', k.val));
    box.appendChild(makeEl('div', 'stat-lbl', k.lbl));
    kpiRow.appendChild(box);
  }

  const container = document.getElementById('questionsContainer');
  container.replaceChildren();

  for (const q of data.questions) {
    const card = makeEl('div', 'insights-card');

    const meta = makeEl('div', 'meta-row');
    meta.appendChild(makeEl('span', 'badge', q.category));
    meta.appendChild(
      makeEl(
        'span',
        q.sponsor.startsWith('Sponsored') || q.sponsor.startsWith('Partner')
          ? 'badge badge-partner'
          : 'badge',
        q.sponsor
      )
    );
    card.appendChild(meta);

    card.appendChild(makeEl('h3', 'prompt-text', q.prompt));

    const legend = makeEl('div', 'legend');
    const l1 = makeEl('span');
    l1.appendChild(makeEl('span', 'dot'));
    l1.firstChild.style.background = '#22c55e';
    l1.append('Actual Consumer Choice %');

    const l2 = makeEl('span');
    l2.appendChild(makeEl('span', 'dot'));
    l2.firstChild.style.background = '#f59e0b';
    l2.append('Perceived Majority %');

    legend.append(l1, l2);
    if (q.hasPerceptionMismatch) {
      legend.appendChild(
        makeEl(
          'span',
          'badge badge-partner',
          `Insight: People pick "${q.actualWinner.label}" (${q.actualWinner.personalPct}%), but assume "${q.perceivedWinner.label}" wins!`
        )
      );
    }
    card.appendChild(legend);

    const rows = makeEl('div', 'dual-bar-row');
    for (const opt of q.breakdown) {
      const item = makeEl('div', 'dual-item');
      const head = makeEl('div', 'dual-head');
      head.appendChild(makeEl('span', '', opt.label));
      head.appendChild(
        makeEl(
          'span',
          '',
          `Actual ${opt.personalPct}% · Perceived ${opt.guessPct}% (${opt.perceptionGap >= 0 ? '+' : ''}${opt.perceptionGap}%)`
        )
      );
      item.appendChild(head);

      const t1 = makeEl('div', 'bar-track');
      const b1 = makeEl('div', 'bar-actual');
      b1.style.width = `${opt.personalPct}%`;
      t1.appendChild(b1);

      const t2 = makeEl('div', 'bar-track');
      const b2 = makeEl('div', 'bar-perceived');
      b2.style.width = `${opt.guessPct}%`;
      t2.appendChild(b2);

      item.append(t1, t2);
      rows.appendChild(item);
    }
    card.appendChild(rows);
    container.appendChild(card);
  }
}

document.getElementById('partnerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const brandName = document.getElementById('brandName').value.trim();
  const category = document.getElementById('category').value.trim();
  const prompt = document.getElementById('prompt').value.trim();
  const options = [
    document.getElementById('opt1').value.trim(),
    document.getElementById('opt2').value.trim(),
    document.getElementById('opt3').value.trim(),
    document.getElementById('opt4').value.trim()
  ].filter(Boolean);

  try {
    const res = await fetch('/api/partner-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brandName, category, prompt, options })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to publish');

    showToast(`Published "${brandName}" question to today's Round 5!`);
    e.target.reset();
    await loadInsights();
  } catch (err) {
    showToast(err.message || 'Could not publish question');
  }
});

loadInsights();
