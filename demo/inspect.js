// Inspect one native ingest table and its matching camera clip without uploading either.
function clipRows(rows, clip) {
  if (!Array.isArray(rows)) throw Error("Bảng JSON cần là mảng khung hình do ingest xuất.");
  const result = rows.filter(r => r && r.clip === clip && Number.isFinite(r.pts) && Number.isFinite(r.t))
    .sort((a,b) => a.pts-b.pts);
  if (!result.length) throw Error("Không tìm thấy khung hình có PTS và thời gian hành trình cho đoạn phim này.");
  return result;
}

function nearestRow(rows, pts) {
  let low = 0, high = rows.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (rows[middle].pts < pts) low = middle + 1;
    else high = middle;
  }
  const before = rows[Math.max(0, low-1)];
  const after = rows[Math.min(low, rows.length-1)];
  return pts-before.pts <= after.pts-pts ? before : after;
}

function bindInspection() {
  const files = document.getElementById("trip-files");
  const tablesInput = document.getElementById("trip-tables");
  const choose = document.getElementById("trip-camera");
  const player = document.getElementById("trip-video");
  const status = document.getElementById("trip-status");
  const fields = document.getElementById("trip-fields");
  const track = document.getElementById("trip-track");
  let pairs = [], frames = [], generation = 0, url, callback, tolerance = 0;
  function drawTrack() {
    const ctx = track.getContext("2d");
    ctx.clearRect(0,0,track.width,track.height);
    const points = frames.filter(r => Number.isFinite(r.ego_x) && Number.isFinite(r.ego_y));
    track.hidden = !points.length;
    if (!points.length) return;
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for (const p of points) {
      left=Math.min(left,p.ego_x); right=Math.max(right,p.ego_x);
      bottom=Math.min(bottom,p.ego_y); top=Math.max(top,p.ego_y);
    }
    const scale=Math.min((track.width-20)/Math.max(1,right-left),(track.height-20)/Math.max(1,top-bottom));
    ctx.strokeStyle="#89e4c3";ctx.lineWidth=2;ctx.beginPath();
    for(const p of points) ctx.lineTo(10+(p.ego_x-left)*scale,10+(top-p.ego_y)*scale);
    ctx.stroke();
  }
  function display(time) {
    if (!frames.length) return;
    const r = nearestRow(frames,time);
    if(Math.abs(r.pts-time)>tolerance) {
      fields.textContent="Khung hình này thiếu mẫu telemetry tương ứng.";
      return;
    }
    const val=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):"—";
    fields.textContent=[
      "Hành trình "+val(r.t,3)+" s",
      "Tốc độ "+val(Number.isFinite(r.speed)?r.speed*3.6:null)+" km/h",
      "Hướng "+val(r.heading)+"°",
      "Góc lái "+val(r.steer)+"°",
      "GPS "+val(r.lat,6)+", "+val(r.lon,6)
    ].join("  ·  ");
  }
  function clear() {
    generation++;
    frames=[];
    if(callback!=null && player.cancelVideoFrameCallback) player.cancelVideoFrameCallback(callback);
    callback=null;
    player.pause(); player.removeAttribute("src"); player.load();
    if(url) URL.revokeObjectURL(url);
    url=null; fields.textContent=""; track.hidden=true;player.hidden=true;
  }
  async function openPair() {
    clear();
    const id=generation, pair=pairs[Number(choose.value)];
    if(!pair) return;
    status.textContent="Đang đọc bảng telemetry…";
    try {
      const rows=clipRows(JSON.parse(await pair.table.text()),pair.clip);
      if(id!==generation) return;
      frames=rows;
      const gaps=rows.slice(1).map((r,i)=>r.pts-rows[i].pts).filter(v=>v>0).sort((a,b)=>a-b);
      tolerance=Math.min(.08, (gaps[Math.floor(gaps.length/2)] || 1/36)*.6);
      status.textContent=rows.length+" mẫu · "+pair.camera+" · "+pair.clip;
      drawTrack();
      url=URL.createObjectURL(pair.video); player.hidden=false; player.src=url;
      const refresh=(_,meta)=>{
        if(id!==generation) return;
        display(meta.mediaTime);
        callback=player.requestVideoFrameCallback(refresh);
      };
      if(player.requestVideoFrameCallback) callback=player.requestVideoFrameCallback(refresh);
    } catch(e) {if(id===generation) status.textContent=e.message;}
  }
  player.onloadeddata=player.onseeked=()=>display(player.currentTime);
  player.ontimeupdate=()=>{if(!player.requestVideoFrameCallback) display(player.currentTime);};
  player.onerror=()=>{if(url) status.textContent="Trình duyệt không giải mã được video đã chọn.";};
  files.onchange=tablesInput.onchange=()=>{
    clear(); pairs=[]; choose.replaceChildren();
    const selected=[...files.files,...tablesInput.files];
    const cams=["front","back","left_pillar","right_pillar","left_repeater","right_repeater"];
    const notes=[];
    for(const camera of cams) {
      const tables=selected.filter(f=>f.name===camera+".json");
      const videos=selected.filter(f=>f.name.endsWith("-"+camera+".mp4"));
      if(tables.length!==1 || !videos.length){notes.push(camera);continue;}
      for(const video of videos) {
        const clip=video.name.slice(0,-(camera.length+5));
        choose.add(new Option(clip+" · "+camera,String(pairs.length)));
        pairs.push({camera,clip,video,table:tables[0]});
      }
    }
    document.getElementById("trip-coverage").textContent=(6-notes.length)+"/6 camera có cặp tệp"+(notes.length?". Thiếu cặp duy nhất cho "+notes.join(", "):".");
    choose.disabled=!pairs.length;
    if(pairs.length) openPair();
    else status.textContent="Chọn MP4 cùng bảng JSON tương ứng.";
  };
  choose.onchange=openPair;
}
if(typeof document!=="undefined") bindInspection();
if(typeof module!=="undefined") module.exports={clipRows,nearestRow};
