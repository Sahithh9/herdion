// Consumer-first daily themes, punchy debate questions, and Taste Tribe definitions.
// Each option maps to a tribe archetype so every player smoothly lands in an active Tribe.

export const DAILY_PACKS = [
  {
    packId: 'pack-1',
    theme: 'Everyday Money & Guilty Pleasures',
    title: 'Everyday Money & Guilty Pleasures',
    tribes: [
      {
        id: 'pragmatists',
        name: 'Spreadsheet Realists',
        emoji: '🧮',
        tagline: 'Practical, value-driven, and quietly judging $8 lattes.',
        seedMembers: [
          { name: 'Rohan', hotTake: '$7 iced coffee is daylight robbery.', score: 400, hits: 4, picks: ['a', 'a', 'a', 'a', 'a'], returnedFromYesterday: true },
          { name: 'Maya', hotTake: 'YouTube Premium is the last subscription I ever cancel.', score: 300, hits: 3, picks: ['b', 'a', 'a', 'd', 'b'], returnedFromYesterday: false },
          { name: 'Devon', hotTake: 'Parking cash in HYSA beats flexing.', score: 425, hits: 4, picks: ['a', 'a', 'b', 'a', 'a'], returnedFromYesterday: true }
        ]
      },
      {
        id: 'comfort',
        name: 'Comfort Crew',
        emoji: '🛋️',
        tagline: 'Convenience first — life is too short to skip the iced coffee.',
        seedMembers: [
          { name: 'Chloe', hotTake: 'If I am already at the gas station, chocolate wins.', score: 300, hits: 3, picks: ['c', 'b', 'b', 'b', 'd'], returnedFromYesterday: false },
          { name: 'Arjun', hotTake: 'Netflix + cold brew keeps sanity alive.', score: 400, hits: 4, picks: ['b', 'b', 'a', 'c', 'd'], returnedFromYesterday: true },
          { name: 'Sofia', hotTake: 'Spend the $1,000 bonus on a trip, zero regrets.', score: 200, hits: 2, picks: ['d', 'b', 'b', 'b', 'd'], returnedFromYesterday: false }
        ]
      },
      {
        id: 'optimizers',
        name: 'System Hackers',
        emoji: '⚡',
        tagline: 'AI power users, index-fund fans, and efficiency nerds.',
        seedMembers: [
          { name: 'Alex', hotTake: 'AI writes my emails; index funds take my bonus.', score: 500, hits: 5, picks: ['b', 'a', 'a', 'c', 'c'], returnedFromYesterday: true },
          { name: 'Priya', hotTake: 'Energy drink + road trip = undefeated combo.', score: 400, hits: 4, picks: ['a', 'c', 'a', 'c', 'c'], returnedFromYesterday: false },
          { name: 'Liam', hotTake: 'Prime Video is underrated if you order daily.', score: 300, hits: 3, picks: ['b', 'd', 'c', 'c', 'c'], returnedFromYesterday: false }
        ]
      },
      {
        id: 'contrarians',
        name: 'Wildcard Rebels',
        emoji: '🃏',
        tagline: 'Never follow the herd — yet somehow still read the room.',
        seedMembers: [
          { name: 'Zoe', hotTake: 'Spotify over video any day of the week.', score: 325, hits: 3, picks: ['d', 'c', 'd', 'd', 'b'], returnedFromYesterday: false },
          { name: 'Kabir', hotTake: 'I trust AI with budgets more than my own willpower.', score: 225, hits: 2, picks: ['c', 'c', 'd', 'b', 'b'], returnedFromYesterday: true }
        ]
      }
    ],
    questions: [
      {
        id: 'q1-coffee',
        category: 'Daily Temptation',
        prompt: 'At what iced coffee price do you officially walk out and make it at home?',
        options: [
          { id: 'a', label: '$5 or more', tribe: 'pragmatists', seedPersonal: 118, seedGuess: 95 },
          { id: 'b', label: '$7 or more', tribe: 'optimizers', seedPersonal: 284, seedGuess: 310 },
          { id: 'c', label: '$9 or more', tribe: 'comfort', seedPersonal: 102, seedGuess: 130 },
          { id: 'd', label: 'Never — I buy it anyway', tribe: 'contrarians', seedPersonal: 46, seedGuess: 15 }
        ]
      },
      {
        id: 'q2-streaming',
        category: 'Digital Survival',
        prompt: 'You must delete ALL subscriptions except ONE tomorrow. Which survives?',
        options: [
          { id: 'a', label: 'YouTube (ad-free / Premium)', tribe: 'optimizers', seedPersonal: 245, seedGuess: 175 },
          { id: 'b', label: 'Netflix', tribe: 'comfort', seedPersonal: 210, seedGuess: 315 },
          { id: 'c', label: 'Spotify', tribe: 'contrarians', seedPersonal: 155, seedGuess: 110 },
          { id: 'd', label: 'Prime Video', tribe: 'pragmatists', seedPersonal: 52, seedGuess: 62 }
        ]
      },
      {
        id: 'q3-ai-trust',
        category: 'Modern Habits',
        prompt: 'Which daily task do people secretly trust AI with MOST right now?',
        options: [
          { id: 'a', label: 'Writing work emails & resumes', tribe: 'optimizers', seedPersonal: 298, seedGuess: 340 },
          { id: 'b', label: 'Planning trips & dinner spots', tribe: 'comfort', seedPersonal: 132, seedGuess: 118 },
          { id: 'c', label: 'Explaining scary medical/legal docs', tribe: 'pragmatists', seedPersonal: 74, seedGuess: 48 },
          { id: 'd', label: 'Running their personal budget', tribe: 'contrarians', seedPersonal: 46, seedGuess: 44 }
        ]
      },
      {
        id: 'q4-snack',
        category: 'Road Trip Debate',
        prompt: 'You have $5 at a gas station on a late-night drive. What gets grabbed first?',
        options: [
          { id: 'a', label: 'Salty chips / pretzels', tribe: 'pragmatists', seedPersonal: 264, seedGuess: 290 },
          { id: 'b', label: 'Chocolate bar or candy', tribe: 'comfort', seedPersonal: 162, seedGuess: 170 },
          { id: 'c', label: 'Cold energy drink / iced coffee', tribe: 'optimizers', seedPersonal: 185, seedGuess: 148 },
          { id: 'd', label: 'Protein bar / trail mix', tribe: 'contrarians', seedPersonal: 64, seedGuess: 67 }
        ]
      },
      {
        id: 'q5-money',
        category: 'Windfall Test',
        prompt: 'A surprise $1,000 bonus hits your bank today. What does the majority ACTUALLY do?',
        options: [
          { id: 'a', label: 'Park it in high-yield savings', tribe: 'pragmatists', seedPersonal: 215, seedGuess: 140 },
          { id: 'b', label: 'Pay down credit card or loan debt', tribe: 'contrarians', seedPersonal: 178, seedGuess: 195 },
          { id: 'c', label: 'Invest in stocks / index funds', tribe: 'optimizers', seedPersonal: 142, seedGuess: 95 },
          { id: 'd', label: 'Spend on travel, dining, or a treat', tribe: 'comfort', seedPersonal: 95, seedGuess: 200 }
        ]
      }
    ]
  },
  {
    packId: 'pack-2',
    theme: 'Unwritten Rules of Travel & Work',
    title: 'Unwritten Rules of Travel & Work',
    tribes: [
      {
        id: 'pragmatists',
        name: 'No-Nonsense Travelers',
        emoji: '🧳',
        tagline: 'Zero patience for hidden fees or 2-hour layovers.',
        seedMembers: [
          { name: 'Rohan', hotTake: 'Delivery fees over $8 = instant cereal for dinner.', score: 400, hits: 4, picks: ['a', 'b', 'b', 'a', 'a'], returnedFromYesterday: true },
          { name: 'Nina', hotTake: 'Direct flight beats fancy seats every time.', score: 400, hits: 4, picks: ['a', 'b', 'c', 'a', 'b'], returnedFromYesterday: false }
        ]
      },
      {
        id: 'comfort',
        name: 'Upgrade Seekers',
        emoji: '🛫',
        tagline: 'Legroom, speed, and zero friction above all else.',
        seedMembers: [
          { name: 'Chloe', hotTake: 'Extra legroom is non-negotiable over 3 hours.', score: 300, hits: 3, picks: ['b', 'a', 'a', 'a', 'a'], returnedFromYesterday: true },
          { name: 'Sam', hotTake: '4-day workweek is worth way more than perks.', score: 300, hits: 3, picks: ['c', 'a', 'b', 'c', 'b'], returnedFromYesterday: false }
        ]
      },
      {
        id: 'optimizers',
        name: 'Smart Researchers',
        emoji: '🔍',
        tagline: 'Reads 15 Reddit threads before spending $100.',
        seedMembers: [
          { name: 'Alex', hotTake: 'Reddit reviews > 5-star site ratings every time.', score: 425, hits: 4, picks: ['c', 'b', 'b', 'b', 'a'], returnedFromYesterday: true },
          { name: 'Tariq', hotTake: 'Keep phones 4 years, invest the upgrade money.', score: 300, hits: 3, picks: ['a', 'b', 'b', 'b', 'c'], returnedFromYesterday: false }
        ]
      },
      {
        id: 'contrarians',
        name: 'Off-Grid Crowd',
        emoji: '🧭',
        tagline: '5-year-old phone, carrier deals, and unpopular opinions.',
        seedMembers: [
          { name: 'Zoe', hotTake: 'I still use a 5-year-old phone proudly.', score: 325, hits: 3, picks: ['d', 'c', 'c', 'd', 'd'], returnedFromYesterday: true }
        ]
      }
    ],
    questions: [
      {
        id: 'p2-q1-delivery',
        category: 'Checkout Rage',
        prompt: 'What makes people abandon a food delivery cart at the final screen?',
        options: [
          { id: 'a', label: 'Service + delivery fees over $8', tribe: 'pragmatists', seedPersonal: 325, seedGuess: 350 },
          { id: 'b', label: 'Wait time over 50 minutes', tribe: 'comfort', seedPersonal: 95, seedGuess: 88 },
          { id: 'c', label: 'Sneaky menu markups vs. in-store', tribe: 'optimizers', seedPersonal: 140, seedGuess: 112 },
          { id: 'd', label: 'Minimum order requirement', tribe: 'contrarians', seedPersonal: 40, seedGuess: 50 }
        ]
      },
      {
        id: 'p2-q2-flight',
        category: 'Cabin Politics',
        prompt: 'On a 5-hour flight, what upgrade will people ACTUALLY pay extra for?',
        options: [
          { id: 'a', label: 'Extra legroom seat', tribe: 'comfort', seedPersonal: 270, seedGuess: 295 },
          { id: 'b', label: 'Direct flight (no layover)', tribe: 'pragmatists', seedPersonal: 288, seedGuess: 220 },
          { id: 'c', label: 'Fast Wi-Fi', tribe: 'contrarians', seedPersonal: 45, seedGuess: 72 },
          { id: 'd', label: 'Checked bag included', tribe: 'optimizers', seedPersonal: 62, seedGuess: 78 }
        ]
      },
      {
        id: 'p2-q3-phone',
        category: 'Upgrade Cycle',
        prompt: 'How long do people REALLY keep their phone before upgrading?',
        options: [
          { id: 'a', label: 'Every 1–2 years', tribe: 'comfort', seedPersonal: 84, seedGuess: 175 },
          { id: 'b', label: 'Every 3–4 years', tribe: 'optimizers', seedPersonal: 342, seedGuess: 290 },
          { id: 'c', label: '5+ years until it dies', tribe: 'contrarians', seedPersonal: 165, seedGuess: 115 },
          { id: 'd', label: 'Only when a free promo drops', tribe: 'pragmatists', seedPersonal: 79, seedGuess: 90 }
        ]
      },
      {
        id: 'p2-q4-shopping',
        category: 'Trust Signals',
        prompt: 'Buying something $100+ from an unknown online brand—what convinces you?',
        options: [
          { id: 'a', label: 'Free, no-questions-asked returns', tribe: 'pragmatists', seedPersonal: 290, seedGuess: 250 },
          { id: 'b', label: 'Honest Reddit / YouTube reviews', tribe: 'optimizers', seedPersonal: 245, seedGuess: 185 },
          { id: 'c', label: 'High star rating on their site', tribe: 'comfort', seedPersonal: 95, seedGuess: 215 },
          { id: 'd', label: '20% off first-order code', tribe: 'contrarians', seedPersonal: 80, seedGuess: 60 }
        ]
      },
      {
        id: 'p2-q5-work',
        category: 'Career Dealbreaker',
        prompt: 'Two identical job offers. Which perk wins the majority over?',
        options: [
          { id: 'a', label: 'Full remote flexibility', tribe: 'pragmatists', seedPersonal: 330, seedGuess: 345 },
          { id: 'b', label: '4-day workweek (same pay)', tribe: 'comfort', seedPersonal: 240, seedGuess: 195 },
          { id: 'c', label: 'Extra 2 weeks paid vacation', tribe: 'optimizers', seedPersonal: 68, seedGuess: 80 },
          { id: 'd', label: '100% covered health + 401k match', tribe: 'contrarians', seedPersonal: 72, seedGuess: 90 }
        ]
      }
    ]
  }
];

