"use strict";

let scroller = new Scroller(); // スクロール管理オブジェクト
Player.prototype = scroller; // scrollerをPlayerのprototypeに設定
Alien.prototype = scroller; // scrollerをAlienのprototypeに設定

const W = 31; // 迷路の幅
const H = 31; // 迷路の高さ
const GAMECLEAR = 1; // ゲームクリア状態
const GAMEOVER = 2; // ゲームオーバー状態
const maze = []; // 迷路
const player = new Player(1, 1); // 主人公
const aliens = [new Alien(W - 2, 1), new Alien(1, H - 2)]; // エイリアンの配列

let ctx; // 描画用コンテキスト
let keyCode = 0; // 押下されたキー
let status = 0; // ゲームの状態
let timer = NaN; // タイマー

// ページ読み込み完了時に初期化
window.addEventListener("load", init);

// スクロール処理オブジェクト
function Scroller() {
  this.doScroll = function () {
    if (this.dx == 0 && this.dy == 0) {
      return;
    }
    if (++this.scrollCount >= 5) {
      this.x = this.x + this.dx;
      this.y = this.y + this.dy;
      this.dx = 0;
      this.dy = 0;
      this.scrollCount = 0;
    }
  };

  this.getScrollX = function () {
    return this.x * 50 + this.dx * this.scrollCount * 10;
  };

  this.getScrollY = function () {
    return this.y * 50 + this.dy * this.scrollCount * 10;
  };
}

// 主人公オブジェクトコンストラクタ
function Player(x, y) {
  this.x = x;
  this.y = y;
  this.dx = 0;
  this.dy = 0;
  this.dir = 0;
  this.scrollCount = 0;
  this.hp = 3; // ライフ初期値3
  this.invincible = 0; // 無敵フレーム

  this.update = function () {
    if (this.invincible > 0) this.invincible--;

    this.doScroll();
    if (this.scrollCount > 0) return;

    // ゴール判定 (右下 W-2, H-2)
    if (this.x == W - 2 && this.y == H - 2) {
      clearInterval(timer);
      status = GAMECLEAR;
      document.getElementById("bgm").pause();
      repaint();
      return;
    }

    this.dx = 0;
    this.dy = 0;
    let nx = 0;
    let ny = 0;
    switch (keyCode) {
      case 37: nx = -1; this.dir = 2; break; // 左
      case 38: ny = -1; this.dir = 0; break; // 上
      case 39: nx = +1; this.dir = 3; break; // 右
      case 40: ny = +1; this.dir = 1; break; // 下
    }
    if (maze[this.y + ny][this.x + nx] == 0) {
      this.dx = nx;
      this.dy = ny;
    }
  };

  this.paint = function (gc, x, y, w, h) {
    let img = document.getElementById("hero" + this.dir);
    if (this.invincible > 0 && this.invincible % 10 < 5) {
      gc.globalAlpha = 0.3; // ダメージ中点滅
    }
    gc.drawImage(img, x, y, w, h);
    gc.globalAlpha = 1.0;
  };
}

// 敵オブジェクトコンストラクタ（壁すり抜け防止AI）
function Alien(x, y) {
  this.x = x;
  this.y = y;
  this.dx = 0;
  this.dy = 0;
  this.dir = 0;
  this.scrollCount = 0;

  this.update = function () {
    this.doScroll();
    
    // 衝突判定
    let diffX = Math.abs(player.getScrollX() - this.getScrollX());
    let diffY = Math.abs(player.getScrollY() - this.getScrollY());
    if (diffX <= 40 && diffY <= 40) {
      if (player.invincible === 0) {
        player.hp--;
        player.invincible = 45; // ダメージ後の無敵時間

        if (player.hp <= 0) {
          clearInterval(timer);
          status = GAMEOVER;
          document.getElementById("bgm").pause();
          repaint();
          return;
        }
      }
    }

    if (this.scrollCount > 0) return;

    // 進路候補を計算
    let candidates = [];
    let gapX = player.x - this.x;
    let gapY = player.y - this.y;

    if (gapX !== 0) {
      let nx = gapX > 0 ? 1 : -1;
      let dir = gapX > 0 ? 3 : 2;
      if (maze[this.y][this.x + nx] === 0) {
        candidates.push({ dx: nx, dy: 0, dir: dir });
      }
    }
    if (gapY !== 0) {
      let ny = gapY > 0 ? 1 : -1;
      let dir = gapY > 0 ? 1 : 0;
      if (maze[this.y + ny][this.x] === 0) {
        candidates.push({ dx: 0, dy: ny, dir: dir });
      }
    }

    // 壁にぶつかったら他の進める方向を探す（すり抜け＆引っかかり防止）
    if (candidates.length === 0) {
      const allDirs = [
        { dx: 0, dy: -1, dir: 0 }, // 上
        { dx: 0, dy: 1, dir: 1 },  // 下
        { dx: -1, dy: 0, dir: 2 }, // 左
        { dx: 1, dy: 0, dir: 3 }   // 右
      ];
      for (let d of allDirs) {
        if (maze[this.y + d.dy][this.x + d.dx] === 0) {
          candidates.push(d);
        }
      }
    }

    if (candidates.length > 0) {
      let move = candidates[Math.floor(Math.random() * candidates.length)];
      this.dx = move.dx;
      this.dy = move.dy;
      this.dir = move.dir;
    }
  };

  this.paint = function (gc, w, h) {
    let img = document.getElementById("alien" + this.dir);
    gc.drawImage(img, this.getScrollX(), this.getScrollY(), w, h);
  };
}

