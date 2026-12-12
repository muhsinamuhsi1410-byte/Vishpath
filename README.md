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
- **Verified Hospital Directory (`/hospitals` & `/hospitals/:hospitalId`)**: Covers all 28 Indian States and 8 Union Territories with strict source/coordinate validation and 4-state antivenom stock verification (`Available`, `Unavailable`, `Unknown`, `Verification expired` >24h).
- **Real OpenStreetMap & Leaflet Mapping (`/map`)**: Plots verified hospital coordinates only and queries public OSRM routing with transparent OpenStreetMap Directions fallback.
- **Staff & Official Registry Portal (`/staff`)**: Clearly labelled local prototype interface for importing official hospital JSON/CSV directories, registering verified facilities, and confirming antivenom stock.

## Server Configuration

Set `GEMINI_API_KEY` in server environment variables (or AI Studio Secrets) to enable `POST /api/identify-snake`. Never expose API keys in frontend code.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Run `npm run lint` to type-check and `npm run build` to create a production build.
