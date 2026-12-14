# AFRICA CITY — Mji Mkuu (3D Open-World Mobile Game)

An original, mobile-first 3D open-world exploration, adventure, and driving game built with React, TypeScript, Three.js (WebGL), Express, Gemini AI (`@google/genai`), Web Audio API, IndexedDB, and Progressive Web App (PWA) technology.

Set in **Mji Mkuu**, a fictional modern African metropolis inspired by Nairobi, Kenya.

## Quick Start

```bash
npm install
npm run dev      # Starts Express + Vite dev server on http://0.0.0.0:3000
npm run lint     # TypeScript strict type-check
npm run build    # Production Vite + PWA bundle into dist/
```

Configure `GEMINI_API_KEY` in the runtime environment (or AI Studio **Settings > Secrets**) to enable live server-side NPC conversations (`gemini-4-hydrogen`) and voice synthesis (`gemini-3.8-flash-lite-tts`). The game runs fully offline using built-in trilingual English, Kiswahili, and Sheng dialogue and IndexedDB-cached audio when disconnected.

## Controls

- **Mobile / Touch**: Left virtual analog joystick, drag anywhere on screen to orbit camera, right-hand Run / Jump / Talk / Drive buttons, automatic driving pedal & steering HUD when inside a vehicle.
- **Desktop / Keyboard**: `WASD` or Arrow keys to move/drive, `Shift` to sprint, `Space` to jump / handbrake, drag canvas (or `Q`/`R`) to rotate camera, `E` to talk / open shops, `F` to enter / exit vehicles, `H` for vehicle horn, `P` or `Esc` for pause menu.

## Architecture

- `server.ts` — Express server with server-side Gemini AI endpoints (`/api/npc/chat`, `/api/npc/tts`, `/api/health`) and Vite middleware.
- `src/game/engine/GameEngine.ts` — Core Three.js WebGL loop, software-WebGL pacing, PMREM environment map, input router, HUD snapshot emitter.
- `src/game/world/` — `ProceduralTextures.ts`, `CityData.ts`, `MjiMkuuBuilder.ts` (roads, crosswalks, Mji Mkuu Tower, glass commercial towers, apartments, dukas, Amina's Kitchen, Safari Petrol, Soko Market, bus stops, parking, instanced Jacaranda/Acacia/Palm trees, streetlights, highland hills perimeter).
- `src/game/player/` — `CharacterRig.ts` (articulated humanoid rig + lip-sync jaw + kitenge textures), `PlayerController.ts`.
- `src/game/camera/ThirdPersonCamera.ts` — Damped follow cam, dynamic FOV vehicle chase cam, dialogue close-up, main menu orbit.
- `src/game/vehicles/` — `VehicleBuilder.ts`, `VehicleSystem.ts` (Sedan, SUV, Boda Boda Motorcycle, Nganya Matatu Minibus, Taxi).
- `src/game/npc/` — `NpcCatalog.ts`, `NpcSystem.ts` (David, Brian, Amina, Kevin, Wanjiku + daily routines + ambient pedestrians).
- `src/game/traffic/TrafficSystem.ts` — Cycling 4-way traffic lights and lane-following AI vehicles with collision avoidance.
- `src/game/missions/MissionSystem.ts` — Reusable mission system with 3D golden beacon (`Mission 01: Welcome to Mji Mkuu`, `Mission 02: Safari Boulevard Cruise`, `Mission 03: Soko Market Colors`).
- `src/game/environment/DayNightSystem.ts` — Dynamic sky shader dome, sun/moon arc, horizon fog, auto streetlights, optional highland rain.
- `src/game/economy/EconomyCatalog.ts` — Fictional `KSh` economy for outfits, vehicles, and restaurant meals.
- `src/game/audio/AudioEngine.ts` — Procedural Web Audio engine (ambience, footsteps, engine RPM synth, horn, collisions, chimes).
- `src/services/` — `SaveService.ts` (IndexedDB saves, dialogue history, TTS WAV cache), `GeminiService.ts`, `VoiceService.ts` (real-time Web Audio lip-sync).

## Android Packaging (PWA / TWA / Capacitor)

1. **Installable PWA**: Open the hosted URL in Chrome on Android and tap **Install App** on the main menu or Pause → Settings.
2. **Play Store (TWA via Bubblewrap)**: Run `npx @bubblewrap/cli init --manifest https://<your-url>/manifest.webmanifest` and `npx @bubblewrap/cli build`.
3. **Hybrid APK (Capacitor)**: Wrap `dist/` using `@capacitor/core` and `@capacitor/android`, keeping backend AI calls pointed to your deployed Express server URL.
