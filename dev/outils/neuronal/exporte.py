"""Modèle → ONNX, puis 8 bits. usage : exporte.py dossier S"""
import sys, torch, numpy as np, os; from modele import *; from commun import ICI
d, T = sys.argv[1:3]; m = Modele(**TAILLES[T]); p = f'{ICI}/{d}/reprise.pt'
if os.path.exists(p): m.load_state_dict(torch.load(p, map_location='cpu', weights_only=False)['m'])
m.eval(); B, L = 2, 32; e = (torch.randint(0, 16000, (B, L, 6)), torch.zeros(B, L, 32), torch.zeros(B, L, dtype=torch.long), torch.ones(B, L, dtype=torch.bool))
o = f'{ICI}/{d}/modele.onnx'; torch.onnx.export(m, e, o, input_names=['morceaux', 'traits', 'maj', 'plein'], output_names=['notes'], dynamic_axes={k: {0: 'b', 1: 'l'} for k in ('morceaux', 'traits', 'maj', 'plein', 'notes')}, opset_version=17, dynamo=False)
from onnxruntime.quantization import quantize_dynamic, QuantType
quantize_dynamic(o, o.replace('.onnx', '-8.onnx'), weight_type=QuantType.QInt8, per_channel=True, op_types_to_quantize=['MatMul', 'Gemm', 'Gather'])
import onnxruntime as ort; x = {k: v.numpy() for k, v in zip(('morceaux', 'traits', 'maj', 'plein'), e)}; a = m(*e).detach().numpy(); b = ort.InferenceSession(o).run(None, x)[0]; c = ort.InferenceSession(o.replace('.onnx', '-8.onnx')).run(None, x)[0]
print('écart ONNX', abs(a - b).max().round(5), '; écart 8 bits', abs(a - c).max().round(3), ';', os.path.getsize(o) / 1e6, '→', os.path.getsize(o.replace('.onnx', '-8.onnx')) / 1e6, 'Mo')