function random(v) {
  return Math.floor(Math.random() * v);
}

function init() {
  let mazeCanvas = document.getElementById("maze");
  ctx = mazeCanvas.getContext("2d");
  createMaze(W, H);
  repaint();
  document.getElementById("START").onclick = go;
}

function go() {
  player.x = 1; player.y = 1; player.hp = 3; player.invincible = 0;
  aliens[0].x = W - 2; aliens[0].y = 1;
  aliens[1].x = 1; aliens[1].y = H - 2;
  status = 0; keyCode = 0;

  window.onkeydown = mykeydown;
  window.onkeyup = mykeyup;

  let mazeCanvas = document.getElementById("maze");
  mazeCanvas.onmousedown = mymousedown;
  mazeCanvas.onmouseup = mykeyup;
  mazeCanvas.oncontextmenu = function (e) { e.preventDefault(); };
  mazeCanvas.addEventListener("touchstart", mymousedown);
  mazeCanvas.addEventListener("touchend", mykeyup);

  timer = setInterval(tick, 45);
  document.getElementById("START").style.display = "none";
  document.getElementById("bgm").play();
}

function tick() {
  player.update();
  aliens.forEach((a) => a.update());
  repaint();
}

function createMaze(w, h) {
  for (let y = 0; y < h; y++) {
    maze[y] = [];
    for (let x = 0; x < w; x++) {
      maze[y][x] = x == 0 || x == w - 1 || y == 0 || y == h - 1 ? 1 : 0;
    }
  }
  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      maze[y][x] = 1;
      let dir = random(y == 2 ? 4 : 3);
      let px = x; let py = y;
      switch (dir) {
        case 0: py++; break; case 1: px--; break;
        case 2: px++; break; case 3: py--; break;
      }
      maze[py][px] = 1;
    }
  }
}

function drawCircle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function repaint() {
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 900, 600);

  // 丸い視界のクリップ
  ctx.save();
  ctx.beginPath();
  ctx.arc(300, 300, 300, 0, Math.PI * 2);
  ctx.clip();

  // 迷路のスクロール描画
  ctx.save();
  ctx.translate(6 * 50, 6 * 50);
  ctx.translate(-1 * player.getScrollX(), -1 * player.getScrollY());
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      if (maze[y][x] == 1) {
        ctx.fillStyle = "brown";
        ctx.fillRect(x * 50, y * 50, 50, 50);
      } else if (x === W - 2 && y === H - 2) {
        ctx.fillStyle = "yellow"; // 右下に黄色いゴール床
        ctx.fillRect(x * 50, y * 50, 50, 50);
      }
    }
  }
  aliens.forEach((a) => a.paint(ctx, 50, 50));
  ctx.restore();
  ctx.restore(); // クリップ解除

  // 右側マップエリア
  ctx.fillStyle = "#eeeeee";
  ctx.fillRect(650, 0, 250, 600);

  // ミニマップ描画
  ctx.save();
  ctx.translate(670, 300);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      if (maze[y][x] == 1) {
        ctx.fillStyle = "brown";
        ctx.fillRect(x * 7, y * 7, 7, 7);
      } else if (x === W - 2 && y === H - 2) {
        ctx.fillStyle = "yellow"; // ミニマップのゴールも黄色
        ctx.fillRect(x * 7, y * 7, 7, 7);
      }
    }
  }
  drawCircle(player.x * 7 + 3, player.y * 7 + 3, 3, "red");
  aliens.forEach((a) => drawCircle(a.x * 7 + 3, a.y * 7 + 3, 3, "purple"));
  ctx.restore();

  // コントローラー
  let arrowsImg = document.getElementById("arrows");
  if (arrowsImg) ctx.drawImage(arrowsImg, 670, 70, 200, 200);
  let ax = -100, ay = -100;
  switch (keyCode) {
    case 39: ax = 830; ay = 170; break;
    case 40: ax = 770; ay = 230; break;
    case 37: ax = 710; ay = 170; break;
    case 38: ax = 770; ay = 120; break;
  }
  drawCircle(ax, ay, 30, "yellow");

  // 主人公
  player.paint(ctx, 300, 300, 50, 50);

  // ライフ表示
  ctx.fillStyle = "white";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("LIFE: " + player.hp, 20, 50);

  // テキスト状態
  ctx.font = "bold 48px sans-serif";
  ctx.fillStyle = "yellow";
  if (status == GAMEOVER) ctx.fillText("GAME OVER", 150, 200);
  else if (status == GAMECLEAR) ctx.fillText("GAME CLEAR", 150, 200);
}

function mykeydown(e) { keyCode = e.keyCode; }
function mykeyup(e) { keyCode = 0; }
function mymousedown(e) {
  let mazeCanvas = document.getElementById("maze");
  let rect = mazeCanvas.getBoundingClientRect();
  let mouseX = !isNaN(e.offsetX) ? e.offsetX : (e.touches[0].clientX - rect.left);
  let mouseY = !isNaN(e.offsetY) ? e.offsetY : (e.touches[0].clientY - rect.top);
  if (670 < mouseX && mouseX < 870 && 70 < mouseY && mouseY < 270) {
    mouseX -= 770; mouseY -= 170;
    if (Math.abs(mouseX) > Math.abs(mouseY)) keyCode = mouseX < 0 ? 37 : 39;
    else keyCode = mouseY < 0 ? 38 : 40;
  }
}