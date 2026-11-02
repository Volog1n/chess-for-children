// Проверки шахматного движка (упрощённые правила) + ИИ.
const E = require('./_engine_test.js');

let pass = 0, fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ FAIL: ' + name); }
}
const empty = () => {
  const t = E.chInitBoard();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) t[r][c] = null;
  return t;
};
const sorted = (arr) => arr.map(x => x.tr + ',' + x.tc).sort();

console.log('--- 1. Стартовая позиция ---');
const b0 = E.chInitBoard();
ok('доска 8×8', b0.length === 8 && b0.every(r => r.length === 8));
ok('белый король на e1 (7,4)', b0[7][4] && b0[7][4].piece === 'king' && b0[7][4].color === 'white');
ok('чёрный король на e8 (0,4)', b0[0][4] && b0[0][4].piece === 'king' && b0[0][4].color === 'black');
ok('белые пешки на 2-й линии (6)', b0[6].every(c => c && c.piece === 'pawn' && c.color === 'white'));
ok('стартовых легальных ходов у белых = 20', E.chAllMoves(b0, 'white').length === 20);
ok('стартовых легальных ходов у чёрных = 20', E.chAllMoves(b0, 'black').length === 20);

console.log('--- 2. Ходы фигур ---');
const kn = E.chMovesFrom(b0, 7, 1);
ok('конь с b1 ходит ровно на a3,c3', JSON.stringify(sorted(kn)) === JSON.stringify(['5,0', '5,2']));
const pawn = E.chMovesFrom(b0, 6, 4);
ok('пешка e2 ходит на e3,e4', JSON.stringify(sorted(pawn)) === JSON.stringify(['4,4', '5,4']));
ok('ладья a1 не имеет ходов (заложена пешкой)', E.chMovesFrom(b0, 7, 0).length === 0);
ok('ферзь d1 не имеет ходов (заложен)', E.chMovesFrom(b0, 7, 3).length === 0);
// белая пешка НЕ ходит назад и НЕ бьёт вперёд
ok('пешка не бьёт вперёд (цель занята)', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  t[6][4] = { piece:'pawn', color:'white' }; // e2
  t[5][4] = { piece:'pawn', color:'black' }; // e3 — блок
  const mv = sorted(E.chMovesFrom(t, 6, 4));
  return mv.length === 0;                    // вперёд нельзя, бить по вертикали нельзя
})() === true);

console.log('--- 3. Шах ---');
ok('шах по вертикали', (() => {
  const t = empty();
  t[7][4] = { piece:'king',  color:'white' };  // e1
  t[5][4] = { piece:'queen', color:'black' };  // e3
  t[0][0] = { piece:'king',  color:'black' };
  return E.chCheck(t, 'white');
})() === true);
ok('нет шаха, когда щит закрывает', (() => {
  const t = empty();
  t[7][4] = { piece:'king',  color:'white' };
  t[6][4] = { piece:'pawn',  color:'white' };  // щит
  t[2][4] = { piece:'queen', color:'black' };
  t[0][0] = { piece:'king',  color:'black' };
  return !E.chCheck(t, 'white');
})() === true);
ok('шах конём', (() => {
  const t = empty();
  t[7][4] = { piece:'king',   color:'white' }; // e1
  t[5][5] = { piece:'knight', color:'black' }; // f3 → e1
  t[0][0] = { piece:'king',   color:'black' };
  return E.chCheck(t, 'white');
})() === true);
ok('нет шаха от ферзя через свои фигуры (закрыта линия)', (() => {
  const t = empty();
  t[7][4] = { piece:'king',  color:'white' };  // e1
  t[5][4] = { piece:'rook',  color:'white' };  // e3 (щит)
  t[1][4] = { piece:'queen', color:'black' };  // e7
  t[0][0] = { piece:'king',  color:'black' };
  return !E.chCheck(t, 'white');
})() === true);

console.log('--- 4. Легальность: нельзя оставить свой король под шахом ---');
ok('пинированный конь не имеет легальных ходов', (() => {
  const t = empty();
  t[7][4] = { piece:'king',   color:'white' };  // e1
  t[6][4] = { piece:'knight', color:'white' };  // e2 — пин по линии e
  t[0][4] = { piece:'rook',   color:'black' };  // e8
  t[0][0] = { piece:'king',   color:'black' };
  return E.chMovesFrom(t, 6, 4).length === 0;
})() === true);
ok('непинированная ладья ходит свободно', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };   // e1
  t[7][0] = { piece:'rook', color:'white' };   // a1
  t[0][7] = { piece:'rook', color:'black' };   // h8 — НЕ на линии e, шаха нет
  t[0][4] = { piece:'king', color:'black' };   // e8
  return E.chMovesFrom(t, 7, 0).length > 0;
})() === true);
ok('нельзя ходить королём на битую клетку', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };   // e1
  t[7][7] = { piece:'rook', color:'black' };   // h1 — бьёт линию 1
  t[0][0] = { piece:'king', color:'black' };
  const mv = E.chMovesFrom(t, 7, 4);
  // король не должен идти на d1/f1 (линия 1) — только d2/e2/f2
  const onLine1 = mv.some(m => m.tr === 7 && (m.tc === 3 || m.tc === 5));
  return !onLine1;
})() === true);

