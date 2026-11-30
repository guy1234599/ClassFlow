import { geometry, decode } from './math.mjs';
self.onmessage=async ({data:{image,confidence,model,modelUrl}})=>{
  let bitmap,session;
  try{
    if(!model && !modelUrl) throw Error('Select the original exported v8s-head.onnx model first.');
    if(!model && (!modelUrl.startsWith('/') || modelUrl.startsWith('//') || modelUrl.includes('\\') || new URL(modelUrl,self.location.origin).origin!==self.location.origin))
      throw Error('Model asset must be hosted on the same origin.');
    const ort=await import('/ort/ort.wasm.min.mjs');
    ort.env.wasm.wasmPaths='/ort/';
    ort.env.wasm.numThreads=1;
    bitmap=await createImageBitmap(image,{imageOrientation:'from-image'});
    const g=geometry(bitmap.width,bitmap.height);
    const canvas=new OffscreenCanvas(g.inputW,g.inputH), ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='rgb(114,114,114)'; ctx.fillRect(0,0,g.inputW,g.inputH);
    ctx.imageSmoothingQuality='low'; ctx.drawImage(bitmap,g.left,g.top,g.w,g.h);
    const rgba=ctx.getImageData(0,0,g.inputW,g.inputH).data, n=g.inputW*g.inputH, chw=new Float32Array(n*3);
    for(let i=0;i<n;i++){chw[i]=rgba[i*4]/255;chw[n+i]=rgba[i*4+1]/255;chw[2*n+i]=rgba[i*4+2]/255;}
    session=await ort.InferenceSession.create(model?await model.arrayBuffer():modelUrl,{executionProviders:['wasm']});
    if(session.inputNames.length!==1||session.outputNames.length!==1)throw Error('Expected original single-output YOLO export.');
    const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',chw,[1,3,g.inputH,g.inputW])});
    const t=out[session.outputNames[0]], boxes=decode(t.data,t.dims,g,confidence);
    self.postMessage({result:{model:'YOLOv8s Head Detection (ONNX)',width:g.width,height:g.height,confidence_threshold:confidence,estimated_count:boxes.length,boxes,note:'Anonymous browser inference; manual review required.'}});
  }catch(e){self.postMessage({error:e instanceof Error?e.message:'Browser detection failed.'});}
  finally{bitmap?.close();await session?.release();}
};
