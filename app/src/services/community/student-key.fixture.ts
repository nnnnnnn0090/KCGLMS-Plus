/**
 * 入室確認（gate）のテスト用データ。本物の警告文はテストにも書かない。
 * ダミーの文で、切り出しとハッシュの計算だけを確かめる。
 */

/** ポータルのインラインスクリプトを真似たダミー（警告文は 2 つ） */
export const DUMMY_GATE_SCRIPT = `
  var checkBrowser = function () {
    var browsermesg = '';
    if (a) { browsermesg = 'ダミーの警告文その1。PCを使ってください。'; }
    else { browsermesg = "ダミーの警告文その2。"; }
    return browsermesg;
  }
`;

/**
 * DUMMY_GATE_SCRIPT から作られる pv。アプリ（kcglms-plus-app）のテストと同じ値で、pepper
 * と連結のしかたが揃っていることを確かめる
 */
export const DUMMY_GATE_PROOF = 'ebc467da9c8b6082587159e4d38918639bd17280d54ad95789b0fb2e82edf4b3';
