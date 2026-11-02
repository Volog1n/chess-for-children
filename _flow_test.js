// Реальный игровой поток: chPlayerMove() -> chEndIfOver(). Что видит игрок?
const E = require('./_engine_test.js');

let W0, L0;
function reset(spec) {
  E.newChessGame();
  W0 = E.chWins; L0 = E.chLosses;
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const [r, c, piece, color] of spec) b[r][c] = { piece, color };
  E.chBoard = b;
  E.chTurn = 'white';
  E.chOver = false;
}
function result() {
  if (E.chWins !== W0) return 'ПОБЕДА';
  if (E.chLosses !== L0) return 'ПОРАЖЕНИЕ';
  return E.chOver ? 'НИЧЬЯ' : 'игра продолжается';
}
function whitePlays(fr, fc, tr, tc) {
  E.chPlayerMove({ fr, fc, tr, tc });
  return result();
}

console.log('=== Реальный поток: белые делают решающий ход ===\n');

// 1) Мат ферзём: Kh8 / Kg6, ферзь a1 -> g7
reset([[0,7,'king','black'], [2,6,'king','white'], [7,0,'queen','white']]);
console.log('1) Мат ферзём (a1->g7)          = ' + whitePlays(7,0,1,6) +
            '   ждём ПОБЕДА' + (result() === 'ПОБЕДА' ? '  ✓' : '  ✗'));

// 2) Мат ладьёй: Kh8 / Kg6, ладья a1 -> a8
reset([[0,7,'king','black'], [2,6,'king','white'], [7,0,'rook','white']]);
console.log('2) Мат ладьёй (a1->a8)          = ' + whitePlays(7,0,0,0) +
            '   ждём ПОБЕДА' + (result() === 'ПОБЕДА' ? '  ✓' : '  ✗'));

// 3) Пат ферзём: Ka8 / Kc6, ферзь h7 -> c7  (полный перевес, но ничья)
reset([[0,0,'king','black'], [2,2,'king','white'], [1,7,'queen','white']]);
console.log('3) ПАТ при ферзе (h7->c7)       = ' + whitePlays(1,7,1,2) +
            '   ждём НИЧЬЯ' + (result() === 'НИЧЬЯ' ? '  ✓' : '  ✗'));

// 4) K vs K -> ничья по материалу (проверяем до хода)
reset([[0,0,'king','black'], [7,7,'king','white']]);
E.chEndIfOver('white');
console.log('4) K vs K (без хода)            = ' + result() +
            '   ждём НИЧЬЯ' + (result() === 'НИЧЬЯ' ? '  ✓' : '  ✗'));

// 5) K+B vs K -> ничья по материалу
reset([[0,0,'king','black'], [7,7,'king','white'], [4,4,'bishop','white']]);
E.chEndIfOver('white');
console.log('5) K+B vs K (без хода)          = ' + result() +
            '   ждём НИЧЬЯ' + (result() === 'НИЧЬЯ' ? '  ✓' : '  ✗'));

// 6) K+Q vs K БЕЗ мата: белые ходят мимо -> игра продолжается?
reset([[0,0,'king','black'], [7,7,'king','white'], [7,0,'queen','white']]);
console.log('6) K+Q vs K, ход не мата        = ' + whitePlays(7,0,3,0) +
            '   ждём «игра продолжается»' + (result() === 'игра продолжается' ? '  ✓' : '  ✗'));

// 7) Мат конём? K+N vs K — невозможен, но проверим: лишний материал есть?
reset([[0,0,'king','black'], [7,7,'king','white'], [2,2,'knight','white']]);
E.chEndIfOver('white');
console.log('7) K+N vs K (без хода)          = ' + result() +
            '   ждём НИЧЬЯ' + (result() === 'НИЧЬЯ' ? '  ✓' : '  ✗'));

// 8) ВАЖНО: чёрные ставят мат белым -> ПОРАЖЕНИЕ
reset([[7,7,'king','white'], [0,0,'king','black'], [5,0,'queen','black']]);
E.chTurn = 'black';
// белые только что ходили; чёрные ставят мат: ферзь b1?
const bm = E.chAllMoves(E.chBoard, 'black').find(m => {
  const nb = E.chMake(E.chBoard, m.fr, m.fc, m.tr, m.tc);
  return E.chAllMoves(nb, 'white').length === 0 && E.chCheck(nb, 'white');
});
if (bm) {
  E.chBoard = E.chMake(E.chBoard, bm.fr, bm.fc, bm.tr, bm.tc);
  E.chTurn = 'white';
  E.chEndIfOver('white');
  console.log('8) Чёрные ставят мат            = ' + result() +
              '   ждём ПОРАЖЕНИЕ' + (result() === 'ПОРАЖЕНИЕ' ? '  ✓' : '  ✗'));
} else {
  console.log('8) мат для чёрных не найден (пропущено)');
}

console.log('\n=== Итог ===');
const all = ['ПОБЕДА','НИЧЬЯ','ПОРАЖЕНИЕ'];
console.log('chWins=' + E.chWins + ' chLosses=' + E.chLosses);
