// Тестовый раннер: поднимает заглушки браузерного окружения
// и подключает сам движок, вырезанный из index.html.
const fs = require('fs');
const path = require('path');
const os = require('os');

function elStub() {
  return new Proxy({
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    style: {}, dataset: {},
    textContent: '', innerHTML: '',
    appendChild(){}, addEventListener(){}, remove(){},
    querySelectorAll(){ return []; }, querySelector(){ return null; },
    offsetParent: {}, closest(){ return null; }
  }, { get(t, p){ return (p in t) ? t[p] : undefined; }, set(t, p, v){ t[p] = v; return true; } });
}

global.document = {
  getElementById: () => elStub(),
  createElement: () => elStub(),
  querySelectorAll: () => [],
  addEventListener(){},
  body: { addEventListener(){}, appendChild(){}, appendChild2(){} }
};
global.window = { addEventListener(){}, AudioContext: function(){}, webkitAudioContext: function(){} };
global.speechSynthesis = { speak(){}, cancel(){}, getVoices(){ return []; }, addEventListener(){} };
global.SpeechSynthesisUtterance = function(){};
global.setTimeout = () => 0;          // синхронный тест — ИИ не планируем
global.requestAnimationFrame = () => 0;

// вырезаем <script>...</script> из index.html
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/);
// Приписываем экспорт нужных идентификаторов — они видны в этом же scope.
const footer = '\n;module.exports = {' +
  'chInitBoard, chAllMoves, chMovesFrom, chPseudo, chMake, chCheck, chAttacked,' +
  'chFindKing, chBestMove, chInsufficient, chEval, chEvalFor, chNegamax, chShouldResign,' +
  'newChessGame, chPlayerMove, chComputerTurn, chEndIfOver, chFinish, chStatus,' +
  'renderChessBoard, onChessCell, surrenderChess, chSetLevel,' +
  'get chBoard(){ return chBoard; }, set chBoard(v){ chBoard = v; },' +
  'get chTurn(){ return chTurn; }, set chTurn(v){ chTurn = v; },' +
  'get chOver(){ return chOver; }, set chOver(v){ chOver = v; },' +
  'get chThinking(){ return chThinking; }, set chThinking(v){ chThinking = v; },' +
  'get chLevel(){ return chLevel; }, set chLevel(v){ chLevel = v; },' +
  'get chWins(){ return chWins; }, set chWins(v){ chWins = v; },' +
  'get chLosses(){ return chLosses; }, set chLosses(v){ chLosses = v; },' +
  'get chQuiet(){ return chQuiet; }, set chQuiet(v){ chQuiet = v; }' +
  '};\n';
const tmp = path.join(os.tmpdir(), 'engine_extracted.js');
fs.writeFileSync(tmp, m[1] + footer, 'utf8');
module.exports = require(tmp);
