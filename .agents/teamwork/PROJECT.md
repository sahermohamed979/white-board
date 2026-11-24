# Project: WhiteBoard board-app Security Audit and Memory Leak Remediation

## Architecture
- Framework: Next.js 14 / 16 (App Router with Turbopack)
- Languages & Libraries: TypeScript, React, Tailwind CSS, Zustand + Zundo (temporal history), Dexie (IndexedDB), Supabase (PostgreSQL & Realtime Channels)
- Module boundaries:
  - `src/features/v1`: Core whiteboard canvas, pointer events, selection overlay, Dexie local database, and Zustand board store.
  - `src/features/v2`: Share link generation, Supabase server API client.
  - `src/features/v3/realtime`: Realtime collaborative whiteboard, presence tracking, cursor broadcast, channel management, session screen.
  - `src/app/api`: Server-side route handlers for boards, shares, and realtime sessions.

## Feature Inventory
| # | Finding / Feature | Description | Milestone | Source |
|---|-------------------|-------------|-----------|--------|
| 1 | SEC-01: Server Action Service Role Client | Replace `"use server"` with `import "server-only"` in `supabase-server.ts` | M1 | Survey Explorer 1 (DONE) |
| 2 | SEC-02: Unauthenticated Board Overwrite | Check ownership / prevent unauthorized upsert in `POST /api/boards/[boardId]/share` | M1 | Survey Explorer 1 (DONE) |
| 3 | SEC-03: Unauthorized Session Snapshot Wipe | Enforce owner authorization on `PATCH /api/realtime/session/[token]` | M1 | Survey Explorer 1 (DONE) |
| 4 | SEC-04: SVG Image XSS Vector | Validate protocol/data-URI in `share.schema.ts` and sanitize in `element-renderer.tsx` | M1 | Survey Explorer 1 (DONE) |
| 5 | SEC-05: Realtime Session End Broadcast DoS | Restrict or verify `session:end` broadcast before terminating sessions | M1 | Survey Explorer 1 (DONE) |
| 6 | SEC-07: Content Security Policy Header | Add `Content-Security-Policy` header in `next.config.ts` | M1 | Survey Explorer 1 (DONE) |
| 7 | SEC-11: Automated Test Suite Config | Add `"test": "vitest run"` to `package.json` and unit tests | M1 | Survey Explorer 1 (DONE) |
| 8 | MEM-01: Pointer Events Unmount RAF & History Freeze | Cancel RAF and resume temporal history on unmount/tool switch in `usePointerEvents` | M2 | Survey Explorer 2 (DONE) |
| 9 | MEM-02: Selection Overlay Unmount RAF & History Freeze | Cancel RAF and resume temporal history on unmount in `SelectionOverlay` | M2 | Survey Explorer 2 (DONE) |
| 10 | MEM-03: Realtime Cursor RAF Deadlock | Ensure `rafIdRef.current = null` on early return in `flushCursorUpdate` | M2 | Survey Explorer 2 (DONE) |
| 11 | MEM-04: Realtime Cursor Map Unbounded Growth | Prune departed participants from `remoteCursorMap` with prototype safety | M2 | Survey Explorer 2 (DONE) |
| 12 | MEM-05: Realtime Channel Teardown Leak | Properly unsubscribe channel and clear listeners on unmount | M2 | Survey Explorer 2 (DONE) |
| 13 | MEM-06: Cross-Route Zustand / Zundo History Retention | Add `resetBoard` and clear temporal past states on session unmount | M2 | Survey Explorer 2 (DONE) |
| 14 | MEM-07: Uncleared Timers on Unmount | Clear `setTimeout` and guard async clipboard in `SessionHeader` and `SessionShareDialog` | M2 | Survey Explorer 2 (DONE) |
| 15 | MEM-08: Remote Draft Elements Lingering | Clear `remoteDrawingElements` on unmount / disconnection in `useRealtimeBoard` | M2 | Survey Explorer 2 (DONE) |
| 16 | Comprehensive Reports & Verification | Produce final Security Audit Report & Memory Leak Analysis Report and verify lint/test/build | M3 | System Requirements (DONE) |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Security Audit Remediation | SEC-01, SEC-02, SEC-03, SEC-04, SEC-05, SEC-07, SEC-11 | None | DONE |
| M2 | Memory Leak Remediation | MEM-01, MEM-02, MEM-03, MEM-04, MEM-05, MEM-06, MEM-07, MEM-08 | M1 | DONE |
| M3 | Final Verification & Audit Reports | Full test, lint, build run + comprehensive reports generation | M1, M2 | DONE |

## Code Layout
### Milestone M1 (Security Hardening - COMPLETED)
- `src/features/v2/api/supabase-server.ts`
- `src/app/api/boards/[boardId]/share/route.ts`
- `src/app/api/realtime/session/[token]/route.ts`
- `src/features/v1/schema/share.schema.ts`
- `src/features/v1/schema/image.schema.ts`
- `src/features/v1/components/element-renderer.tsx`
- `src/features/v3/realtime/hooks/use-realtime-board.ts`
- `next.config.ts`
- `package.json`
- `src/lib/security.ts`
- `src/lib/__tests__/security.test.ts`

### Milestone M2 (Memory Leak Remediation - COMPLETED)
- `src/features/v1/hooks/use-pointer-events.ts`
- `src/features/v1/components/selection-overlay.tsx`
- `src/features/v3/realtime/hooks/use-realtime-presence.ts`
- `src/features/v3/realtime/hooks/use-realtime-channel.ts`
- `src/features/v1/store/board-store.ts`
- `src/features/v1/types/store-types.ts`
- `src/features/v3/realtime/screens/session-screen.tsx`
- `src/features/v3/realtime/lib/copy-feedback.ts`
- `src/features/v3/realtime/components/session-header.tsx`
- `src/features/v3/realtime/components/session-share-dialog.tsx`
- `src/features/v3/realtime/hooks/use-realtime-board.ts`
- `src/features/v3/realtime/api/owner-capability.ts`
- `src/lib/__tests__/memory-lifecycle.test.ts`

### Milestone M3 (Reports & Final Gate - COMPLETED)
- `SECURITY_AUDIT_REPORT.md` (project root)
- `MEMORY_LEAK_ANALYSIS_REPORT.md` (project root)

## Interface Contracts
- `supabase-server.ts`: Exports `createSupabaseServerClient(): Promise<SupabaseClient>` as a server-only module.
- `useBoardStore`: Exposes `resetBoard(): void` which resets elements, currentElement, selectedIds, and invokes `useBoardStore.temporal.getState().clear()`.
- `usePointerEvents` and `SelectionOverlay`: Maintain invariant that `temporal.isPaused` is strictly `false` when idle or after unmount.
- `useRealtimePresence`: Invariant that `rafIdRef.current === null` whenever no frame is queued.
- `share.schema.ts` & `element-renderer.tsx`: Only allow `data:image/(png|jpeg|webp);base64,...` or safe `https://` URLs for image elements; SVG `<image>` rejects `javascript:`, `data:image/svg+xml`, etc.
