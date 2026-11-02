// Кто создаёт пат и как партия деградирует до K vs K?
const E = require('./_engine_test.js');

function matCount(b) {
  const m = { w: [], b: [] };
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p && p.piece !== 'king') (p.color === 'white' ? m.w : m.b).push(p.piece[0]);
  }
  return m;
}
function analyze(b) {
  const nk = matCount(b);
  const tot = nk.w.length + nk.b.length;
  if (tot === 0) return { kind: 'insufficient', detail: 'K vs K' };
  if (tot === 1 && (nk.w.length || nk.b.length)) {
    const only = (nk.w.length ? nk.w : nk.b)[0];
    if (only === 'b' || only === 'n') return { kind: 'insufficient', detail: 'K+одна vs K' };
  }
  const wM = E.chAllMoves(b, 'white').length, bM = E.chAllMoves(b, 'black').length;
  if (wM === 0 || bM === 0) {
    const trapped = wM === 0 ? 'white' : 'black';
    const other = trapped === 'white' ? 'black' : 'white';
    const t = trapped === 'white' ? nk.w : nk.b;      // фигуры запертого
    const o = other === 'white' ? nk.w : nk.b;        // фигуры того, кто запер
    return {
      kind: 'stalemate', trapped, lastMover: null,
      detail: `заперты ${trapped}: у них [${t}] ; у ${other} [${o}]`,
      trappedMat: t.length, mateHelp: o.length,
      inCheck: E.chCheck(b, trapped)
    };
  }
  return { kind: '??continue' };
}

function pickKid() {
  const l = E.chAllMoves(E.chBoard, 'white');
  if (!l.length) return null;
  const caps = l.filter(m => E.chBoard[m.tr][m.tc]);
  if (caps.length) return caps[Math.floor(Math.random() * caps.length)];
  return l[Math.floor(Math.random() * l.length)];
}

const stat = { staleByWhite: 0, staleByBlack: 0, staleWhoTraps: { white: 0, black: 0 }, insuff: 0, other: 0 };
const staleCases = [];
const insuffAt = [];

const level = 1, N = 60, MAXP = 600;
for (let g = 0; g < N; g++) {
  E.newChessGame();
  E.chLevel = level;
  const w0 = E.chWins, l0 = E.chLosses;
  let plies = 0, lastMover = null, ended = false, info = null;
  while (plies < MAXP) {
    plies++;
    if (E.chTurn === 'white') { const mv = pickKid(); if (!mv) break; lastMover = 'white'; E.chPlayerMove(mv); }
    else { lastMover = 'black'; E.chComputerTurn(); }
    if (E.chOver) { ended = true; info = analyze(E.chBoard); break; }
  }
  if (!ended || E.chWins !== w0 || E.chLosses !== l0) continue;

  if (info.kind === 'stalemate') {
    info.lastMover = lastMover;
    if (lastMover === 'white') stat.staleByWhite++; else stat.staleByBlack++;
    stat.staleWhoTraps[info.trapped]++;
    staleCases.push({ g, plies, ...info });
  } else if (info.kind === 'insufficient') {
    stat.insuff++;
    insuffAt.push({ g, plies, detail: info.detail, mat: matCount(E.chBoard) });
  } else stat.other++;
}

console.log(`=== уровень 1, ${N} партий, стратегия «ребёнок» ===`);
console.log(`патов нарисовали:  белые ${stat.staleByWhite} | чёрные ${stat.staleByBlack}`);
console.log(`кого заперли:      белых ${stat.staleWhoTraps.white} | чёрных ${stat.staleWhoTraps.black}`);
console.log(`недостаточный материал: ${stat.insuff} | прочее: ${stat.other}`);
console.log(`\nВсе паты (кто ходил последним -> кого запер):`);
staleCases.forEach(s => console.log(
  `  ply${String(s.plies).padStart(3)} ходил ${s.lastMover === 'white' ? 'БЕЛЫЙ(ребёнок)' : 'ЧЁРНЫЙ(ИИ)'} -> запер ${s.trapped.padEnd(5)} ${s.detail}`));

console.log(`\nНичьи по материалу (плёнки):`);
insuffAt.slice(0, 15).forEach(s => console.log(
  `  ply${String(s.plies).padStart(3)} ${s.detail}  белые[${s.mat.w}] чёрные[${s.mat.b}]`));