export function getTodayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function getPreviousDayKey(dayKey) {
  const dt = new Date(`${dayKey}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Deterministically maps a YYYY-MM-DD key to one of the curated themed packs.
 */
export function getPackForDay(dayKey = getTodayKey(), packIndexOverride = null) {
  if (packIndexOverride !== null && Number.isInteger(packIndexOverride)) {
    const idx = ((packIndexOverride % DAILY_PACKS.length) + DAILY_PACKS.length) % DAILY_PACKS.length;
    return {
      dayKey,
      puzzleNumber: idx + 1,
      ...DAILY_PACKS[idx]
    };
  }
  const epochDays = Math.floor(new Date(`${dayKey}T00:00:00Z`).getTime() / 86400000);
  const idx = ((epochDays % DAILY_PACKS.length) + DAILY_PACKS.length) % DAILY_PACKS.length;
  const launchEpoch = Math.floor(new Date('2026-11-28T00:00:00Z').getTime() / 86400000);
  const puzzleNumber = Math.max(1, epochDays - launchEpoch + 1);
  return {
    dayKey,
    puzzleNumber,
    ...DAILY_PACKS[idx]
  };
}

/**
 * Assigns a player to one of the pack's named Taste Tribes based on their 5 picks.
 */
export function resolveTribeForPicks(pack, picks = []) {
  const counts = new Map(pack.tribes.map((t) => [t.id, 0]));
  pack.questions.forEach((q, idx) => {
    const chosenId = picks[idx];
    const opt = q.options.find((o) => o.id === chosenId);
    const tribeId = opt?.tribe;
    if (tribeId && counts.has(tribeId)) {
      counts.set(tribeId, counts.get(tribeId) + 1);
    }
  });

  let bestTribe = pack.tribes[0];
  let bestScore = -1;
  for (const tribe of pack.tribes) {
    const count = counts.get(tribe.id) || 0;
    if (count > bestScore) {
      bestScore = count;
      bestTribe = tribe;
    }
  }
  return bestTribe;
}
