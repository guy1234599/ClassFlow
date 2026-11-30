type Result = { model: string; width: number; height: number; confidence_threshold: number;
  estimated_count: number; boxes: {x1:number;y1:number;x2:number;y2:number;confidence:number}[]; note:string };

export async function browserHeadcount(image: File, confidence: number): Promise<Result> {
  const worker = new Worker('/headcount/worker.mjs', { type: 'module' });
  try {
    return await new Promise<Result>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Browser inference timed out.')), 120000);
      worker.onmessage = e => { clearTimeout(timer); if (e.data.error) reject(new Error(e.data.error)); else resolve(e.data.result); };
      worker.onerror = () => { clearTimeout(timer); reject(new Error('Browser inference worker could not start.')); };
      worker.postMessage({ image, confidence, modelUrl: '/models/v8s-head-v1.onnx' });
    });
  } finally { worker.terminate(); }
}
