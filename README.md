# VishPath – Snakebite Emergency Response & Antivenom Routing System

VishPath is a mobile-first, **real-data-only** snakebite emergency response, AI visual snake awareness, and antivenom routing web application supporting all **28 Indian States and 8 Union Territories**.

> **Strict Real-Data-Only Policy:** VishPath contains **zero** fictional, sample, or placeholder hospital records, phone numbers, addresses, coordinates, or simulated antivenom stock entries. No live government healthcare directory API or live hospital inventory feed is currently connected; only source-verified records imported from official datasets or registered by authorised staff are displayed.

## Key Capabilities

- **Streamlined Emergency-First Home (`/`)**: Focuses immediately on three core actions — **Emergency Help**, **Find Nearby Hospitals**, and **Identify a Snake** — with a prominent non-delay emergency warning.
- **Emergency Help (`/emergency`)**: Direct `108` / `112` / `104` emergency call buttons, hospital finder access, and snakebite first-aid Do / Do Not guidance.
- **Real AI-Powered Snake Image Identification (`/identify`)**:
  - Rear camera capture (`getUserMedia` + mobile camera fallback) and JPEG/PNG/WebP image upload (up to 8 MB).
  - Server-side Express API endpoint (`POST /api/identify-snake`) powered by the `@google/genai` SDK using `gemini-4-hydrogen`.
  - Evaluates Indian snake species (including awareness of the Indian Big Four as well as other Indian species) and returns structured non-diagnostic JSON (`POSSIBLE_MATCH`, `UNCERTAIN`, `UNKNOWN`, `NOT_A_SNAKE`) without fabricated confidence percentages.
  - Processes images strictly in memory (no permanent photo storage) and keeps `GEMINI_API_KEY` strictly on the server.
- **India-Wide Official Hospital Directory (`/hospitals` & `/hospitals/:hospitalId`)**:
  - Supports all 28 Indian States and 8 Union Territories with State, District, City, Emergency Department, Verification Level, and Antivenom Stock filters.
  - Server-side connectors for **ABDM Health Facility Registry (HFR)** (`POST /api/directory/sync/abdm-hfr`) and **data.gov.in National Hospital Directory** (`POST /api/directory/sync/data-gov`), plus honest status reporting (`GET /api/directory/status`).
  - Server-validated official CSV/JSON importer (`POST /api/directory/validate-import`) that auto-detects **ABDM HFR JSON**, **data.gov.in National Hospital Directory CSV/JSON**, and **State Health Department** formats, canonicalises Indian State/UT names, validates India coordinates and contacts, and prevents duplicates by official Facility ID and composite location key.
  - Clearly distinguishes **Officially Registered Facilities** (`REGISTERED_ONLY`) from **Independently Verified Emergency Services** (`INDEPENDENTLY_VERIFIED`), and keeps hospital directory records strictly separate from live antivenom stock (`Unknown` by default until confirmed by authorised staff).
- **Real OpenStreetMap & Leaflet Mapping (`/map`)**: Plots verified hospital coordinates only and queries public OSRM routing with transparent OpenStreetMap Directions fallback.
- **Staff & Official Registry Portal (`/staff`)**: Clearly labelled local prototype interface for checking ABDM HFR / data.gov.in connector status, importing official CSV/JSON directories, registering verified facilities, and confirming antivenom stock.

## Server Configuration

All API credentials are kept strictly on the server (never exposed in frontend code or responses). See `.env.example`:

- `GEMINI_API_KEY`: Required for `POST /api/identify-snake`.
- `ABDM_CLIENT_ID`, `ABDM_CLIENT_SECRET`, `ABDM_ENV` (`sandbox` or `production`): Required after NHA ABDM M4 HFR access approval to enable live `POST /api/directory/sync/abdm-hfr`.
- `DATA_GOV_IN_API_KEY`, `DATA_GOV_IN_RESOURCE_ID`: Required from data.gov.in to enable live `POST /api/directory/sync/data-gov`.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Run `npm run lint` to type-check and `npm run build` to create a production build.
