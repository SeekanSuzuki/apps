"use strict";
// 構図の枠。場面ごとの固定の型を、カメラの映像に重ねる。顔の認識はしない。
// 保存するのは最後に選んだ場面だけ(kamae-waku:v1)。写真は端末へのファイル保存だけで、外へ送らない。
(function () {
  var KEY = "kamae-waku:v1";
  // 場面ごとの目安。cam=カメラの高さ(足元 0〜頭 1)、dist=距離(1 近い〜3 遠い)。一般的な人物撮影の定説を作り文にしたもの
  var SCENES = [
    { id: "outdoor", name: "屋外の景色", mode: "full", poses: ["naname", "front", "walk"], cam: 0.82, dist: 3,
      tip: "景色を広く入れて、人は枠の中に立ってもらう。",
      height: "胸〜目線の高さ。急に見下ろさない", distance: "3〜4 歩ほど離れて、足先まで入れる", light: "日陰か順光のやわらかい光。真上の強い日差しは避ける", avoid: "おなかの高さから撮らない(脚が短く、おなかが目立つ)" },
    { id: "cafe", name: "カフェの席", mode: "upper", poses: ["chin", "naname", "hair"], cam: 0.97, dist: 1,
      tip: "テーブルの上も少し入れて、上半身を枠に合わせる。",
      height: "目線よりわずかに上から、少しだけ見下ろす", distance: "腕 1 本ぶんほど。上半身がおさまる近さ", light: "窓の光を横から受ける席。顔に影が落ちない向き", avoid: "真上や真下からは撮らない(顔がゆがむ)" },
    { id: "street", name: "街歩き", mode: "full", poses: ["walk", "hip", "naname"], cam: 0.85, dist: 3,
      tip: "歩く向きの前に余白をとる。背景の明るい側に立ってもらう。",
      height: "胸〜目線の高さで、水平に構える", distance: "少し離れて、足元まで入れる", light: "明るい側から顔に光が回る向き。逆光なら顔を明るく補う", avoid: "下から見上げない(あごと鼻の下が写る)" },
    { id: "night", name: "夜", mode: "upper", poses: ["front", "naname", "hair"], cam: 0.93, dist: 1,
      tip: "灯りの近くに寄って、上半身だけにする。",
      height: "目線の高さ。カメラは動かさず、息を止めて撮る", distance: "近めに寄って、顔に灯りが当たる位置", light: "顔の正面か斜めに、明るい灯りが当たるように", avoid: "頭の真上の灯りだけだと目が暗くなる。少し位置を変える" }
  ];
  var MODES = [{ id: "full", name: "全身" }, { id: "upper", name: "上半身" }];
  // ポーズ。call=撮る側が読む声かけ。shapes は 0〜100 の座標(上が 0)。extra は腕などの線
  var POSES = {
    front:  { name: "まっすぐ", call: "「肩の力を抜いて、あごを少し引いて」" },
    naname: { name: "体を斜めに", call: "「体を少し斜めに、顔だけこっちへ。あごは少し前に出して引いて」" },
    walk:   { name: "歩く途中", call: "「ゆっくり歩いて。足が出たところで撮るね」" },
    hip:    { name: "手を腰に", call: "「片手を腰に置いて、肘を少し開いて」" },
    chin:   { name: "頬に手", call: "「指先をそっと頬に。力は入れないで」" },
    hair:   { name: "髪に触れる", call: "「髪を耳にかけるつもりで、ゆっくり手を上げて」" }
  };
  // 人の輪郭の型(範囲ごと)と目線の高さ
  var SHAPES = {
    full: {
      eye: 23,
      front:  { head: { cx: 50, cy: 24, r: 6.5 }, body: "M38 34 Q50 31 62 34 L66 62 L60 62 L60 92 L52 92 L50 70 L48 92 L40 92 L40 62 L34 62 Z", extra: [] },
      naname: { head: { cx: 51, cy: 24, r: 6.5 }, body: "M41 34 Q50 31 59 34 L61 62 L57 62 L58 92 L51 92 L49 68 L44 90 L38 88 L43 62 L39 62 Z", extra: [] },
      walk:   { head: { cx: 50, cy: 24, r: 6.5 }, body: "M39 34 Q50 31 61 34 L64 62 L60 62 L67 92 L59 92 L50 68 L41 92 L33 92 L40 62 L36 62 Z", extra: [] },
      hip:    { head: { cx: 50, cy: 24, r: 6.5 }, body: "M40 34 Q50 31 60 34 L62 62 L58 62 L59 92 L52 92 L50 68 L45 90 L39 88 L43 62 L38 62 Z", extra: ["M40 36 L28 50 L40 60"] },
      chin:   { head: { cx: 50, cy: 24, r: 6.5 }, body: "M38 34 Q50 31 62 34 L66 62 L60 62 L60 92 L52 92 L50 70 L48 92 L40 92 L40 62 L34 62 Z", extra: ["M60 36 L64 44 L55 28"] },
      hair:   { head: { cx: 50, cy: 24, r: 6.5 }, body: "M40 34 Q50 31 60 34 L62 62 L58 62 L59 92 L52 92 L50 68 L45 90 L39 88 L43 62 L38 62 Z", extra: ["M60 36 L70 28 L57 22"] }
    },
    upper: {
      eye: 32,
      front:  { head: { cx: 50, cy: 34, r: 13 }, body: "M22 62 Q30 52 50 50 Q70 52 78 62 L82 92 L18 92 Z", extra: [] },
      naname: { head: { cx: 53, cy: 34, r: 13 }, body: "M26 62 Q34 52 52 50 Q68 52 76 62 L78 92 L22 92 Z", extra: [] },
      walk:   { head: { cx: 52, cy: 35, r: 13 }, body: "M24 64 Q32 53 52 50 Q70 52 78 60 L82 92 L18 92 Z", extra: [] },
      hip:    { head: { cx: 50, cy: 34, r: 13 }, body: "M24 62 Q32 52 50 50 Q68 52 76 62 L80 92 L20 92 Z", extra: ["M26 64 L12 78 L28 90", "M74 64 L88 78 L72 90"] },
      chin:   { head: { cx: 50, cy: 34, r: 13 }, body: "M24 62 Q32 52 50 50 Q68 52 76 62 L80 92 L20 92 Z", extra: ["M72 64 L72 52 L62 44"] },
      hair:   { head: { cx: 50, cy: 34, r: 13 }, body: "M24 62 Q32 52 50 50 Q68 52 76 62 L80 92 L20 92 Z", extra: ["M72 62 L80 42 L64 30"] }
    }
  };
  var NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };
  var state = { scene: SCENES[0].id, mode: SCENES[0].mode, pose: SCENES[0].poses[0], stream: null };

  function find(id) { for (var i = 0; i < SCENES.length; i++) if (SCENES[i].id === id) return SCENES[i]; return null; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      var s = d && find(d.scene);
      if (s) { state.scene = s.id; state.mode = s.mode; state.pose = s.poses[0]; }
    } catch (e) { /* 壊れた保存は無かったことにする */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ scene: state.scene })); } catch (e) { /* 保存できなくても動く */ } }

  function chip(parent, label, pressed, onClick) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.setAttribute("aria-pressed", pressed ? "true" : "false");
    b.addEventListener("click", onClick); parent.appendChild(b);
  }
  function el(name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function drawFrame() {
    var svg = $("overlay"), grp = SHAPES[state.mode], sh = grp[state.pose];
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var line = { stroke: "#fff", "stroke-opacity": ".55", "stroke-width": ".4", "stroke-dasharray": "1.5 1.5", "vector-effect": "non-scaling-stroke" };
    [33.3, 66.6].forEach(function (p) {
      svg.appendChild(el("line", Object.assign({ x1: p, y1: 0, x2: p, y2: 100 }, line)));
      svg.appendChild(el("line", Object.assign({ x1: 0, y1: p, x2: 100, y2: p }, line)));
    });
    svg.appendChild(el("line", { x1: 0, y1: grp.eye, x2: 100, y2: grp.eye, stroke: "#ffd1e3", "stroke-width": "1.5", "vector-effect": "non-scaling-stroke" }));
    var shape = { fill: "rgba(255,209,227,.18)", stroke: "#ffd1e3", "stroke-width": "2", "vector-effect": "non-scaling-stroke" };
    svg.appendChild(el("circle", Object.assign({ cx: sh.head.cx, cy: sh.head.cy, r: sh.head.r }, shape)));
    svg.appendChild(el("path", Object.assign({ d: sh.body }, shape)));
    sh.extra.forEach(function (d) {
      svg.appendChild(el("path", { d: d, fill: "none", stroke: "#ffd1e3", "stroke-width": "4", "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-opacity": ".85", "vector-effect": "non-scaling-stroke" }));
    });
  }
  // 横から見た図。カメラ(三角)の高さと、人との距離を線で示す
  function drawSide(s) {
    var svg = $("side");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var gy = 74, ph = 56, px = 108, cx = 112 - 28 * s.dist - 8, cy = gy - ph * s.cam;
    var ink = { stroke: "#6d6478", "stroke-width": "1.5", "stroke-linecap": "round", fill: "none" };
    svg.appendChild(el("line", Object.assign({ x1: 6, y1: gy, x2: 114, y2: gy }, ink)));
    svg.appendChild(el("circle", Object.assign({ cx: px, cy: gy - ph + 4, r: 4 }, ink, { fill: "#ffd1e3" })));
    svg.appendChild(el("path", Object.assign({ d: "M" + px + " " + (gy - ph + 8) + " L" + px + " " + (gy - 22) + " L" + (px - 4) + " " + gy + " M" + px + " " + (gy - 22) + " L" + (px + 4) + " " + gy }, ink)));
    svg.appendChild(el("line", { x1: cx + 8, y1: cy, x2: px - 6, y2: gy - ph * 0.9, stroke: "#c2457a", "stroke-width": "1.2", "stroke-dasharray": "3 3" }));
    svg.appendChild(el("path", { d: "M" + (cx - 6) + " " + (cy - 5) + " L" + (cx + 8) + " " + cy + " L" + (cx - 6) + " " + (cy + 5) + " Z", fill: "#c2457a" }));
    svg.appendChild(el("line", { x1: cx - 6, y1: cy + 5, x2: cx - 6, y2: gy, stroke: "#c2457a", "stroke-width": ".8", "stroke-opacity": ".5", "stroke-dasharray": "2 2" }));
  }
  function render() {
    var s = find(state.scene);
    var sc = $("scenes"), mo = $("modes");
    sc.textContent = ""; mo.textContent = "";
    SCENES.forEach(function (x) {
      chip(sc, x.name, x.id === state.scene, function () { state.scene = x.id; state.mode = x.mode; state.pose = x.poses[0]; save(); render(); });
    });
    var po = $("poses"); po.textContent = "";
    s.poses.forEach(function (id) {
      chip(po, POSES[id].name, id === state.pose, function () { state.pose = id; render(); });
    });
    MODES.forEach(function (m) {
      chip(mo, m.name, m.id === state.mode, function () { state.mode = m.id; render(); });
    });
    $("rec").textContent = "この場面のおすすめは「" + MODES.filter(function (m) { return m.id === s.mode; })[0].name + "」です。";
    $("tip").textContent = s.tip;
    $("call").textContent = POSES[state.pose].call;
    $("g-height").textContent = s.height;
    $("g-dist").textContent = s.distance;
    $("g-light").textContent = s.light;
    $("g-avoid").textContent = s.avoid;
    drawFrame();
    drawSide(s);
  }

  function stopCamera() {
    if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); });
    state.stream = null;
    $("video").srcObject = null;
    $("stage").classList.remove("live");
    $("shutter").disabled = true;
    $("cam-btn").textContent = "カメラを開く";
  }
  function openCamera() {
    var note = $("cam-note");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      note.textContent = "このブラウザではカメラを使えません。枠と説明だけ見られます。"; return;
    }
    note.textContent = "カメラを開いています…";
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).then(function (stream) {
      state.stream = stream;
      var v = $("video");
      v.srcObject = stream;
      v.onloadedmetadata = function () {
        if (v.videoWidth && v.videoHeight) $("stage").style.aspectRatio = v.videoWidth + " / " + v.videoHeight;
        $("stage").classList.add("live");
        $("shutter").disabled = false;
      };
      v.play().catch(function () {});
      $("cam-btn").textContent = "カメラを閉じる";
      note.textContent = "枠の中に立ってもらい、目線を桃色の線に合わせます。";
    }, function () {
      note.textContent = "カメラを使えませんでした(許可されていないか、カメラがありません)。枠と説明だけ見られます。";
    });
  }
  function shoot() {
    var v = $("video"), c = $("snap");
    if (!state.stream || !v.videoWidth) return;
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0); // 映像だけを写す。枠と線は別の層なので写らない
    c.toBlob(function (blob) {
      if (!blob) { $("saved").textContent = "写真を作れませんでした。"; return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "kamae-waku-" + Date.now() + ".jpg";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      $("saved").textContent = "写真を端末に保存しました。";
    }, "image/jpeg", 0.92);
  }

  load();
  render();
  $("cam-btn").addEventListener("click", function () { if (state.stream) { stopCamera(); $("cam-note").textContent = ""; } else openCamera(); });
  $("shutter").addEventListener("click", shoot);
  window.addEventListener("pagehide", stopCamera);
})();
