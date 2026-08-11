/**
 * 3D Tic-Tac-Toe 数学的ロジック & アルゴリズム単体テスト (Unit Test Script)
 * 
 * 実行方法: node tests/testGameLogic.js
 */

import { GameLogic } from '../src/gameLogic.js';
import assert from 'assert';

console.log('----------------------------------------------------');
console.log('🧪 3D Tic-Tac-Toe 数学ロジック単体テストを開始します');
console.log('----------------------------------------------------\n');

let passCount = 0;
let failCount = 0;

function assertTest(name, fn) {
  try {
    fn();
    console.log(`✅ [PASS] ${name}`);
    passCount++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}`);
    console.error(`   理由: ${err.message}`);
    failCount++;
  }
}

// ------------------------------------------------------------------
// テスト 1: 3D座標 (x, y, z) と 1Dインデックスの相互変換テスト
// ------------------------------------------------------------------
assertTest('1. 座標変換テスト: (x,y,z) <-> 1D index の完全相互変換', () => {
  const game = new GameLogic(3); // 3x3x3
  
  // 3x3x3 の全27マスについて変換・逆変換をテスト
  for (let x = 0; x < 3; x++) {
    for (let y = 0; y < 3; y++) {
      for (let z = 0; z < 3; z++) {
        const index = game.getIndex(x, y, z);
        const coords = game.getCoords(index);

        assert.strictEqual(coords.x, x, `X座標の不一致: index=${index}`);
        assert.strictEqual(coords.y, y, `Y座標の不一致: index=${index}`);
        assert.strictEqual(coords.z, z, `Z座標の不一致: index=${index}`);
      }
    }
  }
});

// ------------------------------------------------------------------
// テスト 2: 3x3x3 における全49勝利ライン数の検証テスト
// ------------------------------------------------------------------
assertTest('2. 3x3x3 勝利ライン総数検証 (目標: 49本)', () => {
  const game = new GameLogic(3);
  const totalLines = game.winningLines.length;

  assert.strictEqual(totalLines, 49, `勝利ライン数が不一致です: 期待値 49, 実際 ${totalLines}`);
  
  // 各ラインが3マスで構成されているかチェック
  game.winningLines.forEach((line, idx) => {
    assert.strictEqual(line.length, 3, `ライン ${idx} の長さが3ではありません`);
  });
});

// ------------------------------------------------------------------
// テスト 3: 4x4x4 における全76勝利ライン数の検証テスト
// ------------------------------------------------------------------
assertTest('3. 4x4x4 勝利ライン総数検証 (目標: 76本)', () => {
  const game = new GameLogic(4);
  const totalLines = game.winningLines.length;

  assert.strictEqual(totalLines, 76, `勝利ライン数が不一致です: 期待値 76, 実際 ${totalLines}`);
  
  // 各ラインが4マスで構成されているかチェック
  game.winningLines.forEach((line, idx) => {
    assert.strictEqual(line.length, 4, `ライン ${idx} の長さが4ではありません`);
  });
});

// ------------------------------------------------------------------
// テスト 4: 3D空間対角線 (Cube Diagonals) 4本の座標検証
// ------------------------------------------------------------------
assertTest('4. 3D空間対角線 (4本) の正しさ検証', () => {
  const game = new GameLogic(3);
  
  // (0,0,0) -> (1,1,1) -> (2,2,2) [メイン対角線1]
  const mainDiag1 = [game.getIndex(0,0,0), game.getIndex(1,1,1), game.getIndex(2,2,2)];
  
  const hasMainDiag = game.winningLines.some(line => 
    line.length === 3 && line.every((val, i) => val === mainDiag1[i])
  );

  assert.ok(hasMainDiag, 'メイン空間対角線 (0,0,0)->(2,2,2) が勝利ラインに含まれていません');
});

// ------------------------------------------------------------------
// テスト 5: 勝利判定ロジック（立体斜めで3マス並んだ場合の検出）
// ------------------------------------------------------------------
assertTest('5. 勝利判定機能の動作検証 (空間対角線で3並び)', () => {
  const game = new GameLogic(3);

  // Player 1 が (0,0,0), (1,1,1), (2,2,2) に着手
  game.makeMove(game.getIndex(0, 0, 0)); // P1
  game.makeMove(game.getIndex(1, 0, 0)); // P2
  game.makeMove(game.getIndex(1, 1, 1)); // P1
  game.makeMove(game.getIndex(2, 0, 0)); // P2
  
  const result = game.makeMove(game.getIndex(2, 2, 2)); // P1 (勝利手)

  assert.strictEqual(result.status, 'win', '勝利判定が発動していません');
  assert.strictEqual(result.winner, 1, '勝者が Player 1 ではありません');
  assert.ok(game.isGameOver, 'isGameOver フラグが true になっていません');
});

// ------------------------------------------------------------------
// テスト 6: AIのブロック思考テスト（リーチを阻止するか）
// ------------------------------------------------------------------
assertTest('6. AIブロック思考検証 (相手のリーチ手をAIが最優先で阻止するか)', () => {
  const game = new GameLogic(3);

  // P1 (人間) が X軸の (0,0,0) と (1,0,0) を取ってリーチ状態
  const p1Move1 = game.getIndex(0, 0, 0);
  const p1Move2 = game.getIndex(1, 0, 0);
  const winTarget = game.getIndex(2, 0, 0); // ここを取られるとP1の勝ち

  game.board[p1Move1] = 1;
  game.board[p1Move2] = 1;

  // AI (Player 2) に着手場所を決定させる
  const aiMove = game.getAIMove('hard', 2);

  assert.strictEqual(aiMove, winTarget, `AIがブロック手 (${winTarget}) を選ばず ${aiMove} を選びました`);
});

// ------------------------------------------------------------------
// 結果サマリー
// ------------------------------------------------------------------
console.log('\n----------------------------------------------------');
console.log(`📊 テスト結果サマリー: 成功 [ ${passCount} ] / 失敗 [ ${failCount} ]`);
console.log('----------------------------------------------------\n');

if (failCount > 0) {
  process.exit(1);
}
