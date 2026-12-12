# Running LEXI BLOOM (BLOOM READER + BLOOM SIMPLIFY)

Follow these verified steps from the repository root (`LEXI_BLOOM/`).

## 1. Python Virtual Environment & Backend Dependencies
```powershell
python -m venv .venv --system-site-packages
.\.venv\Scripts\python.exe -m pip install -r BACKEND/requirements.txt
.\.venv\Scripts\python.exe -m pip install -e . --no-build-isolation --no-deps
```

## 2. Frontend Dependencies
```powershell
cd FRONTEND
npm install
cd ..
```

## 3. Environment Configuration
Copy `.env.example` to `.env` and set real local values:
- `DATABASE_URL` (PostgreSQL connection string)
- `AUTH_SECRET_KEY` (long random signing secret, >= 32 chars)
- `AI_PROVIDER` (`openai`, `openai_compatible`, `gemini`, or `anthropic`)
- `AI_MODEL_DEFAULT` (e.g., `gpt-4o-mini`, `gemini-2.5-flash`, `claude-3-5-haiku-latest`)
- `AI_API_KEY` (server-side key)
- Optional `TESSERACT_CMD` / `TESSDATA_PREFIX` if Tesseract is not on `PATH`

## 4. PostgreSQL & Database Migrations
Start PostgreSQL and apply both migrations from the repository root:
```powershell
.\.venv\Scripts\alembic.exe -c DATABASE/alembic.ini upgrade head
```

## 5. External Tesseract OCR Setup
Install Tesseract OCR + English traineddata (`eng.traineddata`):
- **Windows:** `winget install UB-Mannheim.TesseractOCR` (add install dir to `PATH` or set `TESSERACT_CMD`)
- **Ubuntu/Debian:** `sudo apt-get install -y tesseract-ocr tesseract-ocr-eng`
- **macOS:** `brew install tesseract`

## 6. Start Backend & Frontend
Terminal 1 (FastAPI backend on port `8000`):
```powershell
.\.venv\Scripts\uvicorn.exe BACKEND.app.main:app --reload --port 8000
```

Terminal 2 (Vite frontend on port `5173`, proxying `/api` -> `http://localhost:8000`):
```powershell
cd FRONTEND
npm run dev
```

Access:
- Web app: `http://localhost:5173` (register/sign in -> `/reader` for **BLOOM READER**, `/simplify` for **BLOOM SIMPLIFY**)
- OpenAPI docs: `http://localhost:8000/api/v1/docs`

## 7. Run Tests & Production Build
Backend & cross-feature integration tests:
```powershell
.\.venv\Scripts\python.exe -m pytest BLOOM_READER/backend/tests BLOOM_SIMPLIFY/backend/tests TESTING/integration -v
```

Frontend typecheck, tests, and production build:
```powershell
cd FRONTEND
npm run typecheck
npm test
npm run build
```
