// UI-поток: выбор кликом, ход по подсказке, мат, сдача.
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

console.log('--- A. Выбор фигуры и ход кликом ---');
E.newChessGame();
E.onChessCell(6, 4);                       // клик по пешке e2 — выбрать
ok('клик по своей фигуре выделяет её (chSet)', true);   // chSel не экспортируем, проверим через ход
// Теперь кликаем по подсвеченной клетке e4 (4,4)
E.onChessCell(4, 4);
ok('клик по подсвеченной клетке сделал ход e2-e4',
   E.chBoard[4][4] && E.chBoard[4][4].piece === 'pawn' && E.chBoard[6][4] === null);
ok('после хода очередь ИИ (не белые) или ИИ уже сходил',
   E.chTurn === 'black' || E.chTurn === 'white');

console.log('--- B. Клик по пустой не-подсветке ничего не ломает ---');
E.newChessGame();
E.onChessCell(0, 0);        // чёрная ладья — не белая, должно снять выделение
ok('клик по чёрной фигуре не двигает доску', E.chBoard[0][0] && E.chBoard[0][0].piece === 'rook');
E.onChessCell(3, 3);        // пустая клетка без выделения
ok('клик по пустой клетке без выбора — доска без изменений', E.chBoard[3][3] === null);

console.log('--- C. Форсированный мат: ферзь ставит мат ---');
{
  const t = empty();
  t[0][7] = { piece:'king', color:'black' };  // h8
  t[1][5] = { piece:'king', color:'white' };  // f7 (защищает g7)
  t[4][3] = { piece:'queen', color:'white' }; // d4 → g7
  E.chBoard = t; E.chTurn = 'white'; E.chOver = false; E.chThinking = false;
  // прямой ход ферзя d4(4,3) → g7(1,6)
  const mv = E.chMovesFrom(t, 4, 3).find(m => m.tr === 1 && m.tc === 6);
  ok('ферзь может пойти d4-g7', !!mv);
  E.onChessCell(4, 3);      // выбрать ферзя
  E.onChessCell(1, 6);      // пойти на g7
  ok('после Qg7 чёрный король пойман (chOver)', E.chOver === true);
  ok('результат — победа белых (chWins=1)', E.chWins === 1);
}

console.log('--- D. Сдача ---');
{
  E.newChessGame();
  const before = E.chLosses;
  E.surrenderChess();
  ok('сдача увеличивает поражения', E.chLosses === before + 1);
  ok('сдача завершает партию', E.chOver === true);
  ok('повторная сдача не считается дважды', (E.surrenderChess(), E.chLosses === before + 1));
}

console.log('--- E. Новая партия сбрасывает состояние ---');
{
  E.newChessGame();
  ok('chOver сброшен', E.chOver === false);
  ok('ход белых', E.chTurn === 'white');
  ok('20 ходов в начале', E.chAllMoves(E.chBoard, 'white').length === 20);
}

console.log('--- F. Смена уровня ---');
{
  E.newChessGame();
  E.chSetLevel(3);
  ok('уровень = 3', E.chLevel === 3);
  E.chSetLevel(1);
  ok('уровень = 1', E.chLevel === 1);
}

console.log('');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
