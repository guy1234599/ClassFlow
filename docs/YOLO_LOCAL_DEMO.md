# ClassFlow — Local YOLO Headcount Demonstration

**Status:** Candidate feature on `feat/ex2-design-and-demo-candidate`; not a deployed service. The previous `v8s-head.pt` remains on the student's local computer. The Python API is intentionally restricted to localhost for a controlled classroom demonstration.

## What works by design

1. Lecturer selects a class session and uploads JPEG/PNG/WebP through React.
2. Vite's `/api/headcount` dev proxy routes the image to Python on `127.0.0.1:8000`.
3. Python loads the **same YOLOv8s head detection model** previously tested (`v8s-head.pt`) and performs CPU inference at `imgsz=1280`, confidence `0.25` by default, and `iou=0.7` (Ultralytics default for the earlier CLI trial).
4. API returns bounding boxes, confidence, image size and raw count; frontend overlays rectangles on the image.
5. Lecturer can correct the anonymous total and export a spreadsheet-compatible CSV with the estimated count and corrected count.

**Important:** This is **head detection, not face recognition**, and does not identify any student. Photo count is not an authoritative individual attendance record. The correction and image are **not stored** in Supabase. Any lecture recording, real student roster or private photo must be used only with authorization.

## 0. Preserve local work first (PowerShell)

Use **PowerShell** on your Windows PC:

```powershell
cd C:\Users\Guy\Projects\ClassFlow
git status -sb
git fetch origin
```

If the local project contains uncommitted changes or experiments, avoid switching branches in place. A separate worktree keeps them untouched:

```powershell
git worktree add ..\ClassFlow-yolo-demo origin/feat/ex2-design-and-demo-candidate
```

The rest of the instructions assume the worktree is `C:\Users\Guy\Projects\ClassFlow-yolo-demo`. If it already exists, use it instead of re-adding it. If you use a different directory, adapt the commands accordingly.

## 1. Verify the checkpoint and Python environment

Still in **PowerShell**:

```powershell
Test-Path 'C:\Users\Guy\Projects\ClassFlow\experiments\v8s-head.pt'
Test-Path 'C:\Users\Guy\Projects\ClassFlow\experiments\.venv\Scripts\python.exe'
```

Both should return `True`. If not, use the actual location of the model/venv from your earlier successful YOLO experiment.

## 2. Run mocked API tests and start the model service

Open a **first PowerShell terminal**:

```powershell
cd C:\Users\Guy\Projects\ClassFlow-yolo-demo
$py = 'C:\Users\Guy\Projects\ClassFlow\experiments\.venv\Scripts\python.exe'
& $py -m pip install -r .\server\requirements.txt
& $py -m pytest -q .\server\test_headcount_api.py
$env:CLASSFLOW_HEAD_MODEL_PATH = 'C:\Users\Guy\Projects\ClassFlow\experiments\v8s-head.pt'
& $py -m uvicorn server.headcount_api:app --host 127.0.0.1 --port 8000
```

Do **not** close this terminal. The service is local and does not need a paid inference API. It loads the checkpoint on the first prediction; startup only checks that the checkpoint exists.

In **Chrome or Edge**, open `http://127.0.0.1:8000/api/headcount/health`. Expected: `"model_available": true`.

## 3. Run the React app

Open a **second PowerShell terminal**:

```powershell
cd C:\Users\Guy\Projects\ClassFlow-yolo-demo
Copy-Item 'C:\Users\Guy\Projects\ClassFlow\client\.env.local' '.\client\.env.local'
cd .\client
npm.cmd ci
npm.cmd run build
npm.cmd run lint
npm.cmd run dev
```

If your Supabase settings are in a different file, copy the actual *local* `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` into this worktree's `client/.env.local`; **do not commit them**.

In **Chrome**, open the local Vite URL displayed by the terminal (normally `http://localhost:5173`). Sign in with a **lecturer test account**, select a class session and find the **AI classroom headcount — YOLOv8s** panel.

Upload the original class image from the earlier local experiment. Click **Count heads**. The page should display rectangles and a number. Use the correction field if necessary, then **Download headcount CSV**. Open it in Excel or Sheets to verify the values.

**Do not assume the count must be exactly 36:** the prior CLI trial produced 36 boxes for one specific image/model/environment. Verify the same image, weight and settings, and investigate any difference.

## 4. One-day acceptance checklist

- [ ] API health returns `model_available=true`.
- [ ] `pytest` API tests pass.
- [ ] `npm.cmd run build` and `npm.cmd run lint` pass.
- [ ] A real classroom photo returns visible, aligned head boxes.
- [ ] Raw count is displayed, editable lecturer count is separate.
- [ ] CSV opens with correct UTF-8 data in spreadsheet.
- [ ] Broken image, wrong type, >10 MB photo and unavailable server show clear errors.
- [ ] Student cannot reach lecturer panel through normal UI.
- [ ] User understands that **this local API is not secured for public deployment**; don't expose it to the Internet.
- [ ] Add a second image and record model count, manually reviewed TP/FP/FN and latency.

## Troubleshooting

- **Model missing (503):** Check the `Test-Path` result and `$env:CLASSFLOW_HEAD_MODEL_PATH` in the *same terminal* where the API starts.
- **Network error or 502:** Confirm the first terminal is running `uvicorn` on port 8000. Vite proxy only operates in `npm run dev` (not in a static production build).
- **Form appears but attendance/polls show relation errors:** The separate SQL migration `db/proposed_features.sql` has **not** been applied. Do not run it blindly; inspect it against the existing Supabase schema/RLS first.
- **Phone shows localhost failure:** `localhost` on phone is the phone. A LAN or HTTPS deployment is required, and photo API access needs server-side auth before any Internet exposure.
- **AGPL:** Ultralytics YOLOv8 software/model licenses require explicit review before distribution or production use. This branch does not commit the checkpoint.

## Engineering limitations

The API currently has no server-side Supabase authorization, rate limiting, persistent image storage or queue; it is deliberately **localhost-only** and is suitable for a supervised demo, **not production**. The CSV is downloaded to the lecturer browser, not an official stored attendance spreadsheet. Real rollout would need server authorization, HTTPS, consent, ownership-enforced queries, deployment infrastructure and proper AGPL compliance.