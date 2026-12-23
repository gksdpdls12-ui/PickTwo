// Pure tournament state. A complete decision log is enough to undo and resume.
(() => {
  function normalize(s) {
    return s.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, '').trim().replace(/\s+/gu,' ');
  }
  const key = s => normalize(s).toLowerCase();
  function shuffle(n, random = Math.random) {
    if (!Number.isInteger(n) || n < 3 || n > 32) throw Error('시안은 3~32개까지 등록할 수 있어요.');
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // Spread the winners of play-ins across the next round, one per match if possible.
  function seed(winners, byes) {
    if (!byes.length) return winners;
    const merged = [];
    for (let i = 0; i < Math.max(winners.length, byes.length); i++) {
      if (i < winners.length) merged.push(winners[i]);
      if (i < byes.length) merged.push(byes[i]);
    }
    return merged;
  }
  function bracket(order, history = []) {
    const n = order.length;
    if (n < 3 || n > 32 || new Set(order).size !== n || !order.every(i => Number.isInteger(i) && i >= 0 && i < n)) throw Error('잘못된 대진표예요.');
    let pool = order.slice(), done = 0;
    const total = n - 2;
    while (pool.length > 2) {
      const power = 2 ** Math.floor(Math.log2(pool.length));
      const preliminary = pool.length !== power;
      const count = preliminary ? pool.length - power : power / 2;
      const winners = [];
      for (let k = 0; k < count; k++) {
        const pair = pool.slice(k*2, k*2+2);
        if (done === history.length) return {
          round: preliminary ? '예선' : power + '강', number: k + 1, count,
          byes: pool.length - 2 * count, pair, done, total
        };
        if (!pair.includes(history[done])) throw Error('잘못된 선택 기록이에요.');
        winners.push(history[done++]);
      }
      pool = seed(winners, pool.slice(count * 2));
    }
    if (history.length !== done) throw Error('잘못된 선택 기록이에요.');
    return { finalists: pool, done, total };
  }
  function ranking(items, ballots) {
    const rows = items.map((item,i) => ({i, name: item.name, fans: []}));
    for (const b of ballots) for (const i of b.picks) rows[i].fans.push(b.name);
    rows.sort((a,b) => b.fans.length - a.fans.length || a.i - b.i);
    rows.forEach((r,i) => {
      r.votes = r.fans.length;
      r.rank = !r.votes ? null : i && rows[i-1].votes === r.votes ? rows[i-1].rank : i+1;
      r.tied = r.votes > 0 && (rows[i-1]?.votes === r.votes || rows[i+1]?.fans.length === r.votes);
    });
    return rows;
  }
  globalThis.Cup = { normalize, key, shuffle, bracket, ranking };
})();
