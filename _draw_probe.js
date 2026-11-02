// Диагностика: почему в игре с компьютером часто бывает НИЧЬЯ.
// Ничья возможна ровно в 2 случаях: chInsufficient() (недостаточно материала)
// и пат (нет ходов и нет шаха). Классифицируем реальные партии.
const E = require('./_engine_test.js');

function mkBoard(spec) {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const [r, c, piece, color] of spec) b[r][c] = { piece, color };
  return b;
}
// Тот же порядок проверок, что в chEndIfOver()
function classify(side) {
  if (E.chInsufficient()) return 'insufficient';
  const moves = E.chAllMoves(E.chBoard, side);
  if (!moves.length) return E.chCheck(E.chBoard, side) ? 'mate' : 'stalemate';
  return 'none';
}
function nonKings() {
  const out = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = E.chBoard[r][c];
    if (p && p.piece !== 'king') out.push(p.color[0] + ':' + p.piece);
  }
  return out;
}

console.log('=== Самопроверка классификатора (заведомые позиции) ===');
E.chBoard = mkBoard([[0,7,'king','black'], [2,6,'queen','white'], [7,0,'king','white']]);
console.log('  пат:  K vs K+Q           -> ' + classify('black') + '  (ждём stalemate)');
E.chBoard = mkBoard([[0,7,'king','black'], [1,6,'queen','white'], [2,7,'king','white']]);
console.log('  мат:  K vs K+Q           -> ' + classify('black') + '  (ждём mate)');
E.chBoard = mkBoard([[0,7,'king','black'], [7,0,'king','white']]);
console.log('  K vs K                   -> ' + classify('black') + '  (ждём insufficient)');
E.chBoard = mkBoard([[0,7,'king','black'], [2,6,'bishop','white'], [7,0,'king','white']]);
console.log('  K+B vs K                 -> ' + classify('black') + '  (ждём insufficient)');
E.chBoard = mkBoard([[0,7,'king','black'], [2,6,'rook','white'], [7,0,'king','white']]);
console.log('  K+R vs K (не ничья!)     -> ' + classify('black') + '  (ждём none)');
E.chBoard = E.chInitBoard();
console.log('  стартовая позиция        -> ' + classify('white') + '  (ждём none)');

// --- Стратегии белых (ребёнок) ---
function pickGreedy() {
  const list = E.chAllMoves(E.chBoard, 'white');
  if (!list.length) return null;
  const caps = list.filter(m => E.chBoard[m.tr][m.tc]);
  const pool = caps.length ? caps : list;
  return pool[Math.floor(Math.random() * pool.length)];
}
function pickRandom() {
  const list = E.chAllMoves(E.chBoard, 'white');
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

function playOne(level, pick) {
  E.newChessGame();
  const w0 = E.chWins, l0 = E.chLosses;
  let plies = 0;
  while (!E.chOver && plies < 400) {
    plies++;
    if (E.chTurn === 'white') {
      const mv = pick();
      if (!mv) { E.chEndIfOver('white'); break; }
      E.chPlayerMove(mv);
    } else {
      E.chComputerTurn();
    }
  }
  const dWin = E.chWins - w0, dLoss = E.chLosses - l0;
  if (dWin) return { o: 'win', plies };
  if (dLoss) return { o: 'lose', plies };
  if (!E.chOver) return { o: 'limit', plies };
  const side = E.chTurn;
  return { o: 'draw', reason: classify(side), by: side, plies, mat: nonKings() };
}

for (const [label, pick] of [['захватывает фигуры', pickGreedy], ['ходит случайно', pickRandom]]) {
  for (const level of [1, 2, 3]) {
    const N = level === 3 ? 15 : 40;
    const stat = { win: 0, lose: 0, draw: 0, limit: 0 };
    const reasons = {}, byWhom = {};
    const drawInfo = [];
    E.chLevel = level;
    for (let g = 0; g < N; g++) {
      const r = playOne(level, pick);
      stat[r.o]++;
      if (r.o === 'draw') {
        reasons[r.reason] = (reasons[r.reason] || 0) + 1;
        const who = r.by === 'black' ? 'белые патовали чёрных' : 'чёрные патовали белых';
        byWhom[who] = (byWhom[who] || 0) + 1;
        drawInfo.push(r);
      }
    }
    console.log(`\n=== ${label} / уровень ${level} (${N} партий) ===`);
    console.log(`  победы ${stat.win} | поражения ${stat.lose} | НИЧЬИ ${stat.draw} | лимит ${stat.limit}`);
    console.log(`  ничьих: ${(stat.draw / N * 100).toFixed(0)}%`);
    if (stat.draw) {
      console.log(`  причина: ${JSON.stringify(reasons)}`);
      console.log(`  кто:     ${JSON.stringify(byWhom)}`);
      const avg = (drawInfo.reduce((a, d) => a + d.plies, 0) / drawInfo.length).toFixed(0);
      console.log(`  средняя длина ничьей: ${avg} полуходов`);
      console.log(`  материал в момент ничьей:`);
      drawInfo.slice(0, 6).forEach((d, i) =>
        console.log(`    #${i + 1} ${d.reason.padEnd(13)} ход=${d.plies} фигуры=[${d.mat.join(', ')}]`));
    }
  }
}
