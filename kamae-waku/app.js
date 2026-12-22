"use strict";
// 構図の枠。場面ごとの固定の型を、カメラの映像に重ねる。顔の認識はしない。
// 保存するのは最後に選んだ場面だけ(kamae-waku:v1)。写真は端末へのファイル保存だけで、外へ送らない。
(function () {
  var KEY = "kamae-waku:v1";
  var SCENES = [
    { id: "outdoor", name: "屋外の景色", mode: "full", tip: "カメラは胸の高さで、少し下から。景色を広く入れて、人は枠の中に立ってもらう。順光か、日陰のやわらかい光が向く。" },
    { id: "cafe", name: "カフェの席", mode: "upper", tip: "カメラは目線より少し上から。窓の光を横から受ける席にして、テーブルの上も少し入れる。" },
    { id: "street", name: "街歩き", mode: "full", tip: "少し離れて、足元まで入れる。歩く向きの前に余白をとる。背景の明るい側に立ってもらう。" },
    { id: "night", name: "夜", mode: "upper", tip: "明るい灯りの近くに寄って、上半身だけにする。カメラは動かさず、息を止めて撮る。" }
  ];
  var MODES = [{ id: "full", name: "全身" }, { id: "upper", name: "上半身" }];
  // 枠の型(0〜100 の座標。上が 0)。人の輪郭の目安と、目線の高さ
  var SHAPES = {
    full:  { head: { cx: 50, cy: 24, r: 6.5 }, body: "M38 34 Q50 31 62 34 L66 62 L60 62 L60 92 L52 92 L50 70 L48 92 L40 92 L40 62 L34 62 Z", eye: 23 },
    upper: { head: { cx: 50, cy: 34, r: 13 }, body: "M22 62 Q30 52 50 50 Q70 52 78 62 L82 92 L18 92 Z", eye: 32 }
  };
  var NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };
  var state = { scene: SCENES[0].id, mode: SCENES[0].mode, stream: null };

  function find(id) { for (var i = 0; i < SCENES.length; i++) if (SCENES[i].id === id) return SCENES[i]; return null; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      var s = d && find(d.scene);
      if (s) { state.scene = s.id; state.mode = s.mode; }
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
    var svg = $("overlay"), sh = SHAPES[state.mode];
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var line = { stroke: "#fff", "stroke-opacity": ".55", "stroke-width": ".4", "stroke-dasharray": "1.5 1.5", "vector-effect": "non-scaling-stroke" };
    [33.3, 66.6].forEach(function (p) {
      svg.appendChild(el("line", Object.assign({ x1: p, y1: 0, x2: p, y2: 100 }, line)));
      svg.appendChild(el("line", Object.assign({ x1: 0, y1: p, x2: 100, y2: p }, line)));
    });
    svg.appendChild(el("line", { x1: 0, y1: sh.eye, x2: 100, y2: sh.eye, stroke: "#ffd1e3", "stroke-width": "1.5", "vector-effect": "non-scaling-stroke" }));
    var shape = { fill: "rgba(255,209,227,.18)", stroke: "#ffd1e3", "stroke-width": "2", "vector-effect": "non-scaling-stroke" };
    svg.appendChild(el("circle", Object.assign({ cx: sh.head.cx, cy: sh.head.cy, r: sh.head.r }, shape)));
    svg.appendChild(el("path", Object.assign({ d: sh.body }, shape)));
  }
  function render() {
    var s = find(state.scene);
    var sc = $("scenes"), mo = $("modes");
    sc.textContent = ""; mo.textContent = "";
    SCENES.forEach(function (x) {
      chip(sc, x.name, x.id === state.scene, function () { state.scene = x.id; state.mode = x.mode; save(); render(); });
    });
    MODES.forEach(function (m) {
      chip(mo, m.name, m.id === state.mode, function () { state.mode = m.id; render(); });
    });
    $("rec").textContent = "この場面のおすすめは「" + MODES.filter(function (m) { return m.id === s.mode; })[0].name + "」です。";
    $("tip").textContent = s.tip;
    drawFrame();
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
