(() => {
  const $ = (id) => document.getElementById(id);
  const els = {
    video: $('camera'), image: $('uploadedImage'), overlay: $('overlay'), work: $('workCanvas'),
    stage: $('videoStage'), empty: $('stageEmpty'), cameraBtn: $('cameraBtn'), cameraText: $('cameraBtnText'),
    imageInput: $('imageInput'), dialog: $('personDialog'), form: $('personForm'), name: $('personName'), photos: $('personPhotos'),
    selected: $('selectedFiles'), error: $('modalError'), toast: $('toast')
  };
  const KEY = 'faceprint.gallery.v1';
  const CASCADE_URL = 'https://raw.githubusercontent.com/opencv/opencv/4.x/data/haarcascades/haarcascade_frontalface_default.xml';
  let cvReady = false, recognitionReady = false, classifier = null, stream = null, raf = 0, imageMode = false, processing = false;
  let gallery = loadGallery(), lastFrame = 0, frameSamples = 0, fps = 0, toastTimer = 0, selectedFiles = [];

  function loadGallery() {
    try { const data = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(data) ? data : []; }
    catch { return []; }
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(gallery)); return true; } catch { showToast('Browser storage is full. Try removing a photo.'); return false; } }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function setActivity(msg) { $('activityMessage').firstChild.textContent = msg; $('activityTime').textContent = 'Just now'; }
  function showToast(msg) { els.toast.textContent = msg; els.toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600); }
  function status(text, ready = false) { $('engineText').textContent = text; $('engineDot').classList.toggle('ready', ready); }
  function updateClock() { $('stageTime').textContent = new Date().toLocaleTimeString([], {hour12:false}); requestAnimationFrame(updateClock); }
  updateClock();

  async function initializeRecognition() {
    const base = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights';
    if (typeof faceapi === 'undefined') await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('Face recognition library could not load'));document.head.appendChild(script);
    });
    if (typeof faceapi === 'undefined') throw new Error('Face embedding library did not load');
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(base),
      faceapi.nets.faceLandmark68Net.loadFromUri(base),
      faceapi.nets.faceRecognitionNet.loadFromUri(base)
    ]);
    recognitionReady = true;
  }
  async function initializeCv() {
    try {
      if (typeof cv === 'undefined') throw new Error('OpenCV script did not load');
      const runtime = cv instanceof Promise ? await cv : cv;
      if (!runtime.Mat) await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('OpenCV initialization timed out')), 25000);
        runtime.onRuntimeInitialized = () => { clearTimeout(timeout); resolve(); };
      });
      cv = runtime;
      const response = await fetch(CASCADE_URL);
      if (!response.ok) throw new Error('Could not download Haar cascade');
      const xml = new Uint8Array(await response.arrayBuffer());
      cv.FS_createDataFile('/', 'faceprint-face.xml', xml, true, false, false);
      classifier = new cv.CascadeClassifier();
      if (!classifier.load('faceprint-face.xml')) throw new Error('Haar cascade could not be loaded');
      cvReady = true; status('Loading face models');
      await initializeRecognition();
      status('Vision engine ready', true); $('confidenceTitle').textContent = 'Vision engine ready';
      $('confidenceText').textContent = 'Haar detection and face embeddings are ready.';
      if (stream) startLoop();
    } catch (err) {
      console.error(err); status('Vision engine unavailable');
      $('confidenceTitle').textContent = 'Could not load vision engine';
      $('confidenceText').textContent = 'Check your connection, then reload the page.';
      $('cameraBtn').disabled = true;
      $('feedState').textContent = 'ENGINE ERROR';
    }
  }
  const cvScript = document.querySelector('script[src*="opencv.js"]');
  if (typeof cv !== 'undefined') initializeCv();
  else cvScript.addEventListener('load', initializeCv, {once:true});
  cvScript.addEventListener('error', () => { status('Vision engine unavailable'); $('confidenceTitle').textContent='Could not load OpenCV'; $('confidenceText').textContent='Check your connection, then reload the page.'; }, {once:true});

  async function startCamera() {
    if (stream) { stopCamera(); return; }
    if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera access requires HTTPS or localhost in a supported browser.'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
      imageMode = false; els.image.removeAttribute('src'); els.stage.classList.remove('image-active');
      els.video.srcObject = stream; els.video.classList.add('mirror'); await els.video.play();
      els.stage.classList.add('active'); els.empty.classList.add('hidden');
      $('cameraBtnText').textContent='Stop camera'; $('feedState').textContent='LIVE'; $('recordDot').classList.add('recording');
      $('livePill').textContent='LIVE'; $('livePill').classList.add('on'); $('feedName').innerHTML='CAM 01 <span class="feed-divider">/</span> LIVE FEED';
      $('fpsValue').textContent='—'; $('resolution').textContent=`${els.video.videoWidth} × ${els.video.videoHeight}`;
      $('knownCount').textContent=`${gallery.length} enrolled`;
      setActivity('Camera feed started');
      if (cvReady) startLoop();
    } catch (err) { stream=null; showToast(err.name==='NotAllowedError'?'Camera permission was denied. Allow access in your browser settings.':'Unable to start the camera. Check that it is connected.'); }
  }
  function stopCamera() {
    cancelAnimationFrame(raf); raf=0;
    if (stream) stream.getTracks().forEach(track=>track.stop()); stream=null; els.video.srcObject=null;
    els.stage.classList.remove('active'); els.video.classList.remove('mirror'); els.empty.classList.toggle('hidden',imageMode);
    $('cameraBtnText').textContent='Start camera'; $('feedState').textContent='STANDBY'; $('recordDot').classList.remove('recording');
    $('livePill').textContent=imageMode?'IMAGE':'IDLE'; $('livePill').classList.remove('on'); $('fpsValue').textContent='—';
    $('faceCount').textContent='00'; $('knownCount').textContent='0 recognized'; $('resolution').textContent='— × —'; clearOverlay();
  }

  function startLoop() { if (!stream || !cvReady || raf) return; raf=requestAnimationFrame(processFrame); }
  async function getEmbedding(faceCanvas) {
    if (!recognitionReady) throw new Error('Face embedding model is still loading');
    const result = await faceapi.detectSingleFace(faceCanvas, new faceapi.TinyFaceDetectorOptions({inputSize:160,scoreThreshold:0.2}))
      .withFaceLandmarks().withFaceDescriptor();
    return result ? Array.from(result.descriptor) : null;
  }
  function matchFeature(feature) {
    if(!feature) return null;
    let best=null,bestDistance=Infinity;
    for(const person of gallery) for(const reference of person.signatures||[]) {
      if(reference.length!==feature.length) continue;
      let sum=0;for(let i=0;i<feature.length;i++){const d=feature[i]-reference[i];sum+=d*d;}
      const distance=Math.sqrt(sum);
      if(distance<bestDistance){bestDistance=distance;best=person;}
    }
    return best&&bestDistance<0.52?{person:best,distance:bestDistance}:null;
  }
  function drawBoxes(detections, width, height, faces) {
    const canvas=els.overlay, stage=els.stage.getBoundingClientRect();
    const dpr=window.devicePixelRatio||1; canvas.width=Math.round(stage.width*dpr); canvas.height=Math.round(stage.height*dpr);
    canvas.style.width=`${stage.width}px`; canvas.style.height=`${stage.height}px`;
    const ctx=canvas.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,stage.width,stage.height);
    const scale=Math.min(stage.width/width,stage.height/height), ox=(stage.width-width*scale)/2, oy=(stage.height-height*scale)/2;
    ctx.font='11px "DM Mono", monospace'; ctx.lineWidth=1.5;
    detections.forEach((r,i)=>{
      let x=r.x, y=r.y; if(stream && els.video.classList.contains('mirror')) x=width-r.x-r.width;
      const bx=ox+x*scale, by=oy+y*scale, bw=r.width*scale, bh=r.height*scale, match=faces[i].match;
      const label=match?match.person.name:'Unknown'; const hue=match?'#c1f36a':'#f1ae73';
      ctx.strokeStyle=hue;ctx.fillStyle=hue;ctx.strokeRect(bx,by,bw,bh);
      const tw=ctx.measureText(label).width+13, th=19, ly=Math.max(oy,by-th);
      ctx.fillRect(bx,ly,tw,th);ctx.fillStyle='#111610';ctx.fillText(label,bx+6,ly+13);
      ctx.fillStyle=hue;ctx.fillRect(bx-2,by-2,4,4);ctx.fillRect(bx+bw-2,by+bh-2,4,4);
    });
  }
  function clearOverlay(){const c=els.overlay.getContext('2d'); c.clearRect(0,0,els.overlay.width,els.overlay.height);}
  async function detectFrame(source,width,height) {
    if(!width||!height||!cvReady||!recognitionReady) return;
    const started=performance.now();
    try {
      els.work.width=width;els.work.height=height;
      const wctx=els.work.getContext('2d',{willReadFrequently:true});wctx.drawImage(source,0,0,width,height);
      const src=cv.imread(els.work), gray=new cv.Mat(), faces=new cv.RectVector();
      cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);cv.equalizeHist(gray,gray);
      classifier.detectMultiScale(gray,faces,1.1,5,0,new cv.Size(36,36));
      const rects=[], details=[];
      for(let i=0;i<faces.size();i++){
        const r=faces.get(i),padX=Math.round(r.width*.18),padY=Math.round(r.height*.2),x=Math.max(0,r.x-padX),y=Math.max(0,r.y-padY),right=Math.min(width,r.x+r.width+padX),bottom=Math.min(height,r.y+r.height+padY);
        const crop=document.createElement('canvas');crop.width=right-x;crop.height=bottom-y;crop.getContext('2d').drawImage(source,x,y,crop.width,crop.height,0,0,crop.width,crop.height);
        const feature=await getEmbedding(crop);rects.push(r);details.push({match:matchFeature(feature),feature});
      }
      drawBoxes(rects,width,height,details);
      $('faceCount').textContent=String(rects.length).padStart(2,'0');
      $('knownCount').textContent=`${details.filter(x=>x.match).length} recognized`;
      $('processingTime').textContent=`${Math.round(performance.now()-started)} ms`;
      $('coords').textContent=`${width} × ${height} · ${rects.length} FACE${rects.length===1?'':'S'}`;
      const allUnknown=rects.length>0&&details.every(x=>!x.match);
      $('confidenceTitle').textContent=rects.length===0?'No faces in frame':allUnknown?'Face detected · unknown':`${details.filter(x=>x.match).length} recognized`;
      $('confidenceText').textContent=rects.length===0?'Move into the frame or improve the lighting.':allUnknown?'No enrolled face matched. Add a clear reference photo to the gallery.':'Identity matched against your local gallery.';
      if(rects.length) setActivity(`${rects.length} face${rects.length===1?'':'s'} detected${details.some(x=>x.match)?' · identity matched':''}`);
      src.delete();gray.delete();faces.delete();
    } catch(err) { console.error(err); $('confidenceTitle').textContent='Detection paused'; $('confidenceText').textContent='The current image could not be processed.'; }
  }
  async function processFrame(now) {
    raf=0;if(!stream||!cvReady)return;
    if(els.video.readyState>=2 && !processing && now-lastFrame>170){processing=true;lastFrame=now;try{await detectFrame(els.video,els.video.videoWidth,els.video.videoHeight);}finally{processing=false;}frameSamples++;if(now>fps+1000){const elapsed=fps?now-fps:1000;fps=now;$('fpsValue').textContent=String(Math.round(frameSamples*1000/elapsed));frameSamples=0;}}
    raf=requestAnimationFrame(processFrame);
  }

  async function scanImage(file) {
    if(!file||!file.type.startsWith('image/')) return;
    if(file.size>15*1024*1024){showToast('Choose an image smaller than 15 MB.');return;}
    if(stream) stopCamera(); imageMode=true;
    const url=URL.createObjectURL(file);els.image.onload=()=>{
      els.stage.classList.add('image-active');els.empty.classList.add('hidden');$('feedName').innerHTML='IMAGE 01 <span class="feed-divider">/</span> UPLOADED';$('feedState').textContent='SCANNED';$('livePill').textContent='IMAGE';$('livePill').classList.add('on');$('resolution').textContent=`${els.image.naturalWidth} × ${els.image.naturalHeight}`;
      $('coords').textContent='SCANNING';$('confidenceTitle').textContent='Image loaded';$('confidenceText').textContent='Waiting for the vision engine.';setActivity('Image loaded for scanning');
      if(cvReady&&recognitionReady) detectFrame(els.image,els.image.naturalWidth,els.image.naturalHeight);URL.revokeObjectURL(url);
    };els.image.onerror=()=>{URL.revokeObjectURL(url);showToast('This image could not be opened.');};els.image.src=url;
  }
  function updateFiles() { selectedFiles=Array.from(els.photos.files||[]).filter(f=>f.type.startsWith('image/')&&f.size<=8*1024*1024).slice(0,8);els.selected.innerHTML=selectedFiles.map(f=>`<span class="file-chip">${escapeHtml(f.name)}</span>`).join(''); }
  function openPersonDialog() { selectedFiles=[];els.photos.value='';els.selected.innerHTML='';els.error.textContent='';els.name.value='';els.dialog.showModal();setTimeout(()=>els.name.focus(),30); }
  async function makeSignature(file) {
    const url=URL.createObjectURL(file);
    try { const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});
      if(!cvReady) throw new Error('Vision engine is still loading');
      const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);
      const signature=await getEmbedding(c);
      if(!signature) throw new Error(`No face found in ${file.name}`);
      const scale=Math.min(1,480/Math.max(img.naturalWidth,img.naturalHeight)), thumb=document.createElement('canvas');
      thumb.width=Math.round(img.naturalWidth*scale);thumb.height=Math.round(img.naturalHeight*scale);thumb.getContext('2d').drawImage(img,0,0,thumb.width,thumb.height);
      return {signature,photo:thumb.toDataURL('image/jpeg',0.78)};
    } finally {URL.revokeObjectURL(url);}
  }
  function initials(name){return name.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();}
  function renderGallery() {
    $('navCount').textContent=String(gallery.length);$('peopleTotal').textContent=String(gallery.length);$('navCount').setAttribute('aria-label',`${gallery.length} people`);
    $('peopleList').innerHTML=gallery.length?gallery.slice(0,4).map(p=>`<div class="person-row">${p.photos?.[0]?`<img class="person-thumb" src="${p.photos[0]}" alt=""/>`:`<span class="person-initials">${escapeHtml(initials(p.name))}</span>`}<div class="person-meta"><strong>${escapeHtml(p.name)}</strong><small>${(p.signatures||[]).length} reference ${(p.signatures||[]).length===1?'photo':'photos'}</small></div><button class="person-delete" data-delete="${escapeHtml(p.id)}" title="Remove ${escapeHtml(p.name)}" aria-label="Remove ${escapeHtml(p.name)}">×</button></div>`).join(''):`<div class="empty-people"><span class="empty-people-icon">◌</span><span>No people added yet</span><small>Add a face to recognize it in your feed.</small></div>`;
    $('peopleGrid').innerHTML=gallery.map(p=>`<article class="person-tile">${p.photos?.[0]?`<img src="${p.photos[0]}" alt="Reference photo of ${escapeHtml(p.name)}"/>`:`<div class="person-tile-placeholder person-initials">${escapeHtml(initials(p.name))}</div>`}<div class="person-tile-info"><strong>${escapeHtml(p.name)}</strong><small>${(p.signatures||[]).length} reference ${(p.signatures||[]).length===1?'photo':'photos'}</small><div class="person-tile-actions"><label>+ Add photo<input type="file" accept="image/*" data-add-photo="${escapeHtml(p.id)}" hidden/></label><button class="delete-person" data-delete="${escapeHtml(p.id)}">Remove</button></div></div></article>`).join('');
    $('galleryEmpty').classList.toggle('hidden',gallery.length>0);
    document.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>removePerson(b.dataset.delete)));
    document.querySelectorAll('[data-add-photo]').forEach(l=>l.addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const result=await makeSignature(file),p=gallery.find(x=>x.id===l.dataset.addPhoto);if(!p)return;p.signatures.push(result.signature);p.photos.push(result.photo);if(persist()){renderGallery();showToast(`Photo added to ${p.name}'s profile.`);}}catch(err){showToast(err.message||'Could not use this photo.');}}));
  }
  function removePerson(id){const person=gallery.find(p=>p.id===id);if(!person)return;if(!confirm(`Remove ${person.name} from this browser's gallery?`))return;gallery=gallery.filter(p=>p.id!==id);persist();renderGallery();showToast(`${person.name} removed.`);}

  $('cameraBtn').addEventListener('click',startCamera);
  $('imageInput').addEventListener('change',e=>{const f=e.target.files[0];if(f)scanImage(f);e.target.value='';});
  $('fullscreenBtn').addEventListener('click',()=>{if(!document.fullscreenElement)els.stage.requestFullscreen?.();else document.exitFullscreen?.();});
  $('addPersonBtn').addEventListener('click',openPersonDialog);$('addPersonPageBtn').addEventListener('click',openPersonDialog);$('galleryAddBtn').addEventListener('click',openPersonDialog);
  $('managePeopleBtn').addEventListener('click',()=>switchView('people'));
  $('clearActivity').addEventListener('click',()=>setActivity('Waiting for camera input'));
  $('personPhotos').addEventListener('change',updateFiles);
  $('dropZone').addEventListener('dragover',e=>{e.preventDefault();$('dropZone').classList.add('dragging');});
  $('dropZone').addEventListener('dragleave',()=> $('dropZone').classList.remove('dragging'));
  $('dropZone').addEventListener('drop',e=>{e.preventDefault();$('dropZone').classList.remove('dragging');selectedFiles=Array.from(e.dataTransfer.files).filter(f=>f.type.startsWith('image/')&&f.size<=8*1024*1024).slice(0,8);$('selectedFiles').innerHTML=selectedFiles.map(f=>`<span class="file-chip">${escapeHtml(f.name)}</span>`).join('');});
  els.form.addEventListener('submit',async e=>{
    e.preventDefault();const name=els.name.value.trim();if(!name){els.error.textContent='Enter a name for this person.';return;}
    if(gallery.some(p=>p.name.toLowerCase()===name.toLowerCase())){els.error.textContent='A person with this name already exists.';return;}
    if(selectedFiles.length&&!cvReady){els.error.textContent='Vision engine is still loading. Try again in a moment.';return;}
    const save=$('savePerson');save.disabled=true;save.textContent='Adding…';els.error.textContent='';
    try {const references=[];for(const file of selectedFiles)references.push(await makeSignature(file));const person={id:crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`,name,signatures:references.map(x=>x.signature),photos:references.map(x=>x.photo)};gallery.push(person);if(!persist()){gallery.pop();return;}renderGallery();els.dialog.close();showToast(`${name} added to your gallery.`);setActivity(`Added ${name} to the gallery`);}
    catch(err){els.error.textContent=err.message||'Could not add that photo. Try a clear face photo.';}
    finally{save.disabled=false;save.textContent='Add person';}
  });
  function switchView(view){const people=view==='people';$('monitorView').classList.toggle('hidden',people);$('peopleView').classList.toggle('hidden',!people);$('crumbCurrent').textContent=people?'People':'Live monitor';$('pageTitle').innerHTML=people?'People <span>gallery.</span>':'Live <span>monitor.</span>';$('pageSubtitle').textContent=people?'Manage the faces stored in your local gallery.':'Detect and recognize faces in real time.';document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));}
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));
  $('camera').addEventListener('loadedmetadata',()=>{if(stream)$('resolution').textContent=`${els.video.videoWidth} × ${els.video.videoHeight}`;});
  window.addEventListener('resize',()=>{if(stream&&cvReady&&recognitionReady&&!processing)detectFrame(els.video,els.video.videoWidth,els.video.videoHeight);else if(imageMode&&cvReady&&recognitionReady)detectFrame(els.image,els.image.naturalWidth,els.image.naturalHeight);});
  window.addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());});
  renderGallery();
})();
