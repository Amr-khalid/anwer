# Khadamat (خدمات) — Real-Time Emergency & Field Assistance Platform

Khadamat is a full-stack, bilingual (**Arabic RTL / English LTR**) hyper-local emergency and on-demand field assistance platform built with **React Native (Expo)** for Web and Mobile alongside a **Node.js + Express + MongoDB Atlas** backend.

It connects requesters facing urgent roadside, home infrastructure, physical assistance, or critical delivery needs with nearby responders through an interactive OpenStreetMap/Leaflet radar, live OSRM route calculation, competitive bidding, real-time messaging, voice-note recording with AI transcription, and PIN-verified mission execution.

---
## Table of Contents

1. [Platform Highlights](#platform-highlights)
2. [Service Catalog](#service-catalog)
3. [Interactive Map, GPS & Reverse Geocoding](#interactive-map-gps--reverse-geocoding)
4. [Voice Notes, Waveform & Whisper AI Transcription](#voice-notes-waveform--whisper-ai-transcription)
5. [Real-Time Bidding, Acceptance & Security PIN](#real-time-bidding-acceptance--security-pin)
6. [Messaging, SSE Notifications & Safety Guardrails](#messaging-sse-notifications--safety-guardrails)
7. [Request Ownership & Visibility Controls](#request-ownership--visibility-controls)
8. [Localization (AR/EN) & Theme Architecture](#localization-aren--theme-architecture)
9. [Engineering Governance Rules](#engineering-governance-rules)
10. [Tech Stack](#tech-stack)
11. [Repository Structure](#repository-structure)
12. [Screens & Shared UI Components](#screens--shared-ui-components)
13. [Local Development Setup](#local-development-setup)
14. [Environment Variables](#environment-variables)
15. [REST API Reference](#rest-api-reference)
16. [Vercel Backend Deployment](#vercel-backend-deployment)
17. [Verification & Troubleshooting](#verification--troubleshooting)
18. [Security & Contributing](#security--contributing)

---

## Platform Highlights

- **Bilingual Full-Stack Architecture**: Unified localization dictionary in `src/locales/strings.js` supporting instant Arabic (`RTL`) and English (`LTR`) switching.
- **Zero-Key Interactive Mapping**: Powered by OpenStreetMap / Humanitarian tiles, Leaflet, and Project OSRM routing inside `RealMapView`.
- **On-Device & Cloud AI Voice Transcription**: Records WebM/Opus voice notes, visualizes live frequency bars in `VoiceWaveform`, and extracts speech directly using in-browser Whisper AI (`Xenova/whisper-base`) or optional server-side Groq/OpenAI/Gemini keys.
- **Resilient Backend with Mock Fallback**: Express + Mongoose API seamlessly degrades to an in-memory mock store (`server/lib/mockStore.js`) if MongoDB is temporarily unreachable during local testing.

---
## Service Catalog

All screens, filters, request forms, and custom SVG icons share a single source of truth in `src/constants/serviceCatalog.js`:

| Main Category ID | Backend Mapping | Included Sub-Services |
| :--- | :--- | :--- |
| `roadside_emergencies` | `car_repair` | `battery_jump_start`, `emergency_tire_swap`, `emergency_fuel_run`, `vehicle_extraction`, `mobile_road_mechanic`, `flatbed_towing` |
| `home_disaster_control` | `maintenance` | `pipe_burst_leak_stop`, `panel_short_circuit`, `lpg_gas_cylinder_swap` |
| `physical_assistance` | `moving` | `stair_mobility_assist`, `heavy_freight_hauling`, `one_hour_muscle_helper` |
| `critical_logistics` | `delivery` | `midnight_pharmacy_run`, `urgent_key_doc_dispatch` |

Custom mode-reactive vector icons for each category live in `src/components/common/ServiceCatalogIcons.js`.

---
## Interactive Map, GPS & Reverse Geocoding

The mapping layer (`src/components/common/RealMapView.js` and `src/screens/MapScreen.js`) renders a watermark-free Leaflet map inside a Web iframe / Native WebView bridge synchronized via `postMessage`:

- **Theme-Synced Tiles & Markers**: Switches cleanly between Light and Dark palettes using CSS custom properties without reloading the map viewport.
- **Real-Time OSRM Routing**: Computes road distance, ETA, and polyline geometry between the responder and the requester location.
- **Compass Arrow Location Picker**: While creating a request in `CreateRequestModal`, the map automatically tracks live GPS coordinates, keeps the user marker anchored on their real position, rotates a directional navigation arrow toward their GPS position while panning, and snaps smoothly back to their coordinates on tap.
- **Multi-Provider Reverse Geocoding**: `src/services/geocodingService.js` resolves street-level Arabic/English addresses from the map pointer using a CORS-safe cascade (**Photon OpenStreetMap** -> **ArcGIS World Geocode** -> **BigDataCloud** -> local curated landmarks).

---
## Voice Notes, Waveform & Whisper AI Transcription

Multimedia voice support spans `src/utils/audioPlayer.js`, `src/utils/whisperClient.js`, `src/utils/mediaUtils.js`, and `src/components/common/VoiceWaveform.js`:

- **Reliable Browser Playback**: Resolves WebM/Opus `Infinity` durations via `AudioContext.decodeAudioData`, provides 45ms progress ticks, smooth pause/resume, seek scrubbing, and live `AnalyserNode` frequency bands during both recording and playback.
- **Directional RTL/LTR Waveform**: Correctly aligns progress fill and touch seeking in both Arabic and English layouts.
- **Strictly Isolated Voice-to-Text**: Extracts spoken text strictly from the voice note itself (never substituting request descriptions or canned category templates).
- **Hybrid AI Pipeline**:
  1. Live `Web SpeechRecognition` with interim flushing on stop (`stopAndFlush`).
  2. Optional server endpoint `POST /api/requests/transcribe` supporting `GROQ_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`.
  3. Client-side **Whisper AI (`Xenova/whisper-base` quantized ONNX)** running inside an isolated browser Web Worker (`src/utils/whisperClient.js`) on 16kHz mono PCM decoded via Web Audio API, requiring zero external API keys.

---
## Real-Time Bidding, Acceptance & Security PIN

1. **Publish Request (`CreateRequestModal`)**: Three-step workflow covering category/sub-service, title, description/voice note, compressed photo uploads, interactive GPS map pin, budget range, and contact phone.
2. **Browse & Bid (`MapScreen`, `HomeScreen`, `RadarOffersScreen`)**: Nearby helpers inspect attached media, distance, and budget, then submit competitive offers (`MakeOfferModal`) with quoted price and ETA.
3. **Accept & Dispatch (`OrderHistoryScreen` & `ActiveOrderScreen`)**: Requesters review bids and accept an offer (`PATCH /api/offers/:id/accept`), generating/displaying a 4-digit **arrival security PIN** to verify identity upon arrival.
4. **Completion, Invoice & Rating**: Missions conclude via `CompletionModal`, `DigitalInvoiceModal`, and `RatingModal`, updating responder completed-task metrics and ratings.

---
## Messaging, SSE Notifications & Safety Guardrails

- **Real-Time Event Stream**: `GET /api/notifications/stream` delivers Server-Sent Events (SSE) for new requests, incoming bids, accepted offers, live chat messages, and status updates consumed by `LiveToastBanner`.
- **In-App Conversations**: `MessagesScreen` and `ActiveOrderScreen` support order-scoped and peer-scoped threads with read receipts, soft archiving (`PATCH /api/messages/conversations/archive`), and conversation deletion.
- **Off-Platform Safety Shield & On-Device Assistant**: Chat workflows and `src/ai/localAssistantBrain.js` detect off-platform contact evasion and assist with structured request drafting and smart category matching locally on-device.

---
## Request Ownership & Visibility Controls

- **Publisher Self-Bid Prevention**: `src/utils/requestOwnership.js` (`isUserOwnRequest`) compares all request owner identifiers (`requesterId`, `requester._id`, `requester.id`, normalized `requesterPhone`) against the authenticated user on Home, Map, Radar, Order Details, and `MakeOfferModal`, backed by server-side JWT + ID validation in `POST /api/offers`.
- **Default Hidden Own Requests & Settings Toggles**: Managed by `src/context/PreferencesContext.js` and persisted locally:
  - `showMyRequestsOnMap` (default `false`) controls whether your own published requests appear on Map pins, drawer lists, and available counters.
  - `showMyRequestsInFeed` (default `false`) controls visibility across Home and Requests feeds.
  - Users can toggle either preference anytime under **Profile -> Preferences**, while all published requests always remain accessible inside `OrderHistoryScreen`.

---
## Localization (AR/EN) & Theme Architecture

- **Centralized i18n**: `src/context/LocalizationContext.js` + `src/locales/strings.js` expose `t(key)`, `locale`, `setLocale`, and `isRTL`.
- **Dynamic Light & Dark Palettes**: `src/context/ThemeContext.js` and `src/theme/colors.js` drive semantic surface, border, typography, status, and map filter tokens across React Native components and the Leaflet WebView/iframe.
- **Spacing & Typography Scales**: Defined centrally in `src/theme/spacing.js` (enforcing `minTouchTarget: 48`) and `src/theme/typography.js`.

---
## Engineering Governance Rules

All UI and architectural changes in this repository strictly adhere to `AGENTS.md` and `GEMINI.md`:

1. **Zero Hardcoded UI Strings**: Every label, title, placeholder, alert, and button copy must come from `src/locales/strings.js` via `t(...)`.
2. **Zero Raw Color Codes in Components**: Raw HEX, RGB, or HSL literals are restricted to `src/theme/colors.js`; UI files consume semantic tokens only.
3. **Zero Emojis Policy**: No emojis in UI headings, buttons, badges, empty states, or notifications.
4. **Functional-Only Iconography**: Only clean SVG icons that add direct functional clarity (navigation arrows, search, clear, media controls, catalog icons).
5. **Mobile Ergonomics**: Minimum `48x48dp` interactive targets, safe-area inset compliance, and complete loading/empty/error states.

---
## Tech Stack

### Frontend & Mobile/Web Client
- **Framework**: React Native `0.86.2`, React `19.2.3`, Expo `~57.0.13`, React Native Web `^0.21.2`
- **Navigation**: `@react-navigation/native` `^7.0.14`, `@react-navigation/native-stack` `^7.2.0`
- **UI & Vector Icons**: `lucide-react-native` `^1.16.0`, `react-native-svg` `15.15.4`, `react-native-safe-area-context` `~5.7.0`
- **Mapping & Location**: `leaflet` `^1.9.4`, `react-native-webview` `13.16.1`, `expo-location` `~18.0.5`
- **Storage & Speech AI**: `@react-native-async-storage/async-storage` `^3.1.1`, Web Audio API + Web Speech API + `@huggingface/transformers@3.5.1` (`Xenova/whisper-base`)

### Backend & Persistence
- **Runtime & Web Server**: Node.js (ESM), Express `^4.21.2`, CORS `^2.8.5`
- **Database & Security**: MongoDB / Mongoose `^9.9.4`, `bcryptjs` `^3.0.3`, `jsonwebtoken` `^9.0.3`
- **Serverless Hosting**: Vercel (`@vercel/node` via `vercel.json` / `server/vercel.json`)

---
## Repository Structure

```text
.
├── App.js                          # Root app shell wrapping ErrorBoundary, Theme, i18n, Preferences, Auth & Navigation
├── package.json                    # Expo React Native client dependencies and start scripts
├── vercel.json                     # Root Vercel backend-only routing config targeting server/server.js
├── AGENTS.md / GEMINI.md           # Workspace architectural, localization, color-token & UI governance rules
├── assets/                         # Static app icons and splash assets
├── server/                         # Node.js / Express backend & MongoDB Atlas models
│   ├── api/index.js                # Standalone Vercel serverless entry exporting Express app
│   ├── lib/
│   │   ├── db.js                   # Cached MongoDB connection helper
│   │   ├── geo.js                  # Haversine & geospatial utilities
│   │   └── mockStore.js            # Automatic in-memory fallback store when MongoDB is unavailable
│   ├── models/                     # Mongoose schemas (User, Request, Offer, Message, Notification, VolunteerCenter)
│   ├── routes/                     # Modular Express routers (auth, requests, offers, messages, executors, volunteers, notifications)
│   ├── server.js                   # Express app setup, CORS, 10MB JSON limits, static Leaflet mirror & port listener
│   ├── vercel.json                 # Standalone Vercel rewrite config for deploying server/ directly
│   └── .env.example                # Reference backend environment template
└── src/
    ├── ai/localAssistantBrain.js   # On-device heuristic analyzer for smart request auto-fill & tips
    ├── components/common/          # Reusable UI components, modals, icons, RealMapView & VoiceWaveform
    ├── constants/serviceCatalog.js # Canonical 4 service categories and sub-services catalog
    ├── context/                    # AuthContext, LocalizationContext, PreferencesContext & ThemeContext
    ├── locales/strings.js          # Single-source Arabic (RTL) & English (LTR) string dictionary
    ├── navigation/AppNavigator.js  # Stack navigator & web URL/sessionStorage route restoration
    ├── screens/                    # Application screens (Home, Map, Requests, ActiveOrder, History, Messages, Profile, Volunteers)
    ├── services/                   # API client and domain service wrappers (api, auth, request, offer, message, geocoding, etc.)
    ├── theme/                      # Centralized colors, spacing, typography & theme helpers
    └── utils/                      # audioPlayer, whisperClient, mediaUtils & requestOwnership
```

---
## Screens & Shared UI Components

### Navigation Screens (`src/screens/`)
- `HomeScreen.js`: Executive dashboard featuring live coverage stats, mini radar map, service directory modal, Smart Assistant trigger, and dual-column live requests feed.
- `MapScreen.js`: Full-screen interactive Leaflet radar with OSRM live routing, address autocomplete, nearby responder pins, and expandable live requests drawer.
- `RequestEmergencyScreen.js`: Dedicated fast emergency category dispatch entry screen.
- `RadarOffersScreen.js`: Filterable, searchable, sortable marketplace feed of active nearby requests.
- `ActiveOrderScreen.js`: Live mission coordination screen with brief details, photo zoom viewer, voice transcript extractor, real-time chat, and completion triggers.
- `OrderHistoryScreen.js`: Requester and executor hub to review published requests, incoming/submitted bids, accept/reject offers, and view ratings.
- `MessagesScreen.js`: Inbox of order threads and direct conversations with search, soft archiving, and deletion.
- `UserProfileScreen.js`: Account profile editor, craftsman verification/availability switch, theme & language controls, request visibility switches, and SOS contacts.
- `VolunteerCentersScreen.js`: Directory of humanitarian relief and volunteer centers with registration support.

### Key Shared Modals & Widgets (`src/components/common/`)
- `CreateRequestModal.js`, `OrderDetailsModal.js`, `MakeOfferModal.js`, `CancelRequestModal.js`
- `RealMapView.js`, `VoiceWaveform.js`, `ImageGalleryModal.js`, `SmartAssistantModal.js`
- `AuthDropdownSheet.js`, `NotificationsModal.js`, `LiveToastBanner.js`, `SafetyModal.js`, `EmergencyHotlinesModal.js`
- `CompletionModal.js`, `DigitalInvoiceModal.js`, `RatingModal.js`, `AdminApprovalModal.js`, `NavigationMenuModal.js`

---
## Local Development Setup

### Prerequisites
- **Node.js** `>= 20` (tested on Node `v24.11.0`) and **npm**
- **MongoDB Atlas** URI (optional — the backend automatically falls back to `server/lib/mockStore.js` if `MONGODB_URI` is omitted or unreachable)

### 1. Install Dependencies

```bash
# Install frontend (Expo / React Native Web) dependencies
npm install

# Install backend (Express / Mongoose) dependencies
cd server
npm install
cd ..
```

### 2. Configure Environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env` with your database URI and JWT secret.

### 3. Run Backend & Frontend Concurrently

```bash
# Terminal 1: Start Express API server (default http://localhost:5000)
cd server
npm start

# Terminal 2: Start Expo Web dev server (default http://localhost:8081)
npx expo start --web --port 8081
```

Additional Expo targets defined in `package.json`:
- `npm run start` — Expo interactive bundler
- `npm run android` — Launch Android build
- `npm run ios` — Launch iOS simulator
- `npm run web` — Launch Web app

---
## Environment Variables

Reference template in `server/.env.example`:

| Variable | Required | Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | HTTP port bound by Express when running `server/server.js` directly |
| `MONGODB_URI` | Recommended | `mongodb+srv://...` | MongoDB Atlas connection string (auto-falls back to in-memory `mockStore` on failure) |
| `JWT_SECRET` | Recommended | Dev fallback string | Secret used to sign and verify `Bearer` JWT authentication tokens |
| `GROQ_API_KEY` | Optional | — | Enables fast cloud `whisper-large-v3-turbo` STT on `POST /api/requests/transcribe` |
| `OPENAI_API_KEY` | Optional | — | Enables OpenAI `whisper-1` STT fallback on `POST /api/requests/transcribe` |
| `GEMINI_API_KEY` | Optional | — | Enables Gemini `gemini-2.5-flash` audio transcription fallback |

> Note: When none of `GROQ_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY` is set, `POST /api/requests/transcribe` responds cleanly with `{ "success": false, "configured": false }` and the web client transparently runs local in-browser **Whisper AI** (`Xenova/whisper-base`).

---
## REST API Reference

Base URL in local development: `http://localhost:5000/api`

### Authentication & Users (`/api/auth`)
- `POST /api/auth/register` — Register client or craftsman account
- `POST /api/auth/login` — Authenticate and retrieve JWT + user profile
- `GET /api/auth/me` — Fetch authenticated user profile
- `PATCH /api/auth/profile` — Update profile details, avatar, and provider availability
- `POST /api/auth/sos-contacts` — Add emergency SOS contact
- `DELETE /api/auth/sos-contacts/:contactId` — Remove emergency SOS contact
- `GET /api/auth/admin/craftsmen` — List craftsmen pending/reviewed approval status
- `PATCH /api/auth/admin/craftsmen/:id/approval` — Approve or reject craftsman application
- `GET /api/auth/admin/stats` — Retrieve platform administrative summary metrics

### Requests (`/api/requests`)
- `GET /api/requests` — Query requests with optional `category`, `status`, `urgency`, `search`, `lat`, `lng`, `radius`, `requesterPhone`, `requesterId`
- `GET /api/requests/:id` — Fetch full request details including `voiceNote` audio payload and populated parties
- `POST /api/requests` — Publish a new service/emergency request with coordinates, media, voice note & PIN
- `PATCH /api/requests/:id` — Update request status, live executor route telemetry, or extracted `voiceTranscription`
- `POST /api/requests/:id/rate` — Submit post-completion rating, review text, and optional tip

### Offers (`/api/offers`)
- `GET /api/offers` — Fetch offers by `requestId`, batched `requestIds`, `executorId`, or `executorPhone`
- `POST /api/offers` — Submit a helper offer (includes server-side JWT + ID/phone validation blocking self-bids)
- `PATCH /api/offers/:id/accept` — Accept a helper bid, assign the mission, compute server OSRM route, and broadcast SSE updates
- `PATCH /api/offers/:id/reject` — Reject an offer
- `DELETE /api/offers/:id` — Withdraw/delete an offer

### Messaging (`/api/messages`)
- `GET /api/messages/unread-count` — Get unread message badge count
- `GET /api/messages/conversations` — List grouped active/archived conversations
- `PATCH /api/messages/conversations/archive` — Archive or unarchive a conversation thread
- `POST /api/messages/conversations/delete` — Soft-delete a specific conversation for the current user
- `POST /api/messages/conversations/delete-all` — Clear all conversations for the current user
- `GET /api/messages` — Retrieve messages for a request or conversation thread
- `POST /api/messages` — Send a chat message and emit real-time SSE notification
- `PATCH /api/messages/read` — Mark thread messages as read

### Notifications & Real-Time Stream (`/api/notifications`)
- `GET /api/notifications/stream` — Server-Sent Events (SSE) live stream
- `GET /api/notifications` — Fetch user notification history
- `PATCH /api/notifications/read-all` — Mark all notifications read
- `PATCH /api/notifications/:id/read` — Mark a single notification read

### Executors, Volunteer Centers & Voice STT
- `GET /api/executors` — List active field responders with coordinates, skills, and ratings
- `POST /api/executors/location` — Push live responder GPS telemetry updates
- `GET /api/volunteer-centers` — Fetch community & charity relief centers
- `POST /api/volunteer-centers/:id/register` — Register as a volunteer for a center
- `POST /api/requests/transcribe` — Optional server-side audio transcription endpoint accepting base64 `audioUri` and `locale`

---
## Vercel Backend Deployment

The repository supports deploying **only the Express backend** on Vercel using either:

1. **Root Project Directory**: Configured via root `vercel.json`, routing all requests to `server/server.js` (`@vercel/node`) with `includeFiles: ["server/**"]`.
2. **`server/` Root Directory**: Configured via `server/vercel.json` + `server/api/index.js` serverless handler.

### Deployment Checklist
- Set Root Directory in Vercel Project Settings to `server` (recommended) or `.`.
- Configure Environment Variables in Vercel:
  - `MONGODB_URI`
  - `JWT_SECRET`
  - Optional STT keys: `GROQ_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`
- Static Leaflet assets under `server/static/leaflet` are bundled automatically so offline/local fallback tiles & assets continue resolving cleanly.

### Quick Health & Bundle Checks

```bash
# Check Express API health
curl http://localhost:5000/api/requests

# Check Expo Web dev server
curl -I http://localhost:8081
```

---
## Verification & Troubleshooting

- **Voice Playback Reports Missing Duration**: `src/utils/audioPlayer.js` automatically decodes `WebM/Opus` buffers via `AudioContext.decodeAudioData` to resolve `Infinity` durations returned by browser `MediaRecorder`.
- **First-Run Voice Extraction Delay**: Local Whisper AI (`Xenova/whisper-base`) downloads quantized ONNX weights (~73 MB total) once into browser cache on the first transcription and runs offline/near-instantly on subsequent clips.
- **Reverse Geocoding Rate Limits**: `src/services/geocodingService.js` cascades automatically from Photon OpenStreetMap to ArcGIS World Reverse Geocoding, BigDataCloud, and nearest curated Egyptian landmarks.
- **Own Requests Hidden on Map/Feed**: This is the default behavior controlled by `PreferencesContext`. Open **Profile -> Appearance & Preferences -> My Published Requests Visibility** to toggle visibility on Map or Requests feeds.

---

## Security & Contributing

- Never commit `.env` files, API secrets, or `node_modules/` directories (both are excluded in `.gitignore`).
- Every contributor and automated tool working in this codebase must verify compliance with `AGENTS.md` and `GEMINI.md` (zero raw color literals outside `src/theme/colors.js`, zero hardcoded UI text outside `src/locales/strings.js`, and zero emojis).
- Pull requests should include syntax verification across modified JS/JSX modules and confirm clean Metro Web bundling before merging.
