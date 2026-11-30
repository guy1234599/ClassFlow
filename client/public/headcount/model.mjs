export const MODEL_PATH='/models/v8s-head-v1.onnx';
export const MODEL_BYTES=44572809;
export async function loadModel(path=MODEL_PATH, request=fetch){
  if(path!==MODEL_PATH)throw Error('Invalid model asset path.');
  const response=await request(path,{cache:'force-cache',credentials:'same-origin',redirect:'error'});
  if(!response.ok||response.headers.get('content-type')?.includes('text/html'))
    throw Error('Headcount model is unavailable. Contact the system administrator.');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==MODEL_BYTES)throw Error('Headcount model is incomplete or unexpected.');
  return bytes;
}
