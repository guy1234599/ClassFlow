type Result = { model: string; width: number; height: number; confidence_threshold: number;
  estimated_count: number; boxes: {x1:number;y1:number;x2:number;y2:number;confidence:number}[]; note:string };

export async function browserHeadcount(image: File, confidence: number, model: File | null): Promise<Result> {
  if (model && (model.size > 100 * 1024 * 1024 || !model.name.toLowerCase().endsWith('.onnx')))
    throw new Error('Choose the original exported ONNX model (up to 100 MB).');
  const worker = new Worker('/headcount/worker.mjs', { type: 'module' });
  try {
    return await new Promise<Result>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Browser inference timed out.')), 120000);
      worker.onmessage = e => { clearTimeout(timer); if (e.data.error) reject(new Error(e.data.error)); else resolve(e.data.result); };
      worker.onerror = () => { clearTimeout(timer); reject(new Error('Browser inference worker could not start.')); };
      worker.postMessage({ image, confidence, model, modelUrl: String(import.meta.env.VITE_CLASSFLOW_ONNX_PATH ?? '') });
    });
  } finally { worker.terminate(); }
}
