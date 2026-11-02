// Фаззинг: найдётся ли позиция, где движок говорит «ходов нет» (пат/мат),
// а независимая реализация находит ходы. Это и есть ложная ничья.
const E = require('./_engine_test.js');

const other = c => c === 'white' ? 'black' : 'white';
const on = (b, r, c) => (r >= 0 && r < 8 && c >= 0 && c < 8) ? b[r][c] : undefined;

function iKing(b, color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p && p.piece === 'king' && p.color === color) return { r, c };
  }
  return null;
}
function iAttacked(b, r, c, by) {
  const pr = by === 'white' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) { const p = on(b, pr, c + dc);
    if (p && p.piece === 'pawn' && p.color === by) return true; }
  for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
    const p = on(b, r + dr, c + dc);
    if (p && p.piece === 'knight' && p.color === by) return true;
  }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const p = on(b, r + dr, c + dc);
    if (p && p.piece === 'king' && p.color === by) return true;
  }
  const ray = (dirs, hit) => { for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const p = b[rr][cc];
      if (p) { if (p.color === by && hit(p.piece)) return true; break; }
      rr += dr; cc += dc;
    } } return false; };
  if (ray([[-1,0],[1,0],[0,-1],[0,1]], x => x === 'rook' || x === 'queen')) return true;
  if (ray([[-1,-1],[-1,1],[1,-1],[1,1]], x => x === 'bishop' || x === 'queen')) return true;
  return false;
}
function iCheck(b, color) {
  const k = iKing(b, color);
  return k ? iAttacked(b, k.r, k.c, other(color)) : false;
}
function iMake(b, fr, fc, tr, tc) {
  const nb = b.map(row => row.map(x => x ? { ...x } : null));
  const piece = nb[fr][fc];
  nb[tr][tc] = piece; nb[fr][fc] = null;
  if (piece.piece === 'pawn' && (tr === 0 || tr === 7)) nb[tr][tc] = { piece: 'queen', color: piece.color };
  return nb;
}
function iPseudo(b, r, c) {
  const cell = b[r][c]; if (!cell) return [];
  const color = cell.color, out = [];
  const add = (tr, tc) => { const t = on(b, tr, tc); if (t === undefined) return;
    if (!t || t.color !== color) out.push({ tr, tc }); };
  const slide = dirs => { for (const [dr, dc] of dirs) {
    let tr = r + dr, tc = c + dc;
    while (tr >= 0 && tr < 8 && tc >= 0 && tc < 8) {
      const t = b[tr][tc];
      if (!t) out.push({ tr, tc });
      else { if (t.color !== color) out.push({ tr, tc }); break; }
      tr += dr; tc += dc;
    } } };
  const S = [[-1,0],[1,0],[0,-1],[0,1]], D = [[-1,-1],[-1,1],[1,-1],[1,1]];
  switch (cell.piece) {
    case 'pawn': { const dir = color === 'white' ? -1 : 1, start = color === 'white' ? 6 : 1;
      const r1 = r + dir;
      if (r1 >= 0 && r1 < 8 && !b[r1][c]) { out.push({ tr: r1, tc: c });
        const r2 = r + 2 * dir;
        if (r === start && !b[r2][c]) out.push({ tr: r2, tc: c }); }
      for (const dc of [-1, 1]) { const tr = r + dir, tc = c + dc, t = on(b, tr, tc);
        if (t && t.color !== color) out.push({ tr, tc }); }
      break; }
    case 'knight': [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
      .forEach(([dr, dc]) => add(r + dr, c + dc)); break;
    case 'king': for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++)
      if (dr || dc) add(r + dr, c + dc); break;
    case 'bishop': slide(D); break;
    case 'rook':   slide(S); break;
    case 'queen':  slide(D.concat(S)); break;
  }
  return out;
}
function iMoves(b, color) {
  const res = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (!p || p.color !== color) continue;
    for (const m of iPseudo(b, r, c)) {
      if (!iCheck(iMake(b, r, c, m.tr, m.tc), color)) res.push({ fr: r, fc: c, tr: m.tr, tc: m.tc });
    }
  }
  return res;
}
function iInsufficient(b) {
  const l = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b[r][c];
    if (p && p.piece !== 'king') l.push(p); }
  if (l.length === 0) return true;
  if (l.length === 1 && (l[0].piece === 'bishop' || l[0].piece === 'knight')) return true;
  return false;
}