console.log('--- 5. Автоферзь при превращении ---');
ok('пешка на последней линии превращается в ферзя', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  t[1][0] = { piece:'pawn', color:'white' };   // a2
  const nb = E.chMake(t, 1, 0, 0, 0);          // a2→a8
  return nb[0][0].piece === 'queen' && nb[0][0].color === 'white' && nb[1][0] === null;
})() === true);
ok('чёрная пешка превращается на 1-й линии', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  t[6][7] = { piece:'pawn', color:'black' };   // h2
  const nb = E.chMake(t, 6, 7, 7, 7);          // h2→h1
  return nb[7][7].piece === 'queen' && nb[7][7].color === 'black';
})() === true);

console.log('--- 6. ИИ выбирает легальный ход на всех уровнях ---');
for (const lvl of [1, 2, 3]) {
  E.chBoard = b0;
  const mv = E.chBestMove('black', lvl);
  const legal = mv && E.chAllMoves(b0, 'black').some(m =>
    m.fr === mv.fr && m.fc === mv.fc && m.tr === mv.tr && m.tc === mv.tc);
  ok('уровень ' + lvl + ': ход найден и легален', !!legal);
}

console.log('--- 7. ИИ берёт бесплатную фигуру ---');
ok('ИИ (ур.3) съедает не защищённого ферзя белых', (() => {
  const t = E.chInitBoard();
  t[2][3] = { piece:'queen', color:'white' };   // d6 — ферзь под пешкой e7
  E.chBoard = t;
  const mv = E.chBestMove('black', 3);
  return mv && mv.tr === 2 && mv.tc === 3;      // e7×d6
})() === true);

console.log('--- 8. ИИ не отдаёт фигуру даром ---');
ok('ИИ (ур.3) не ставит ферзя под битую пешку', (() => {
  const t = E.chInitBoard();
  // Чёрный ход. Белая пешка d2 бьёт c3 и e3. Чёрный ферзь на d8:
  // пусть ему «выгодно» пойти на c3/e3 — там его съест пешка (900 vs 100).
  t[0][3] = { piece:'queen', color:'black' };   // d8 (ферзь)
  E.chBoard = t;
  const mv = E.chBestMove('black', 3);
  const bad = mv && mv.tr === 6 && (mv.tc === 2 || mv.tc === 4); // c2/e2? нет — ниже
  // ферзь d8 вниз по диагонали: c7,b6,a5 / e7(занята пешкой) — коротко: не должен уходить под пешку.
  // Проверяем надёжно: ферзь не должен оказаться на клетке, которую бьёт белая пешка.
  const attackedByWhitePawn = (r, c) => {
    // белая пешка на (r+1, c-1) или (r+1, c+1)
    for (const dc of [-1, 1]) {
      const rr = r + 1, cc = c + dc;
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const p = t[rr][cc];
        if (p && p.piece === 'pawn' && p.color === 'white') return true;
      }
    }
    return false;
  };
  const startsQueen = t[mv.fr][mv.fc] && t[mv.fr][mv.fc].piece === 'queen';
  if (startsQueen && attackedByWhitePawn(mv.tr, mv.tc)) return false;
  return true;
})() === true);

console.log('--- 9. Ничья по недостаточному материалу ---');
ok('король против короля — ничья', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  E.chBoard = t; return E.chInsufficient();
})() === true);
ok('король + слон против короля — ничья', (() => {
  const t = empty();
  t[7][4] = { piece:'king',  color:'white' };
  t[6][3] = { piece:'bishop', color:'white' };
  t[0][4] = { piece:'king',  color:'black' };
  E.chBoard = t; return E.chInsufficient();
})() === true);
ok('король + ладья против короля — НЕ ничья', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[7][0] = { piece:'rook', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  E.chBoard = t; return !E.chInsufficient();
})() === true);

console.log('--- 10. Обнаружение мата ---');
// Мат «на последней линии»: король h1 зажат своими пешками, ладья даёт шах по линии 1
ok('мат на последней линии (король зажат пешками)', (() => {
  const t = empty();
  t[7][7] = { piece:'king', color:'white' };   // h1
  t[6][6] = { piece:'pawn', color:'white' };   // g2
  t[6][7] = { piece:'pawn', color:'white' };   // h2
  t[7][0] = { piece:'rook', color:'black' };   // a1 — шах по линии 1
  t[0][0] = { piece:'king', color:'black' };   // a8
  return E.chCheck(t, 'white') && E.chAllMoves(t, 'white').length === 0;
})() === true);
// Пат: король не под шахом, но ходить некуда → это НЕ мат
ok('пат (не шах, но ходов нет) — не считается матом', (() => {
  const t = empty();
  t[7][7] = { piece:'king', color:'white' };   // h1
  t[5][6] = { piece:'rook', color:'black' };   // g3 — бьёт g-линию и 3-ю линию, НЕ шах
  t[5][7] = { piece:'rook', color:'black' };   // h3 — шах? h3 бьёт h-линию → h1 ДА, шах.
  // переделаем: обе ладьи на 3-й линии, шаха по h нет
  t[5][7] = null;
  t[6][0] = { piece:'rook', color:'black' };   // a2 — бьёт 2-ю линию (блок g2/h2), не шах
  t[0][0] = { piece:'king', color:'black' };
  // Король h1: g1 — под ладьёй g3? g3 бьёт g-линию → g1 ДА под боем. Шаха на короле нет (h1).
  const check = E.chCheck(t, 'white');
  const noMoves = E.chAllMoves(t, 'white').length === 0;
  return !check && noMoves;   // пат: нет шаха и нет ходов
})() === true);

