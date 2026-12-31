# GreenSort - AI Waste Segregation

GreenSort identifies six waste categories from a live camera, video file, or image. It runs YOLO26s in your browser using ONNX Runtime Web with WebGPU acceleration and a WebAssembly fallback.

## Live demo

**[Launch GreenSort on Render](https://greensort-svlh.onrender.com/)**

The first visit downloads the model and browser inference runtime. No server-side inference or API key is required. The live deployment supports camera, video and image inputs; camera access requires browser permission. The header reports model load progress, the active inference backend and, while processing media, inference latency and FPS where available.

## Screenshots

### Camera-mode dashboard

![GreenSort's sunlit pixel-forest dashboard with camera controls, sorting bins, and detection log](docs/greensort-dashboard-live.jpg)

### Image test and bin routing

![GreenSort detecting a plastic bottle and routing it to Bin 2 in image-test mode](docs/greensort-image-test.jpg)

*Selected live-site example using default thresholds and WebAssembly: one plastic bottle detected and assigned to Bin 2. The box and confidence are actual model output, not an accuracy benchmark. Image test does not change the session log. Sample photo (resized): [Echendu Tracy, Wikimedia Commons (CC0)](https://commons.wikimedia.org/wiki/File:Empty_Plastic_Bottle.jpg).*

## Run locally

Clone the repository and install the dependencies with Node.js and npm.

```bash
git clone https://github.com/BreakingMach/GreenSort.git
cd GreenSort
npm ci
npm run dev
```

Open the local URL printed by Vite. The browser downloads the 38 MB model on first use. Camera access requires localhost or HTTPS and browser permission.

## Count and review waste

1. Select **Live Camera** and start the camera, or choose **Video File** and upload a clip. Use **Image Test** to inspect a still image without changing session totals. Uploaded images and videos remain selected when switching modes; switching away from the camera stops its stream.
2. Position the virtual gate by dragging the line or opening **Calibration**. Choose the direction objects travel. The default is left to right at 65% of the frame width.
3. Once the model loads, move a detectable item (such as a plastic bottle) across the gate in the selected direction, or play a clip that shows a crossing. A stabilized track can generate one event in the **Detection log** and update its assigned bin. Organics and paper share Bin 1. Glass and other items go to the reject chute. Video playback loops; pause or clear the clip after the desired pass. Replaying or seeking, or losing and reacquiring a track, can count an item again.
4. In **Image Test**, the bin counts and detection table reflect the current image only. Adjust the confidence sliders to re-filter the image's detections without running inference again; the saved session log stays unchanged.
5. Use **Export CSV** to save the latest 500 gate-crossing events before selecting **Reset Session**. Session totals and recent events persist in the browser across reloads.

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
| **Inference Runtime** | `onnxruntime-web` | Streams `/models/best.onnx` (38.2 MB) with download progress; tries **WebGPU** when available and warms up the session with a dummy `Float32Array` input, falling back to single-threaded **WASM** (`numThreads = 1`, no COOP/COEP headers needed). On browsers without WebGPU, WASM uses the worker proxy when supported to keep inference off the UI thread. |
| **Preprocessing** | Reusable `640×640` canvas + `Float32Array` | Standard YOLO letterboxing (`rgb(114, 114, 114)` pad) normalized to `[0, 1]` in NCHW RGB layout with explicit `.dispose()` on input/output `ort.Tensor` instances every frame. |
| **Detection Head** | YOLO26s NMS-Free (`[1, 300, 6]`) | Parses `[x1, y1, x2, y2, score, class_id]` directly without JavaScript NMS, filters via calibrated per-class thresholds, and un-letterboxes boxes back to source dimensions. |
| **Tracking & Gate** | Client-side IoU Tracker | Associates detections across frames (`IoU >= 0.35`, `maxAge = 20`, stale eviction at `100` frames), stabilizes class predictions via majority vote (`MIN_VOTES = 3`), and emits one segregation event per stabilized track on virtual trigger line crossing (`Left -> Right` or `Right -> Left`). |
| **Persistence** | `localStorage` + CSV Export | Persists 5-bin totals and gate crossing logs locally with one-click RFC-4180 CSV export. |

---

## Dataset and deduplication

- **Two-source dataset:** `viswaprakash1990/garbage-detection` and `axeldavid/e-waste-dataset-e-waste-hub` were combined using an 80/10/10 train/validation/test split.
- **Exact-image deduplication:** SHA-256 hashes identify byte-identical images across splits, with priority given to test, then validation, then train. This check does not detect near-duplicates. The training split caps e-waste images at 2,000.
- **V2 dataset preparation:** The [Kaggle merge notebook](https://www.kaggle.com/code/breakingmach/waste-segregation-merge-v2) covers a separate three-dataset merge. The ONNX results below are not presented as V2 results.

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

## Deploy to Render

1. Create a **Static Site** in Render connected to this repository's `main` branch.
2. Leave Root Directory empty; set Build Command to `npm ci --include=dev && npm run build` and Publish Directory to `dist`.
3. Set the environment variable `SKIP_INSTALL_DEPS=true` so the locked install is handled by the build command. Vite copies the model and ONNX runtime assets into the production output.
4. Deploy and open the HTTPS URL. Updates to the connected branch trigger a new build.

## Deploy to Vercel (alternative)

1. Import this GitHub repository into Vercel (Framework Preset: **Vite**, Output Directory: `dist`).
2. `vite-plugin-static-copy` automatically bundles `onnxruntime-web` `.wasm` and `.mjs` runtime files into `dist/ort/`.
3. `vercel.json` configures SPA fallback rewrites and `Cache-Control: public, max-age=31536000, immutable` on `/models/(.*)` and `/ort/(.*)` so `best.onnx` is cached by the browser across visits.
