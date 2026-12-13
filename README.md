# GreenSort — AI Waste Segregation

GreenSort identifies six waste categories from a live camera, video file, or image. It runs YOLO26s in your browser using ONNX Runtime Web with WebGPU acceleration and a WebAssembly fallback.

![GreenSort dashboard with camera controls, five sorting destinations, calibration, and the detection log](docs/greensort-dashboard.png)

## Run locally

Clone the repository and install the dependencies with Node.js and npm.

```bash
git clone https://github.com/BreakingMach/AI-Waste-segregation-assistant.git
cd AI-Waste-segregation-assistant
npm ci
npm run dev
```

Open the local URL printed by Vite. The browser downloads the 38 MB model on first use. Camera access requires localhost or HTTPS and browser permission.

## Count and review waste

1. Select **Live Camera** and start the camera, or choose **Video File** and upload a clip. Use **Image Test** to inspect a still image without changing session totals.
2. Position the virtual gate by dragging the line or opening **Calibration**. Choose the direction objects travel. The default is left to right at 65% of the frame width.
3. Check the bin counts and **Detection log**. A tracked item counts once when it crosses the gate in the selected direction. Organics and paper share Bin 1. Glass and other items go to the reject chute.
4. Use **Export CSV** to save the latest 500 events before selecting **Reset Session**. Totals and recent events persist in the browser across reloads.

Media is processed locally. The dashboard records sorting destinations and does not operate physical bins.

## Confidence thresholds and bin routing

Default per-class confidence thresholds are calibrated from the V1 F1-confidence curve and can be tuned live in the **Calibration** drawer:

| Class ID | Class Name | Default Threshold | Destination ID |
| :---: | :--- | :---: | :--- |
| `0` | `degradable_wet` | `0.32` | `BIN_1_DEGRADABLE` |
| `1` | `plastic` | `0.35` | `BIN_2_PLASTIC` |
| `2` | `metal` | `0.38` | `BIN_3_METAL` |
| `3` | `e_waste` | `0.35` | `BIN_4_EWASTE` |
| `4` | `paper_cardboard` | `0.38` | `BIN_1_DEGRADABLE` |
| `5` | `glass_other` | `0.45` | `REJECT_CHUTE` |

---

## How detection works

| Layer | Implementation | Details |
| :--- | :--- | :--- |
| **Inference Runtime** | `onnxruntime-web` | Streams `/models/best.onnx` (38.2 MB) with download progress; initializes **WebGPU** first with a 1-frame `Float32Array` warm-up inside `try/catch`, falling back cleanly to single-threaded **WASM** (`numThreads = 1`, zero COOP/COEP headers needed). |
| **Preprocessing** | Reusable `640×640` canvas + `Float32Array` | Standard YOLO letterboxing (`rgb(114, 114, 114)` pad) normalized to `[0, 1]` in NCHW RGB layout with explicit `.dispose()` on input/output `ort.Tensor` instances every frame. |
| **Detection Head** | YOLO26s NMS-Free (`[1, 300, 6]`) | Parses `[x1, y1, x2, y2, score, class_id]` directly without JavaScript NMS, filters via calibrated per-class thresholds, and un-letterboxes boxes back to source dimensions. |
| **Tracking & Gate** | Client-side IoU Tracker | Associates detections across frames (`IoU >= 0.35`, `maxAge = 20`, stale eviction at `100` frames), stabilizes class predictions via majority vote (`MIN_VOTES = 3`), and emits one-shot segregation events on virtual trigger line crossing (`Left -> Right` or `Right -> Left`). |
| **Persistence** | `localStorage` + CSV Export | Persists 5-bin totals and gate crossing logs locally with one-click RFC-4180 CSV export. |

---

## Dataset and deduplication

- **Merged Sources:** `viswaprakash1990/garbage-detection` + `axeldavid/e-waste-dataset-e-waste-hub` (`80-10-10` split).
- **Zero-Leakage Deduplication:** Exact SHA-256 file-content hashing prioritized in `test -> val -> train` order so zero duplicate images leak across evaluation splits, with training e-waste images capped (`EWASTE_TRAIN_CAP = 2000`) to keep class balance bounded.

---

## Held-out ONNX evaluation

Evaluated on the held-out ONNX test split (**1,254 images**, **3,925 instances**):

| Metric | Value |
| :--- | :---: |
| **mAP50** | `0.597` |
| **mAP50-95** | `0.453` |
| **Precision** | `0.685` |
| **Recall** | `0.567` |

### Calibration curve and confusion matrix

![ONNX Test F1-Confidence Curve](docs/test_onnx_BoxF1_curve.png)

![ONNX Test Normalized Confusion Matrix](docs/test_onnx_confusion_matrix_normalized.png)

---

## Production build

Build and preview the production bundle locally:

```bash
npm run build
npm run preview
```

---

## Deploy to Vercel

1. Import this GitHub repository into Vercel (Framework Preset: **Vite**, Output Directory: `dist`).
2. `vite-plugin-static-copy` automatically bundles `onnxruntime-web` `.wasm` and `.mjs` runtime files into `dist/ort/`.
3. `vercel.json` configures SPA fallback rewrites and `Cache-Control: public, max-age=31536000, immutable` on `/models/(.*)` and `/ort/(.*)` so `best.onnx` is cached by the browser across visits.