// ---- генератор позиций: обе стороны обязаны иметь короля ----
const PIECES = ['pawn','pawn','pawn','knight','bishop','rook','queen'];
function rnd(n) { return Math.floor(Math.random() * n); }
function genPosition(density) {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  const free = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) free.push([r, c]);
  // перемешать
  for (let i = free.length - 1; i > 0; i--) { const j = rnd(i + 1); [free[i], free[j]] = [free[j], free[i]]; }
  let idx = 0;
  b[free[idx][0]][free[idx][1]] = { piece: 'king', color: 'white' }; idx++;
  b[free[idx][0]][free[idx][1]] = { piece: 'king', color: 'black' }; idx++;
  const n = rnd(density + 1);
  for (let i = 0; i < n && idx < free.length; i++) {
    const [r, c] = free[idx++];
    b[r][c] = { piece: PIECES[rnd(PIECES.length)], color: rnd(2) ? 'white' : 'black' };
  }
  return b;
}

const N = 30000;
let falseStalemate = [], falseMoves = [], insMismatch = [], checkMismatch = [];
let sampled0 = 0;

let i = 0;
for (; i < N; i++) {
  const b = genPosition(10);
  for (const side of ['white', 'black']) {
    const app = E.chAllMoves(b, side).length;
    const ref = iMoves(b, side).length;
    if (app === 0) sampled0++;
    if (app === 0 && ref > 0) {
      falseStalemate.push({ side, ref, app,
        chk_app: E.chCheck(b, side), chk_ref: iCheck(b, side),
        board: b });
      if (falseStalemate.length >= 5) break;
    }
    if (app > 0 && ref === 0) falseMoves.push({ side, app, ref });
    if (app !== ref && falseStalemate.length < 5 && falseMoves.length < 5) {
      // прочие расхождения по количеству
      if (Math.abs(app - ref) > 0) { /* фиксируем только нули выше */ }
    }
  }
  E.chBoard = b;
  const ai2 = E.chInsufficient();
  const ri = iInsufficient(b);
  if (ai2 !== ri && insMismatch.length < 5) insMismatch.push({ app: ai2, ref: ri });
  for (const side of ['white', 'black']) {
    const ac = E.chCheck(b, side), rc = iCheck(b, side);
    if (ac !== rc && checkMismatch.length < 5) checkMismatch.push({ side, app: ac, ref: rc });
  }
  if (falseStalemate.length >= 5) break;
}

console.log(`позиций проверено: ${i + 1} из ${N}`);
console.log(`случаев «движок: 0 ходов, судья: >0» (ЛОЖНЫЙ ПАТ): ${falseStalemate.length}`);
console.log(`случаев «движок: >0 ходов, судья: 0»:              ${falseMoves.length}`);
console.log(`расхождений chInsufficient: ${insMismatch.length}`);
console.log(`расхождений chCheck:        ${checkMismatch.length}`);

if (falseStalemate.length) {
  console.log('\n!!! НАЙДЕН ЛОЖНЫЙ ПАТ:');
  falseStalemate.forEach(f => {
    console.log(`  сторона=${f.side} движок=${f.app} судья=${f.ref} шах(движок)=${f.chk_app} шах(судья)=${f.chk_ref}`);
    console.log('  ' + f.board.map((row, r) => r + ' ' + row.map(cc =>
      cc ? (cc.color === 'white' ? cc.piece[0].toUpperCase() : cc.piece[0]) : '.').join(' ')).join('\n'));
  });
}
if (insMismatch.length) console.log('\nchInsufficient расхождения: ' + JSON.stringify(insMismatch));
if (checkMismatch.length) console.log('\nchCheck расхождения: ' + JSON.stringify(checkMismatch));
if (!falseStalemate.length && !falseMoves.length && !insMismatch.length && !checkMismatch.length)
  console.log('\n=> ложных патов и расхождений не найдено.');
