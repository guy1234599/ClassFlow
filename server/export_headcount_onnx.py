"""Export the exact local checkpoint; no model download or substitution."""
import argparse
from pathlib import Path
from ultralytics import YOLO
p=argparse.ArgumentParser()
p.add_argument("checkpoint",type=Path)
args=p.parse_args()
if not args.checkpoint.is_file(): p.error("Original checkpoint missing")
model=YOLO(str(args.checkpoint.resolve()))
if model.task!="detect" or len(model.names)!=1: p.error("Expected original one-class head detector")
print(model.export(format="onnx",imgsz=1280,dynamic=True,simplify=False,opset=17,half=False,nms=False,device="cpu"))
