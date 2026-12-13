(() => {
  const $ = (id) => document.getElementById(id);
  const video = $('video'), photo = $('photo'), canvas = $('overlay'), ctx = canvas.getContext('2d');
  const status = $('status'), results = $('results'), stage = $('stage');
  const MODEL = 'https://justadudewhohacks.github.io/face-api.js/models';
  let stream = null, running = false, busy = false, mode = 'ready';

  function setStatus(message, state = 'READY') { status.textContent = message; $('mode').textContent = state; }
  async function loadModel() {
    if (!window.faceapi) throw new Error('face-api.js could not load. Check your internet connection.');
    if (!loadModel.ready) loadModel.ready = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL), faceapi.nets.faceExpressionNet.loadFromUri(MODEL)
    ]);
    setStatus('Loading face detector and expression model…', 'LOADING');
    await loadModel.ready;
  }
  function fitCanvas(width, height) {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, rect.width, rect.height);
    const scale = Math.min(rect.width / width, rect.height / height);
    return { scale, x: (rect.width - width * scale) / 2, y: (rect.height - height * scale) / 2 };
  }
  function render(detections, width, height) {
    const map = fitCanvas(width, height); const list = detections || [];
    $('faceCount').textContent = list.length ? `${list.length} face${list.length === 1 ? '' : 's'} detected` : 'No faces detected';
    ctx.lineWidth = 2; ctx.strokeStyle = '#79e3be'; ctx.font = '12px DM Sans';
    results.innerHTML = list.length ? '' : '<div class="placeholder">No faces found in this frame.</div>';
    list.forEach((item, i) => {
      const box = item.detection.box, x = map.x + box.x * map.scale, y = map.y + box.y * map.scale;
      const w = box.width * map.scale, h = box.height * map.scale;
      ctx.strokeRect(x, y, w, h);
      const expressions = item.expressions || {};
      const sorted = Object.entries(expressions).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const [winner, confidence] = sorted[0] || ['unknown', 0];
      const card = document.createElement('article'); card.className = 'result-card';
      card.innerHTML = `<div class="face-title"><span>Face ${i + 1}</span><span class="expression">${winner}</span></div>${sorted.map(([name, score]) => `<div class="score-row"><span>${name}</span><span class="track"><span class="fill" style="display:block;width:${Math.round(score * 100)}%"></span></span><span class="score">${Math.round(score * 100)}%</span></div>`).join('')}`;
      results.appendChild(card);
      ctx.fillStyle = '#79e3be'; ctx.fillText(`${winner} · ${Math.round(confidence * 100)}%`, x, Math.max(14, y - 7));
    });
  }
  async function analyzeImage(image) {
    try { await loadModel(); mode = 'image'; video.style.display = 'none'; photo.style.display = 'block'; photo.src = image.src || URL.createObjectURL(image); $('empty').style.display = 'none'; await photo.decode();
      const found = await faceapi.detectAllFaces(photo, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: .45 })).withFaceExpressions();
      render(found, photo.naturalWidth, photo.naturalHeight); setStatus('Image analysis complete. Scores are visual estimates.', 'IMAGE');
    } catch (error) { setStatus(error.message || 'Could not analyze this image.', 'ERROR'); }
  }
  async function startCamera() {
    try { await loadModel(); if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is unavailable in this browser. Use localhost or HTTPS.');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); video.srcObject = stream; await video.play();
      video.style.display = 'block'; photo.style.display = 'none'; $('empty').style.display = 'none'; running = true; $('startCamera').disabled = true; $('stopCamera').disabled = false; mode = 'camera'; setStatus('Camera running. Processing stays in this browser tab.', 'LIVE'); loop();
    } catch (error) { setStatus(error.message || 'Could not start the camera.', 'ERROR'); }
  }
  async function loop() {
    if (!running || busy || video.readyState < 2) { if (running) requestAnimationFrame(loop); return; }
    busy = true;
    try { const found = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: .5 })).withFaceExpressions(); if (running) render(found, video.videoWidth, video.videoHeight); }
    catch (error) { setStatus(error.message || 'Frame analysis failed.', 'ERROR'); stopCamera(); }
    finally { busy = false; if (running) setTimeout(loop, 80); }
  }
  function stopCamera() { running = false; if (stream) stream.getTracks().forEach(track => track.stop()); stream = null; video.srcObject = null; video.style.display = 'none'; $('empty').style.display = 'grid'; $('startCamera').disabled = false; $('stopCamera').disabled = true; ctx.clearRect(0, 0, canvas.width, canvas.height); $('faceCount').textContent = 'No faces detected'; setStatus('Camera stopped.'); }
  $('startCamera').addEventListener('click', startCamera); $('stopCamera').addEventListener('click', stopCamera);
  $('imageInput').addEventListener('change', event => { const file = event.target.files?.[0]; if (file) { if (stream) stopCamera(); analyzeImage(file); } event.target.value = ''; });
  window.addEventListener('resize', () => { if (mode === 'camera' && video.videoWidth) fitCanvas(video.videoWidth, video.videoHeight); });
  window.addEventListener('beforeunload', () => { if (stream) stream.getTracks().forEach(track => track.stop()); });
})();
