import {
  expressions,
  normalizeScores,
  classify,
  distribution,
  csv,
  challengeStep,
} from "./metrics.js";
const $ = (s) => document.querySelector(s);
const video = $("#video"),
  overlay = $("#overlay"),
  ctx = overlay.getContext("2d");
const capture = document.createElement("canvas"),
  captureCtx = capture.getContext("2d", { willReadFrequently: true });
let active = false,
  mode = "camera",
  phase = "idle",
  stream = null,
  runToken = 0,
  loopTimer,
  ticker,
  startedAt = 0,
  elapsed = 0;
let samples = [],
  lastSample = -Infinity,
  currentScores = null,
  mirrored = true,
  threshold = 0.5,
  modelsPromise = null,
  challenge = null,
  wins = 0,
  lastObserved = 0,
  demoIndex = 0,
  cpuFallback = false;
const maxSamples = 3600;
$("#score-bars").innerHTML = expressions
  .map(
    (e) =>
      `<div class="score-row"><span class="emoji">${e.emoji}</span><span class="score-name">${e.name}<small>${e.en.toUpperCase()}</small></span><div class="bar-track"><div id="bar-${e.id}" class="bar-fill" style="background:${e.color}"></div></div><span id="value-${e.id}" class="score-number">—</span></div>`,
  )
  .join("");
$("#chart-legend").innerHTML = expressions
  .slice(0, 5)
  .map((e) => `<span><i style="background:${e.color}"></i>${e.name}</span>`)
  .join("");
