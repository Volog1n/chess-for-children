// Независимый судья: сверяем движок index.html с ПОЛНОСТЬЮ самостоятельной
// реализацией правил (ходы, шах, пат, недостаточный материал).
// Любое расхождение = найденный баг.
const E = require('./_engine_test.js');

// ---------- Независимая реализация ----------
const on = (b, r, c) => (r >= 0 && r < 8 && c >= 0 && c < 8) ? b[r][c] : undefined;
const other = col => col === 'white' ? 'black' : 'white';

function iKing(b, color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p && p.piece === 'king' && p.color === color) return { r, c };
  }
  return null;
}
// атакует ли клетку (r,c) сторона `by`
function iAttacked(b, r, c, by) {
  // пешки: белая на (r+1,*) бьёт вверх -> атакует (r,c) с (r+1, c±1)
  const pr = by === 'white' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    const p = on(b, pr, c + dc);
    if (p && p.piece === 'pawn' && p.color === by) return true;
  }
  for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
    const p = on(b, r + dr, c + dc);
    if (p && p.piece === 'knight' && p.color === by) return true;
  }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const p = on(b, r + dr, c + dc);
    if (p && p.piece === 'king' && p.color === by) return true;
  }
  const ray = (dirs, hit) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const p = b[rr][cc];
        if (p) { if (p.color === by && hit(p.piece)) return true; break; }
        rr += dr; cc += dc;
      }
    }
    return false;
  };
  if (ray([[-1,0],[1,0],[0,-1],[0,1]], x => x === 'rook' || x === 'queen')) return true;
  if (ray([[-1,-1],[-1,1],[1,-1],[1,1]], x => x === 'bishop' || x === 'queen')) return true;
  return false;
}
function iCheck(b, color) {
  const k = iKing(b, color);
  return k ? iAttacked(b, k.r, k.c, other(color)) : false; // нет короля => false (как в движке)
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
  const add = (tr, tc) => { const t = on(b, tr, tc); if (t === undefined) return; // за доской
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
    case 'pawn': {
      const dir = color === 'white' ? -1 : 1, start = color === 'white' ? 6 : 1;
      const r1 = r + dir;
      if (r1 >= 0 && r1 < 8 && !b[r1][c]) {
        out.push({ tr: r1, tc: c });
        const r2 = r + 2 * dir;
        if (r === start && !b[r2][c]) out.push({ tr: r2, tc: c });
      }
      for (const dc of [-1, 1]) {
        const tr = r + dir, tc = c + dc;
        const t = on(b, tr, tc);
        if (t && t.color !== color) out.push({ tr, tc });
      }
      break;
    }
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
      const nb = iMake(b, r, c, m.tr, m.tc);
      if (!iCheck(nb, color)) res.push({ fr: r, fc: c, tr: m.tr, tc: m.tc });
    }
  }
  return res;
}
// FIDE "dead position": невозможен ни один мат
function iInsufficient(b) {
  const list = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p && p.piece !== 'king') list.push(p);
  }
  if (list.length === 0) return true;
  if (list.length === 1 && (list[0].piece === 'bishop' || list[0].piece === 'knight')) return true;
  return false;
}
// Независимый вердикт конца партии для стороны `side`
function verdict(b, side) {
  if (iInsufficient(b)) return 'draw-insufficient';
  const mv = iMoves(b, side);
  if (mv.length) return 'continue';
  return iCheck(b, side) ? ('mate-by-' + other(side)) : 'draw-stalemate';
}

// ---------- Сверка на живых партиях ----------
let checked = 0;
const mismatch = [];
function compare(b, side, where) {
  checked++;
  const appIns = E.chInsufficient(), refIns = iInsufficient(b);
  const appMoves = E.chAllMoves(b, side).length, refMoves = iMoves(b, side).length;
  const appChk = E.chCheck(b, side), refChk = iCheck(b, side);
  if (appIns !== refIns) mismatch.push({ where, k: 'chInsufficient', app: appIns, ref: refIns });
  if (appMoves !== refMoves) mismatch.push({ where, k: 'chAllMoves', app: appMoves, ref: refMoves });
  if (appChk !== refChk) mismatch.push({ where, k: 'chCheck', app: appChk, ref: refChk });
}

function playAndAudit(level, pick, games) {
  let endReason = 'limit';
  for (let g = 0; g < games; g++) {
    E.newChessGame();
    E.chLevel = level;
    let plies = 0;
    endReason = 'limit';
    while (!E.chOver && plies < 400) {
      plies++;
      const side = E.chTurn;
      compare(E.chBoard, side, `L${level} g${g} ply${plies} turn=${side}`);
      // сверяем вердикт "конец?" с тем, что сделает движок
      const v = verdict(E.chBoard, side);
      if (v !== 'continue') {
        // движок должен сейчас же закончить партию
        const before = E.chOver;
        E.chEndIfOver(side);
        if (!E.chOver) mismatch.push({ where: `L${level} g${g} ply${plies}`, k: 'end-not-triggered', v });
        endReason = v;
        break;
      }
      if (side === 'white') {
        const mv = pick();
        if (!mv) break;
        E.chPlayerMove(mv);
      } else {
        E.chComputerTurn();
      }
    }
    // финальная сверка
    compare(E.chBoard, E.chTurn, `L${level} g${g} FINAL`);
  }
  return endReason;
}

function pickGreedy() {
  const list = E.chAllMoves(E.chBoard, 'white');
  if (!list.length) return null;
  const caps = list.filter(m => E.chBoard[m.tr][m.tc]);
  const pool = caps.length ? caps : list;
  return pool[Math.floor(Math.random() * pool.length)];
}
function pickRandom() {
  const list = E.chAllMoves(E.chBoard, 'white');
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

console.log('Сверка движка с независимой реализацией правил...');
for (const level of [1, 2, 3]) {
  playAndAudit(level, pickGreedy, 25);
  playAndAudit(level, pickRandom, 25);
}
console.log(`проверено позиций: ${checked}`);
console.log(`расхождений:       ${mismatch.length}`);
if (mismatch.length) {
  const byKind = {};
  mismatch.forEach(m => byKind[m.k] = (byKind[m.k] || 0) + 1);
  console.log(`по типам: ${JSON.stringify(byKind)}`);
  console.log('первые 12:');
  mismatch.slice(0, 12).forEach(m =>
    console.log(`  [${m.k}] ${m.where} app=${JSON.stringify(m.app)} ref=${JSON.stringify(m.ref)}`));
} else {
  console.log('=> движок совпадает с независимыми правилами. Баг НЕ в генерации ходов/шахе/мате.');
}
