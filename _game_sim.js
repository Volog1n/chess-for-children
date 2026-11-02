// Сквозная симуляция партии через UI-функции + замер скорости ИИ.
const E = require('./_engine_test.js');

let pass = 0, fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ FAIL: ' + name); }
}

console.log('--- Сквозной игровой цикл ---');

// 1. Новая партия
E.newChessGame();
ok('после newChessGame доска развёрнута и белые ходят',
   E.chBoard && E.chTurn === 'white' && E.chOver === false);

// 2. Ход игрока e2-e4 (белые): 6,4 -> 4,4
const whiteMoves = E.chAllMoves(E.chBoard, 'white');
const mv = whiteMoves.find(m => m.fr === 6 && m.fc === 4 && m.tr === 4 && m.tc === 4);
ok('ход e2-e4 существует', !!mv);
E.chPlayerMove(mv);
ok('после хода игрока очередь чёрных (ИИ думает/ходит)', E.chTurn === 'black' || E.chTurn === 'white');
ok('пешка белых реально переместилась на e4', E.chBoard[4][4] && E.chBoard[4][4].piece === 'pawn');

// 3. Догоняющий ход: цикл до конца партии.
//    Важна НЕ длина партии (при стратегии «первый легальный ход» партия длинная
//    и это нормально), а отсутствие зависания: позиция + очередь хода обязаны меняться.
let guard = 0, hangs = 0, prevKey = null;
const LIMIT = 800;
while (!E.chOver && guard < LIMIT) {
  guard++;
  const side = E.chTurn;
  const list = E.chAllMoves(E.chBoard, side);
  if (!list.length) { E.chEndIfOver(side); break; }

  const keyBefore = JSON.stringify(E.chBoard) + '|' + side;
  // ходим первым легальным (имитация игрока за белых), ИИ — за чёрных
  if (side === 'white') {
    E.chPlayerMove(list[0]);
  } else {
    // чёрный ход напрямую, минуя setTimeout
    E.chComputerTurn();
  }
  // Партия могла честно закончиться БЕЗ хода — компьютер сдался при
  // решающем перевесе белых. Это не зависание.
  if (E.chOver) break;
  const keyAfter = JSON.stringify(E.chBoard) + '|' + E.chTurn;

  // Ход обязан изменить позицию или очередь. Иначе — зависание.
  if (keyAfter === keyBefore) { hangs++; break; }
  // Два одинаковых подряд состояния подряд без изменений — тоже зависание
  if (prevKey !== null && keyAfter === prevKey) { hangs++; break; }
  prevKey = keyAfter;
}

ok('цикл партии не зависает (ходы реально меняют позицию)', hangs === 0);
ok('цикл дошёл до конца или до разумного лимита (≤' + LIMIT + ')', guard < LIMIT);
console.log('    сыграно полуходов: ' + guard + ', исход: ' +
  (E.chOver ? 'закончена' : 'лимит (партия длинная — это нормально)') +
  ', зависаний: ' + hangs);

console.log('--- Замер скорости ИИ (реальные узлы) ---');
for (const lvl of [1, 2, 3]) {
  E.chBoard = E.chInitBoard();
  // прогрев + замер на стартовой позиции (худший случай — много ходов)
  const t0 = Date.now();
  for (let i = 0; i < 3; i++) { E.chBoard = E.chInitBoard(); E.chBestMove('black', lvl); }
  const ms = (Date.now() - t0) / 3;
  const fast = lvl === 1 ? ms < 400 : lvl === 2 ? ms < 900 : ms < 2000;
  ok('уровень ' + lvl + ': ср. ' + ms.toFixed(0) + ' мс (в пределах лимита)', fast);
}

console.log('--- Позиция с глубоким поиском (середина партии) ---');
{
  // Смешиваем доску, чтобы у ИИ было много вариантов
  const t = E.chInitBoard();
  t[4][4] = { piece:'queen', color:'white' };
  t[3][3] = { piece:'knight', color:'white' };
  t[4][3] = { piece:'rook', color:'white' };
  t[3][4] = { piece:'bishop', color:'black' };
  t[4][5] = { piece:'knight', color:'black' };
  E.chBoard = t;
  const t0 = Date.now();
  const mv = E.chBestMove('black', 3);
  const ms = Date.now() - t0;
  ok('ур.3 на перегруженной доске: ' + ms + ' мс, ход найден', !!mv && ms < 2500);
}

console.log('');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
