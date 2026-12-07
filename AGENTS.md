# Türev Yayı Agent Briefing

<project_context>
Türev Yayı is a client-side interactive 3D/2D piecewise-function simulator for Turkish 12th-grade (MEB AYT) Limit, Continuity, and First Derivative instruction on classroom smartboards (`1920×1080` and `1366×768`) and desktop browsers. Built with React 19, TypeScript (`strict: true`), Vite, Three.js (`@react-three/fiber`, `@react-three/drei`), Zustand v5, KaTeX, and `@fontsource/inter`, the application bundles all fonts, 3D GLB assets, and HDRI lighting locally so it runs offline with zero external CDN requests. You are pair programming with the user to inspect, modify, test, and maintain this codebase.
</project_context>

<engineering_principles>
1. Think before implementing: Inspect repository contracts (`src/types/contracts.ts`), existing modules, and `design.md` before writing code or proposing edits.
2. Surgical and minimal changes: Modify only the files and lines necessary for the assigned task. Preserve untouched code, existing formatting, and uncommitted user edits to keep review diffs clean.
3. Preserve 60 FPS hot-path isolation: Keep `requestAnimationFrame` and R3F `useFrame` loops free of React state updates and per-frame allocations. Write high-frequency simulation telemetry to the mutable `sceneTelemetry` singleton (`src/store/telemetry.ts`) rather than triggering Zustand component re-renders, and dispose replaced Three.js geometries (`BufferGeometry`) on track rebuilds.
4. Clean your own artifacts: Remove unused imports, variables, and temporary helpers introduced by your changes. Keep `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, and zero `any` escapes intact.
</engineering_principles>

<repository_layout>
- `src/math/`: Zero-`eval` recursive-descent AST parser (`parser.ts`), Dual-Number Forward-Mode AD evaluator (`evaluator.ts`), multiscale one-sided `x = 0` analyzer (`analyzer.ts`), KaTeX LaTeX formatter (`latex.ts`), 14 curated presets (`PRESETS`), and 5 AYT tasks (`AYT_TASKS`) (`presets.ts`).
- `src/store/`: In-memory Zustand store (`useAppStore.ts`) with zero browser storage, plus the 60 FPS mutable `sceneTelemetry` bridge (`telemetry.ts`).
- `src/audio/`: Procedural Web Audio API sound synthesizer (`synth.ts`) with no external audio files.
- `src/scene/`: React Three Fiber studio scene (`StudioScene.tsx`), analytical 1D driving physics and `0.25×` slow-motion kink loop (`useSimulationLoop.ts`), piecewise `TubeGeometry` track and joint curtain (`TrackMesh.tsx`), GLB + procedural fallback rigs (`VehicleRig.tsx`, `StationProps.tsx`), tangent vectors (`KinkVectors.tsx`), particle pool (`Particles.tsx`), camera presets (`CameraRig.tsx`), and WebGL fallback boundary (`WebGLFallback.tsx`).
- `src/microscope/`: `1000×` `x = 0` joint zoom and synchronized `f(x)` / `f'(x)` 2D canvas renderer (`renderer.ts`), 4-step verification strip (`FourStepBar.tsx`), and 60 FPS canvas host (`MicroscopePanel.tsx`).
- `src/ui/` & `src/hooks/`: Smartboard shell (`TopBar.tsx`, `ExplorePanel.tsx`, `AytPanel.tsx`, `PredictPanel.tsx`, `MathKeypad.tsx`, `FormulaDisplay.tsx`, `ui.css`) and input-safe hotkeys (`useHotkeys.ts`).
- `src/styles/` & `src/types/`: `design.md` tokens (`tokens.css`), `100dvh` zero-scroll layout (`layout.css`), and shared TypeScript contracts (`contracts.ts`).
- `public/`: Local CC0 3D models (`models/vehicle.glb`, `models/station.glb`, `manifest.json`, `LICENSES.md`), 1K studio HDRI (`hdri/studio_light_1k.hdr`), and geometric SVG brand marks (`brand/`).
- `tests/e2e/`: Playwright Chromium + SwiftShader WebGL E2E suite (`smartboard.spec.ts`) testing the built `dist/` preview server.
</repository_layout>

