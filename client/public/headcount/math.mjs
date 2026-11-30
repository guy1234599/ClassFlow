export function geometry(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 20_000_000)
    throw Error('Image exceeds 20 million pixels or is invalid.');
  const scale = Math.min(1280 / width, 1280 / height);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  // Ultralytics single-image rectangular letterbox, stride 32.
  const inputW = Math.ceil(w / 32) * 32, inputH = Math.ceil(h / 32) * 32;
  return { scale, w, h, inputW, inputH, left: Math.floor((inputW-w)/2), top: Math.floor((inputH-h)/2), width, height };
}
function iou(a,b) {
  const overlap=Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1))*Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1));
  const total=(a.x2-a.x1)*(a.y2-a.y1)+(b.x2-b.x1)*(b.y2-b.y1)-overlap;
  return total>0 ? overlap/total : 0;
}
export function decode(data, dims, g, threshold) {
  if (!Number.isFinite(threshold) || threshold < .05 || threshold > .95) throw Error('Invalid confidence threshold.');
  if (dims.length !== 3 || dims[0] !== 1 || (dims[1] !== 5 && dims[2] !== 5))
    throw Error('Unexpected model output: expected one-class raw YOLOv8 detect tensor.');
  const transposed=dims[1]===5, n=transposed?dims[2]:dims[1];
  if (!Number.isInteger(n) || n<1 || n>100000 || data.length!==5*n) throw Error('Invalid prediction tensor.');
  const at=(i,j)=>data[transposed?j*n+i:i*5+j], candidates=[];
  for(let i=0;i<n;i++){
    const [x,y,w,h,confidence]=[0,1,2,3,4].map(j=>at(i,j));
    if(![x,y,w,h,confidence].every(Number.isFinite)||confidence<=threshold||confidence>1||w<=0||h<=0) continue;
    candidates.push({x1:x-w/2,y1:y-h/2,x2:x+w/2,y2:y+h/2,confidence});
  }
  candidates.sort((a,b)=>b.confidence-a.confidence);
  const kept=[];
  for(const b of candidates.slice(0,30000)){
    if(kept.every(a=>iou(a,b)<=.7)) kept.push(b);
    if(kept.length===300)break;
  }
  const clamp=(x,max)=>Math.min(max,Math.max(0,x));
  return kept.map(b=>({x1:clamp((b.x1-g.left)/g.scale,g.width),y1:clamp((b.y1-g.top)/g.scale,g.height),
    x2:clamp((b.x2-g.left)/g.scale,g.width),y2:clamp((b.y2-g.top)/g.scale,g.height),confidence:b.confidence}));
}