console.log('--- 11. Ничья по недостатку материала стоит 0 в оценке ---');
// Раньше оценка не знала о «мёртвых» позициях: К+конь против К считалась
// как +320, и ИИ тянул к такой ничьей (или спасался в неё). Теперь это 0.
ok('оценка К против К = 0 для обеих сторон', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  return E.chEvalFor(t, 'white') === 0 && E.chEvalFor(t, 'black') === 0;
})() === true);
ok('оценка К+конь против К = 0', (() => {
  const t = empty();
  t[7][4] = { piece:'king',   color:'white' };
  t[0][4] = { piece:'king',   color:'black' };
  t[4][4] = { piece:'knight', color:'white' };
  return E.chEvalFor(t, 'white') === 0 && E.chEvalFor(t, 'black') === 0;
})() === true);
ok('оценка К+слон против К = 0', (() => {
  const t = empty();
  t[7][4] = { piece:'king',   color:'white' };
  t[0][4] = { piece:'king',   color:'black' };
  t[4][4] = { piece:'bishop', color:'white' };
  return E.chEvalFor(t, 'white') === 0 && E.chEvalFor(t, 'black') === 0;
})() === true);
ok('оценка К+ладья против К — НЕ 0 (мат возможен)', (() => {
  const t = empty();
  t[7][4] = { piece:'king', color:'white' };
  t[0][4] = { piece:'king', color:'black' };
  t[4][4] = { piece:'rook', color:'white' };
  return E.chEvalFor(t, 'white') > 0;
})() === true);

console.log('--- 12. ИИ не ставит пат на горизонте ---');
ok('ИИ (ур.1) не выбирает ход ферзём, который сразу патит белых', (() => {
  const t = empty();
  t[0][0] = { piece:'king',  color:'white' };   // a8
  t[2][1] = { piece:'king',  color:'black' };   // b6
  t[1][7] = { piece:'queen', color:'black' };   // h7
  E.chBoard = t;
  // отключаем случайность лёгкого уровня на время проверки
  const realRandom = Math.random;
  Math.random = () => 0.9;
  const mv = E.chBestMove('black', 1);
  Math.random = realRandom;
  // Qh7-c7 (1,7 -> 1,2) — пат; до фикса листа ИИ любил такой ход
  return !(mv && mv.fr===1 && mv.fc===7 && mv.tr===1 && mv.tc===2);
})() === true);

console.log('--- 13. Компьютер сдаётся при решающем перевесе игрока ---');
ok('ИИ сдаётся, когда у белых лишний ферзь (победа ребёнку)', (() => {
  const t = empty();
  t[7][4] = { piece:'king',  color:'white' };
  t[5][4] = { piece:'queen', color:'white' };
  t[0][4] = { piece:'king',  color:'black' };
  E.chBoard = t; E.chTurn = 'black'; E.chOver = false;
  const w0 = E.chWins;
  E.chComputerTurn();
  return E.chOver && E.chWins === w0 + 1;
})() === true);
ok('ИИ не сдаётся при равном материале', (() => {
  const t = E.chInitBoard();
  E.chBoard = t; E.chTurn = 'black'; E.chOver = false;
  E.chComputerTurn();   // просто сходил, партии не закончил
  return E.chOver === false;
})() === true);

console.log('--- 14. Долгая игра без взятий — ничья ---');
ok('100 тихих полуходов завершают партию ничьей', (() => {
  const t = empty();
  t[7][4] = { piece:'king',   color:'white' };
  t[0][4] = { piece:'king',   color:'black' };
  t[7][1] = { piece:'knight', color:'white' };   // b1
  t[0][1] = { piece:'knight', color:'black' };   // b8
  E.chBoard = t; E.chTurn = 'white'; E.chOver = false; E.chLevel = 1;
  const w0 = E.chWins, l0 = E.chLosses;
  let guard = 0;
  while (!E.chOver && guard < 300) {
    guard++;
    if (E.chTurn === 'white') {
      const list = E.chAllMoves(E.chBoard, 'white');
      if (!list.length) { E.chEndIfOver('white'); break; }
      E.chPlayerMove(list[0]);
    } else {
      E.chComputerTurn();
    }
  }
  return E.chOver && E.chWins === w0 && E.chLosses === l0;
})() === true);

console.log('');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