<design_and_curriculum_boundaries>
1. Strict MEB 12th-Grade AYT Scope: All calculations, visuals, and UI copy stay within Definition, Limit, Continuity, and First Derivative (`f'(x)`). NEVER introduce second derivatives (`f''`), concavity, inflection points, G-force curvature mechanics, or L'Hôpital's rule anywhere in math analysis, 2D charts, 3D visuals, or docs.
2. Mandatory 4-Step `x = 0` Verification Order: Always evaluate and display in exact order: `(1) Defined (f(0)) -> (2) One-Sided Limits (lim⁻ = lim⁺) -> (3) Continuity (f(0) = lim) -> (4) One-Sided Derivatives (f'(0⁻) = f'(0⁺))`. Discontinuous functions must lock/imply non-differentiability in prediction mode.
3. Zero-Scroll Smartboard Ergonomics: At `1280px` and above (`1920×1080`, `1366×768`), the entire UI must fit within `100dvh` (`scrollHeight <= innerHeight`, `scrollWidth <= innerWidth`) across all three tabs (`1 Keşif`, `2 AYT Hesapla`, `3 Tahmin & Denklem`) including when `MathKeypad` is open. Touch targets stay `>= 44–48px`.
4. Design System Fidelity (`design.md`): Follow `design.md` tokens (`#ffffff` canvas, `#000000` primary ink/pill actions, `rgba(0, 0, 0, 0.04)` wash, `rgba(0, 0, 0, 0.12)` edges, `#28b5f6` cyan accent, `#f3f9fe` studio atmosphere, Inter 500-weight hierarchy, `40px` pills, `9999px` segmented tabs, `6.1px` media frames, zero decorative marketing copy).
5. Offline & Asset Budget: Maintain `0` external network requests at runtime (`useGLTF(path, false)` with no remote Draco CDN, bundled `@fontsource/inter` and `katex`), keep 3D + HDRI assets `<= 8 MB` and `<= 50,000` triangles, and record CC0/CC-BY attributions in `public/models/LICENSES.md`.
</design_and_curriculum_boundaries>

<documentation_synchronization>
1. Single Source of Truth: Every documented file path, command, script name, parameter, preset, and diagram node must match `package.json`, `src/`, `public/`, and `tests/`. Do not repeat full reference sections across files; keep `README.md` as the front door and link to `CONTRIBUTING.md`, `SECURITY.md`, `design.md`, `public/brand/BRAND.md`, and `public/models/LICENSES.md`.
2. Update Docs Alongside Code:
   - Parser functions, presets (`P01..P14`), or AYT tasks (`A01..A05`) in `src/math/` -> update `README.md` / `SECURITY.md` if whitelisted syntax or counts change.
   - Store privacy or hotkey bindings (`src/store/`, `src/hooks/useHotkeys.ts`) -> update `README.md` (shortcuts/storage) and `SECURITY.md`.
   - Brand assets (`public/brand/`) -> update `public/brand/BRAND.md`.
   - 3D models or HDRI (`public/models/`, `public/hdri/`) -> update `public/models/manifest.json` and `public/models/LICENSES.md`.
   - Design tokens or layout rules (`src/styles/`) -> keep aligned with `design.md`.
3. Clean Public Hygiene: Never include personal local filesystem paths, secrets, or internal scratch notes in committed documentation.
</documentation_synchronization>

<verification>
Run checks proportional to the change against actual repository scripts and inspect the full command output before claiming success:

Type check & unit tests:
```bash
npm run typecheck
npm test
```

Production bundle (required before Playwright E2E, since `playwright.config.ts` serves `npm run preview`):
```bash
npm run build
```

End-to-end smartboard verification (`1920×1080`, `1366×768`, `1024×768`, SwiftShader WebGL, 0 external requests, 0 console errors):
```bash
npx playwright test
```

Report check statuses based strictly on executed commands after the final edit; do not weaken assertions or relax TypeScript strictness to pass checks.
</verification>

<security_and_release>
1. Zero-`eval` Parser Boundary: User expressions are parsed only through the whitelisted lexer and AST in `src/math/parser.ts`. Never introduce `eval()`, `new Function()`, or dynamic script execution.
2. Zero Storage / Zero Telemetry: Never introduce `localStorage`, `sessionStorage`, `document.cookie`, or third-party analytics.
3. Git Discipline: Stage only intentional, clean changes; verify `git status` and `git diff` so `.codegraph/`, `test-results/`, `playwright-report/`, `dist/`, and local `.env` files remain excluded by `.gitignore`. Never commit or push without explicit user confirmation.
</security_and_release>

<delegation_and_completion>
1. Bounded Subagents: Assign focused, non-overlapping write boundaries to subagents so concurrent edits never collide on the same file. Require subagents to report exact files touched, verification commands run, and observed output.
2. Completion Criteria: Mark a task done only after type checking, unit tests, production build, and relevant E2E checks pass after the final edit and documentation matches code.
</delegation_and_completion>
