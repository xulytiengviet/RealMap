const get = id => document.getElementById(id);
const video = document.querySelector("video");
const canvas = document.querySelector("canvas");
const segment = get("segment");
const yaw = get("yaw");
const zoom = get("zoom");
const hints = {
  drive: "Đoạn 105–120 giây. Theo dõi xe và đường dẫn màu xanh trong bản dựng của viewer gốc.",
  pair: "Bên trái là ảnh dựng hình học. Bên phải là cùng khung hình sau bước phục hồi bằng Difix-ref.",
  cloud: "Giây 112. Kéo để xoay quanh đám mây điểm, cuộn để thu phóng. Các khoảng trống xuất hiện ở nơi ba góc nhìn thiếu dữ liệu."
};
let mode;
let draw;
let pitch = 0;
function selectMode(next) {
  mode = next;
  video.pause();
  video.hidden = next === "cloud";
  canvas.hidden = next !== "cloud";
  get("orbit").hidden = canvas.hidden;
  get("segments").hidden = next !== "pair";
  get("hint").textContent = hints[next];
  document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === next));
  if (next === "cloud") {
    try {
      draw ??= makeRenderer();
      draw();
    } catch (err) {
      get("hint").textContent = "Trình duyệt chưa mở được WebGL. Bạn vẫn có thể xem hai chế độ video.";
      console.error(err);
    }
  } else {
    video.poster = next === "drive" ? "../viewer/report-night/stills/112-generative.jpg" : "";
    const path = next === "drive" ? "../viewer/screenshots/photo/sky-fix/run-demo-105-120.mp4" :
      "../pipeline/genfill/report-clip/clip-" + segment.value + "-side-by-side.mp4";
    video.src = typeof replaySource === "function" ? replaySource(path) : path;
  }
}
function makeRenderer() {
  const gl = canvas.getContext("webgl", {alpha:false});
  if (!gl) throw Error("WebGL unavailable");
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  attach(gl.VERTEX_SHADER,`
    attribute vec3 pos, rgb;
    uniform float angle, tilt, distance, aspect, pixel;
    varying vec3 color;
    void main(){
      vec3 p=pos-vec3(0.,0.,16.);
      float side=cos(angle)*p.x-sin(angle)*p.z;
      float forward=sin(angle)*p.x+cos(angle)*p.z;
      float up=cos(tilt)*p.y-sin(tilt)*forward;
      float z=sin(tilt)*p.y+cos(tilt)*forward+distance;
      gl_Position=vec4(2.1445*side/aspect,2.1445*up,1.002*z-.4,z);
      gl_PointSize=clamp(pixel*pos.z/max(.2,z),1.,16.);
      color=rgb;
    }`);
  attach(gl.FRAGMENT_SHADER,"precision mediump float; varying vec3 color; void main(){gl_FragColor=vec4(color,1.);}");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const packed = atob(sample);
  const vertices = [];
  const focal = 125/Math.tan(25*Math.PI/180);
  for (let i=0; i<packed.length; i+=4) {
    const depthIndex=packed.charCodeAt(i+3);
    if (depthIndex===255) continue;
    const z=4*Math.pow(150/4, depthIndex/119);
    const index=i/4;
    vertices.push(((index%400)-199.5)*z/focal,(124.5-Math.floor(index/400))*z/focal,z,
      packed.charCodeAt(i)/255,packed.charCodeAt(i+1)/255,packed.charCodeAt(i+2)/255);
  }
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(const [name,offset] of [["pos",0],["rgb",12]]) {
    const location=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,3,gl.FLOAT,false,24,offset);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.055,.084,.095,1);
  return function render(){
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio));
    canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const uniforms={angle:yaw.value*Math.PI/180,tilt:pitch*Math.PI/180,distance:Number(zoom.value),aspect:canvas.width/canvas.height,pixel:1.6*canvas.height/250};
    for(const [key,value] of Object.entries(uniforms)) gl.uniform1f(gl.getUniformLocation(program,key),value);
    gl.drawArrays(gl.POINTS,0,vertices.length/6);
  };
}
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));
segment.onchange=()=>selectMode("pair");
video.onerror=()=>{if(mode!=="cloud") get("hint").textContent="Không tải được video. Kiểm tra tệp MP4 và bộ giải mã H.264 của trình duyệt.";};
yaw.oninput=zoom.oninput=()=>draw?.();
get("reset").onclick=()=>{yaw.value=0;zoom.value=16;pitch=0;draw?.();};
let pointer;
canvas.onpointerdown=e=>{pointer=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{
  if(!pointer) return;
  yaw.value=Number(yaw.value)+(e.clientX-pointer[0])*.35;
  pitch=Math.max(-25,Math.min(25,pitch+(e.clientY-pointer[1])*.2));
  pointer=[e.clientX,e.clientY];draw?.();
};
canvas.onlostpointercapture=()=>{pointer=null;};
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom.value=Number(zoom.value)+Math.sign(e.deltaY);draw?.();},{passive:false});
window.addEventListener("resize",()=>{if(mode==="cloud") draw?.();});
selectMode("drive");