function banner(text, kind = "") {
  const el = $("#status-banner");
  el.className = "status-banner" + (kind ? " " + kind : "");
  $("#status-text").textContent = text;
}
let toastTimer;
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").style.display = "none"), 3200);
}
function setPhase(next) {
  phase = next;
  $("#stop").disabled = !active;
  $("#start-camera").disabled = active;
  $("#start-demo").disabled = active;
  $("#restart").hidden = active || next === "idle";
  $("#live-pill").textContent =
    next === "live"
      ? mode === "demo"
        ? "DEMO"
        : "LIVE"
      : next === "preparing"
        ? "LOADING"
        : "STANDBY";
  $("#live-pill").className =
    "live-pill" +
    (next === "live" ? (mode === "demo" ? " simulated" : " on") : "");
  $("#session-dot").className = "dot" + (active ? "" : " gray");
  $("#session-state").textContent =
    next === "live"
      ? mode === "demo"
        ? "模擬資料產生中"
        : "辨識進行中"
      : next === "preparing"
        ? "準備鏡頭與模型"
        : next === "stopped"
          ? "本次辨識已停止"
          : "尚未開始";
  $("#mode-tag").textContent = active
    ? mode === "demo"
      ? "SIMULATED DATA"
      : "CAMERA ON"
    : "CAMERA OFF";
}
function timeNow() {
  return active && startedAt
    ? elapsed + (performance.now() - startedAt) / 1000
    : elapsed;
}
function updateClock() {
  const sec = Math.floor(timeNow());
  $("#duration").textContent =
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}
function clearCurrent(message = "尚未辨識", subtitle = "等待鏡頭啟動") {
  currentScores = null;
  $("#current-expression").firstChild.textContent = message + " ";
  $("#current-emoji").textContent = "—";
  $("#confidence").textContent = "—";
  $("#expression-subtitle").textContent = subtitle;
  $("#spectrum-emoji").textContent = "◡";
  $("#spectrum-title").textContent = message;
  $("#spectrum-subtitle").textContent = subtitle;
  for (const e of expressions) {
    $("#bar-" + e.id).style.width = "0%";
    $("#value-" + e.id).textContent = "—";
  }
  ctx?.clearRect(0, 0, overlay.width, overlay.height);
  if (challenge && !challenge.complete) {
    challenge = { ...challenge, since: null, held: 0 };
    $("#challenge-progress").value = 0;
  }
  lastObserved = 0;
}
function clearData() {
  samples = [];
  lastSample = -Infinity;
  elapsed = 0;
  startedAt = phase === "live" ? performance.now() : 0;
  challenge = null;
  wins = 0;
  $("#challenge-wins").textContent = "完成 0 次";
  $("#target-name").textContent = "下一個表情，由你開始。";
  $("#target-emoji").textContent = "✳";
  $("#target-status").textContent = active
    ? "點選「抽一個表情」開始挑戰。"
    : "先啟動鏡頭，或進入示範模式。";
  $("#challenge-progress").value = 0;
  $("#export").disabled = true;
  $("#sample-count").textContent = "0";
  clearCurrent();
  renderCharts();
  updateClock();
}
function releaseStream(s) {
  s?.getTracks().forEach((t) => t.stop());
}
function stopSession(
  message = "已停止辨識，攝影機已關閉。",
  showMessage = true,
) {
  runToken++;
  active = false;
  clearTimeout(loopTimer);
  clearInterval(ticker);
  if (startedAt) {
    elapsed += (performance.now() - startedAt) / 1000;
    startedAt = 0;
  }
  releaseStream(stream);
  stream = null;
  video.pause();
  video.srcObject = null;
  video.hidden = true;
  overlay.hidden = true;
  $("#demo-face").hidden = true;
  $("#camera-label").hidden = true;
  $("#placeholder").hidden = false;
  $("#placeholder-title").textContent = "休息一下，再換個表情。";
  $("#placeholder-copy").textContent =
    "數據仍保留在這個分頁，你可以匯出或重新開始。";
  $("#start-camera").innerHTML = "◉ 啟動我的鏡頭 <span>↗</span>";
  $("#video-size").textContent = "LOCAL ONLY";
  $("#inference-time").textContent = "BROWSER AI";
  $("#stage-hint").textContent = "不錄影 · 不上傳 · 不使用麥克風";
  setPhase("stopped");
  clearCurrent("已停止", "重新啟動鏡頭以繼續");
  updateClock();
  if (showMessage) banner(message);
}
async function loadModels() {
  if (modelsPromise) return modelsPromise;
  modelsPromise = (async () => {
    if (!globalThis.faceapi)
      throw new Error("辨識程式未能載入，請重新整理網頁。");
    const api = globalThis.faceapi;
    await Promise.all([
      api.nets.tinyFaceDetector.loadFromUri("./models"),
      api.nets.faceExpressionNet.loadFromUri("./models"),
    ]);
    return api;
  })();
  try {
    return await modelsPromise;
  } catch (e) {
    modelsPromise = null;
    throw e;
  }
}
const cameraErrors = {
  NotAllowedError:
    "鏡頭權限尚未開放。請從網址列的相機或網站設定允許存取，再按一次啟動。",
  NotFoundError: "找不到攝影機。請確認裝置已連接，或先使用示範模式。",
  NotReadableError:
    "鏡頭目前無法使用，可能正被其他程式占用。關閉其他視訊程式後再試。",
  OverconstrainedError: "這個鏡頭不支援目前的設定。請換一個裝置或瀏覽器。",
  SecurityError: "瀏覽器封鎖了相機存取。請以 HTTPS 開啟本站。",
  AbortError: "鏡頭啟動中斷，請重新啟動。",
};
async function startCamera() {
  stopSession("", false);
  clearData();
  mode = "camera";
  active = true;
  setPhase("preparing");
  const token = runToken;
  $("#restart").hidden = true;
  $("#placeholder-title").textContent = "正在準備你的鏡頭…";
  $("#placeholder-copy").textContent = "請在瀏覽器的提示中允許相機權限。";
  banner("等待鏡頭授權；影像將只在瀏覽器內處理。");
  let acquired = null;
  try {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      throw new Error(
        "此瀏覽器無法使用相機。請用新版 Chrome、Edge 或 Safari，以 HTTPS 開啟本站。",
      );
    acquired = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    if (token !== runToken) {
      releaseStream(acquired);
      return;
    }
    stream = acquired;
    stream.getVideoTracks().forEach((track) =>
      track.addEventListener("ended", () => {
        if (token === runToken)
          stopSession("攝影機已中斷。請確認裝置或相機權限後重新啟動。");
      }),
    );
    video.srcObject = stream;
    video.hidden = false;
    $("#placeholder").hidden = true;
    $("#camera-label").hidden = false;
    $("#face-status").textContent = "正在載入表情模型…";
    banner("正在載入本機表情模型，第一次啟動可能需要幾秒。");
    await Promise.all([video.play(), loadModels()]);
    if (token !== runToken) return;
    if (!video.videoWidth)
      throw new Error("鏡頭尚未提供可用畫面，請重新啟動。");
    overlay.width = video.videoWidth;
    overlay.height = video.videoHeight;
    overlay.hidden = false;
    capture.width = Math.min(480, video.videoWidth);
    capture.height = Math.round(
      (video.videoHeight * capture.width) / video.videoWidth,
    );
    $("#video-size").textContent = `${video.videoWidth} × ${video.videoHeight}`;
    $("#stage-label").textContent = "EXPRESSION LAB / LIVE CAMERA";
    $("#face-status").textContent = "請正面看向鏡頭";
    startedAt = performance.now();
    setPhase("live");
    ticker = setInterval(() => {
      updateClock();
      renderTrend();
    }, 1000);
    banner("鏡頭已啟動。試著微笑、皺眉，或張大嘴巴做個驚訝的表情。");
    runCamera(token);
  } catch (error) {
    if (token !== runToken) {
      releaseStream(acquired);
      return;
    }
    stopSession("", false);
    banner(
      cameraErrors[error.name] ||
        error.message ||
        "模型或鏡頭啟動失敗，請重新整理後重試。",
      "error",
    );
    $("#placeholder-title").textContent = "還沒連上鏡頭，沒關係。";
    $("#placeholder-copy").textContent = "看看上方的提示，或先玩玩示範模式。";
  }
}
async function runCamera(token) {
  if (!active || token !== runToken || mode !== "camera") return;
  const start = performance.now();
  try {
    if (video.readyState < 2) {
      clearCurrent("等待畫面", "攝影機尚未提供影像");
      $("#face-status").textContent = "等待鏡頭畫面";
      return;
    }
    captureCtx.drawImage(video, 0, 0, capture.width, capture.height);
    const api = globalThis.faceapi;
    const detections = await api
      .detectAllFaces(
        capture,
        new api.TinyFaceDetectorOptions({
          inputSize: 224,
          scoreThreshold: 0.5,
        }),
      )
      .withFaceExpressions();
    if (token !== runToken || !active) return;
    $("#inference-time").textContent =
      `${Math.round(performance.now() - start)} ms / INFERENCE`;
    if (detections.length !== 1) {
      const multi = detections.length > 1;
      clearCurrent(
        multi ? "多人入鏡" : "未偵測到人臉",
        multi ? "請只保留一人在畫面中" : "請靠近鏡頭，保持臉部明亮且正面",
      );
      $("#face-status").textContent = multi
        ? "偵測到多人 · 暫停計分"
        : "尋找人臉中…";
      return;
    }
    const result = detections[0];
    drawBox(result.detection.box);
    acceptScores(result.expressions);
    $("#face-status").textContent =
      "單人偵測中 · " +
      (classify(currentScores, threshold).certain
        ? classify(currentScores, threshold).name
        : "表情未確定");
  } catch (error) {
    if (token !== runToken) return;
    if (!cpuFallback) {
      cpuFallback = true;
      try {
        await globalThis.faceapi.tf.setBackend("cpu");
        banner("裝置的圖形加速無法使用，已切換相容模式，速度可能較慢。");
        return;
      } catch {}
    }
    stopSession("", false);
    banner("表情辨識運算中斷。請重新啟動，或換用其他新版瀏覽器。", "error");
  } finally {
    if (active && token === runToken)
      loopTimer = setTimeout(
        () => runCamera(token),
        Math.max(80, 330 - (performance.now() - start)),
      );
  }
}
function drawBox(box) {
  if (!ctx) return;
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  const scale = overlay.width / capture.width;
  const x = mirrored
      ? overlay.width - (box.x + box.width) * scale
      : box.x * scale,
    y = box.y * scale,
    w = box.width * scale,
    h = box.height * scale;
  ctx.strokeStyle = "#c6ee92";
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 5]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
}
function startDemo() {
  stopSession("", false);
  clearData();
  mode = "demo";
  active = true;
  demoIndex = 0;
  startedAt = performance.now();
  setPhase("live");
  $("#placeholder").hidden = true;
  $("#demo-face").hidden = false;
  $("#camera-label").hidden = false;
  $("#face-status").textContent = "示範模式 · 模擬表情分數";
  $("#stage-label").textContent = "EXPRESSION LAB / SIMULATION";
  $("#stage-hint").textContent = "模擬資料，並非攝影機辨識結果";
  $("#inference-time").textContent = "SYNTHETIC DATA";
  banner(
    "示範模式：畫面與數據均為模擬。按「啟動鏡頭」可切換真實辨識。",
    "demo",
  );
  $("#restart").hidden = false;
  $("#restart").textContent = "◉ 改用鏡頭";
  $("#restart").disabled = false;
  const token = runToken;
  ticker = setInterval(() => {
    updateClock();
    renderTrend();
  }, 1000);
  runDemo(token);
}
function runDemo(token) {
  if (!active || token !== runToken || mode !== "demo") return;
  const index = Math.floor(timeNow() / 5) % expressions.length;
  demoIndex = index;
  const key = expressions[index].id;
  const scores = Object.fromEntries(
    expressions.map((e, i) => [
      e.id,
      e.id === key
        ? 0.8 + 0.08 * Math.sin(timeNow() * 2)
        : 0.025 + 0.006 * Math.sin(timeNow() + i),
    ]),
  );
  acceptScores(scores);
  $("#demo-emoji").textContent = expressions[index].emoji;
  loopTimer = setTimeout(() => runDemo(token), 220);
}
function acceptScores(raw) {
  const now = performance.now();
  currentScores = normalizeScores(raw);
  const top = classify(currentScores, threshold);
  $("#current-expression").firstChild.textContent =
    (top.certain ? top.name : "未確定") + " ";
  $("#current-emoji").textContent = top.certain ? top.emoji : "◌";
  $("#confidence").textContent = (top.score * 100).toFixed(0);
  $("#expression-subtitle").textContent = top.certain
    ? mode === "demo"
      ? "SIMULATED · 模擬分類"
      : `${top.en.toUpperCase()} · 模型分類`
    : `最高分未達 ${Math.round(threshold * 100)}% 門檻`;
  $("#spectrum-emoji").textContent = top.certain ? top.emoji : "◌";
  $("#spectrum-title").textContent = top.certain
    ? `這一刻的表情：${top.name}`
    : "表情還不夠明確";
  $("#spectrum-subtitle").textContent =
    mode === "demo"
      ? "模擬資料，不是真實辨識。"
      : "表情是外觀分類，不代表你的真實感受。";
  for (const e of expressions) {
    const pct = currentScores[e.id] * 100;
    $("#bar-" + e.id).style.width = pct + "%";
    $("#value-" + e.id).textContent = pct.toFixed(0) + "%";
  }
  if (challenge && !challenge.complete) {
    if (lastObserved && now - lastObserved > 900)
      challenge = { ...challenge, since: null, held: 0 };
    challenge = challengeStep(challenge, top, now, threshold);
    $("#challenge-progress").value = Math.min(2000, challenge.held);
    if (challenge.complete) {
      wins++;
      $("#challenge-wins").textContent =
        `完成 ${wins} 次${mode === "demo" ? "（模擬）" : ""}`;
      $("#target-status").textContent =
        mode === "demo"
          ? "模擬挑戰完成！抽下一個表情試試。"
          : "完成！鏡頭捕捉到你的表情了 ✨";
      toast(mode === "demo" ? "模擬挑戰完成 ✧" : "表情挑戰完成 ✧");
    } else
      $("#target-status").textContent =
        challenge.held > 0
          ? `保持住！${(challenge.held / 1000).toFixed(1)} / 2.0 秒`
          : `做出「${expressions.find((e) => e.id === challenge.id).name}」並維持 2 秒，分數需達 ${Math.round(threshold * 100)}%。`;
  }
  lastObserved = now;
  if (now - lastSample >= 1000) {
    lastSample = now;
    samples.push({
      elapsed: timeNow(),
      timestamp: new Date().toISOString(),
      scores: { ...currentScores },
      label: top.certain ? top.id : "uncertain",
      threshold,
    });
    if (samples.length > maxSamples) samples.shift();
    $("#sample-count").textContent = samples.length.toLocaleString();
    $("#export").disabled = false;
    renderCharts();
  }
}
function renderCharts() {
  renderTrend();
  const counts = distribution(samples),
    total = samples.length;
  const categories = [
    ...expressions,
    { id: "uncertain", name: "未確定", emoji: "◌", color: "#62566f" },
  ];
  let offset = 0;
  const segments = categories
    .filter((e) => counts[e.id] > 0)
    .map((e) => {
      const start = offset;
      offset += (counts[e.id] / total) * 100;
      return `${e.color} ${start}% ${offset}%`;
    });
  $("#donut").style.background = segments.length
    ? `conic-gradient(${segments.join(",")})`
    : "#332a40";
  const dominant = categories
    .slice()
    .sort((a, b) => counts[b.id] - counts[a.id])[0];
  $("#dominant-emoji").textContent = total ? dominant.emoji : "—";
  $("#dominant-label").textContent = total
    ? `最多：${dominant.name}`
    : "等待數據";
  $("#distribution-list").innerHTML = categories
    .map(
      (e) =>
        `<div class="distribution-item"><span><i style="background:${e.color}"></i>${e.name}</span><strong>${total ? Math.round((counts[e.id] / total) * 100) + "%" : "—"}</strong></div>`,
    )
    .join("");
}
function renderTrend() {
  const t = timeNow(),
    start = Math.max(0, t - 60),
    end = Math.max(60, t);
  const recent = samples.filter((s) => s.elapsed >= start);
  const width = 620,
    height = 160,
    left = 27,
    top = 8,
    plotW = width - left - 8,
    plotH = height - 30;
  const y = (v) => top + (1 - v) * plotH,
    x = (v) => left + ((v - start) / (end - start)) * plotW;
  const grids = [0, 0.5, 1]
    .map(
      (v) =>
        `<line x1="${left}" y1="${y(v)}" x2="${width - 8}" y2="${y(v)}" stroke="#342a40" stroke-dasharray="3 5"/><text x="0" y="${y(v) + 3}" fill="#665574" font-size="7">${v * 100}%</text>`,
    )
    .join("");
  const paths = expressions
    .slice(0, 5)
    .map((e) => {
      let d = "",
        previous = null;
      for (const s of recent) {
        d +=
          (previous && s.elapsed - previous.elapsed < 2.3 ? "L" : "M") +
          `${x(s.elapsed).toFixed(1)},${y(s.scores[e.id]).toFixed(1)} `;
        previous = s;
      }
      return `<path d="${d}" fill="none" stroke="${e.color}" stroke-width="1.6" stroke-linejoin="round"/>`;
    })
    .join("");
  const labels = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (v) =>
        `<text x="${left + v * plotW}" y="${height - 4}" fill="#665574" font-size="7" text-anchor="${v === 0 ? "start" : v === 1 ? "end" : "middle"}">${Math.round(start + v * (end - start))}s</text>`,
    )
    .join("");
  $("#trend-chart").innerHTML =
    `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">${grids}${paths}${labels}${!recent.length ? `<text x="${width / 2}" y="${height / 2}" fill="#776486" text-anchor="middle" font-size="9">${samples.length ? "最近 60 秒沒有有效樣本" : "等待第一個表情，故事即將開始。"}</text>` : ""}</svg>`;
  $("#trend-chart").setAttribute(
    "aria-label",
    recent.length
      ? `最近 60 秒表情分數趨勢，共 ${recent.length} 筆有效樣本；完整比例見右側文字。`
      : "最近 60 秒尚無有效表情數據",
  );
  $("#chart-caption").textContent = samples.length
    ? (mode === "demo" ? "模擬數據 · " : "") + "斷線表示該時段未取得有效樣本。"
    : "啟動辨識後，趨勢會從這裡開始。";
}
$("#start-camera").onclick = startCamera;
$("#restart").onclick = startCamera;
$("#start-demo").onclick = startDemo;
$("#stop").onclick = () => stopSession();
$("#mirror").onclick = () => {
  mirrored = !mirrored;
  video.style.transform = mirrored ? "scaleX(-1)" : "none";
  $("#mirror").textContent = mirrored ? "⇄ 鏡像開啟" : "⇄ 鏡像關閉";
  $("#mirror").setAttribute("aria-pressed", String(mirrored));
  ctx?.clearRect(0, 0, overlay.width, overlay.height);
};
$("#reset").onclick = () => {
  clearData();
  toast("已清除本次分數與挑戰紀錄");
};
$("#threshold").oninput = () => {
  threshold = Number($("#threshold").value) / 100;
  $("#threshold-value").textContent = Math.round(threshold * 100) + "%";
  if (challenge && !challenge.complete) {
    challenge = { ...challenge, since: null, held: 0 };
    $("#challenge-progress").value = 0;
  }
};
$("#challenge-start").onclick = () => {
  if (!active || phase !== "live") {
    toast("先啟動鏡頭，或試玩示範模式");
    return;
  }
  const options = expressions.filter(
    (e) =>
      ["happy", "angry", "sad", "surprised", "neutral"].includes(e.id) &&
      e.id !== challenge?.id,
  );
  const target = options[Math.floor(Math.random() * options.length)];
  challenge = { id: target.id, since: null, held: 0, complete: false };
  $("#target-emoji").textContent = target.emoji;
  $("#target-name").textContent = `給我一個「${target.name}」！`;
  $("#target-status").textContent =
    `${mode === "demo" ? "示範模式會自動輪播表情。" : "對著鏡頭試試。"}分數達 ${Math.round(threshold * 100)}% 並維持 2 秒。`;
  $("#challenge-progress").value = 0;
};
$("#export").onclick = () => {
  if (!samples.length) return;
  const url = URL.createObjectURL(
    new Blob([csv(samples, mode === "demo" ? "simulated" : "camera")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `expression-lab-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("已匯出表情分數，不包含影像");
};
$("#fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if ($("#camera-stage").requestFullscreen)
      await $("#camera-stage").requestFullscreen();
    else toast("此瀏覽器不支援此畫面的全螢幕顯示");
  } catch {
    toast("無法開啟全螢幕，請直接使用頁面中的鏡頭");
  }
};
const dialog = $("#about-dialog");
$("#about").onclick = $("#about-footer").onclick = () => dialog.showModal();
$("#close-about").onclick = () => dialog.close();
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
});
function nav() {
  document
    .querySelectorAll(".nav")
    .forEach((a) =>
      a.classList.toggle("active", a.hash === (location.hash || "#dashboard")),
    );
}
window.addEventListener("hashchange", nav);
nav();
document.addEventListener("visibilitychange", () => {
  if (document.hidden && active)
    stopSession("已離開分頁，鏡頭與辨識自動停止。返回後請自行啟動。");
});
window.addEventListener("pagehide", () => {
  if (active) stopSession("", false);
});
renderCharts();
