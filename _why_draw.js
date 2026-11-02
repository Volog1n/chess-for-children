// ТОЧНОЕ определение причины конца партии + ловля ложной ничьей.
// chEndIfOver(color) вызывается с цветом, который ходит ДАЛЬШЕ, поэтому
// читать chTurn нельзя — проверяем обе стороны сами.
const E = require('./_engine_test.js');

function analyze(b) {
  // долгая игра: 100 полуходов без взятий и ходов пешками — законная ничья
  if (E.chQuiet >= 100) return { kind: 'draw-quiet', detail: '100 полуходов без взятий и пешек' };
  // 1) недостаточный материал
  const nk = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p && p.piece !== 'king') nk.push(p);
  }
  if (nk.length === 0) return { kind: 'draw-insufficient', detail: 'K vs K' };
  if (nk.length === 1 && (nk[0].piece === 'bishop' || nk[0].piece === 'knight'))
    return { kind: 'draw-insufficient', detail: 'K+' + nk[0].piece + ' vs K' };

  // 2) у кого нет ходов
  const wM = E.chAllMoves(b, 'white').length;
  const bM = E.chAllMoves(b, 'black').length;
  if (wM === 0) {
    if (E.chCheck(b, 'white')) return { kind: 'WIN: black mates white' };
    return { kind: 'draw-stalemate', detail: 'белые заперты (без шаха)', mat: nk.length };
  }
  if (bM === 0) {
    if (E.chCheck(b, 'black')) return { kind: 'WIN: white mates black' };
    return { kind: 'draw-stalemate', detail: 'чёрные заперты (без шаха)', mat: nk.length };
  }
  return { kind: '!!! ЛОЖНЫЙ КОНЕЦ', detail: `ходы есть: W=${wM} B=${bM}, непеш.=${nk.length}` };
}

function pickGreedy() {
  const l = E.chAllMoves(E.chBoard, 'white');
  if (!l.length) return null;
  const caps = l.filter(m => E.chBoard[m.tr][m.tc]);
  const pool = caps.length ? caps : l;
  return pool[Math.floor(Math.random() * pool.length)];
}
function pickRandom() {
  const l = E.chAllMoves(E.chBoard, 'white');
  return l.length ? l[Math.floor(Math.random() * l.length)] : null;
}
// стратегия «угловой»: больше похожа на ребёнка — двигает чаще одну фигуру
function pickKid() {
  const l = E.chAllMoves(E.chBoard, 'white');
  if (!l.length) return null;
  const caps = l.filter(m => E.chBoard[m.tr][m.tc]);
  if (caps.length) return caps[Math.floor(Math.random() * caps.length)];
  return l[Math.floor(Math.random() * l.length)];
}

function run(level, pick, games, maxPlies) {
  const out = { win: 0, lose: 0, draw: 0, limit: 0, fake: [] };
  const draws = {};
  for (let g = 0; g < games; g++) {
    E.newChessGame();
    E.chLevel = level;
    const w0 = E.chWins, l0 = E.chLosses;
    let plies = 0, ended = false, info = null;
    while (plies < maxPlies) {
      plies++;
      const side = E.chTurn;
      if (side === 'white') {
        const mv = pick();
        if (!mv) { E.chEndIfOver('white'); ended = E.chOver; break; }
        E.chPlayerMove(mv);
      } else {
        E.chComputerTurn();
      }
      if (E.chOver) { ended = true; info = analyze(E.chBoard); break; }
    }
    if (!ended) { out.limit++; continue; }
    const dw = E.chWins - w0, dl = E.chLosses - l0;
    if (dw) { out.win++; continue; }
    if (dl) { out.lose++; continue; }
    // ничья — фиксируем причину
    out.draw++;
    draws[info.kind] = (draws[info.kind] || 0) + 1;
    if (info.kind.indexOf('ЛОЖНЫЙ') >= 0 || info.kind.indexOf('WIN') === 0) {
      out.fake.push({ level, g, plies, info });
    }
  }
  out.draws = draws;
  return out;
}

const strategies = [['захват', pickGreedy], ['случайно', pickRandom], ['ребёнок', pickKid]];
const MAXP = 600;

for (const [name, pick] of strategies) {
  for (const lvl of [1, 2, 3]) {
    const N = lvl === 3 ? 12 : 30;
    const r = run(lvl, pick, N, MAXP);
    const pct = (r.draw / N * 100).toFixed(0);
    console.log(`${name.padEnd(9)} ур.${lvl}  побед ${String(r.win).padStart(2)} | пораж ${String(r.lose).padStart(2)} | ` +
      `НИЧЬИ ${String(r.draw).padStart(2)} (${pct}%) | лимит ${r.limit}   причины: ${JSON.stringify(r.draws)}`);
    r.fake.forEach(f => console.log(`      !!! ${f.level} game${f.g} ply${f.plies}: ${f.info.kind} — ${f.info.detail}`));
  }
}
