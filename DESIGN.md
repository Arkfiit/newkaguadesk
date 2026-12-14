# KAGUA DESK — Design System (`DESIGN.md`)

A crisp, fintech-grade design system combining warm paper-white `#FAFAFA` landing surfaces (`#FFFFFF` cards with `#E5E7EB` hairlines) and `#F4F6F9` operational workspace surfaces, anchored by **Emerald Green (`#10B981` / `#059669`)** for messaging commerce actions, **Amber (`#F59E0B`)** reserved strictly for low-stock and review alerts, and deep `#090D16` obsidian contrast anchors.

## 1. Typography Pairing
- **Display & Headlines**: `Plus Jakarta Sans` (weights 600, 700, 800, tight `-0.03em` tracking, balanced wrapping).
- **Body Prose**: `Inter` (weights 400, 500, 600) paired with `Plus Jakarta Sans` across the workspace.
- **Data, Currency & SKUs**: `JetBrains Mono` (`font-mono tabular-nums`) for all currency figures, merchant codes, stock levels, and timestamps.

## 2. Anti-AI Aesthetic & Layout Discipline
- **No Generic Clichés**: Zero purple/indigo gradients, zero glowing neon blobs, zero 3D robot art, and zero buzzwords.
- **Interactive Product Proof**: The Hero leads directly with an interactive split-screen WhatsApp/Telegram → Live Ledger simulation widget alongside real merchant workflow comparisons and an asymmetric Bento grid.
- **Pricing Accuracy**: Landing pricing mirrors the live 5-tier quota system in `src/lib/plans.ts` (`Free Trial`, `Starter Shop`, `Business Growth`, `Business Scale`, `Business Pro`) with Monthly and Annual toggles.
- **Auth Visual Order**: Google sign-in button with the 4-color Google emblem is positioned first above the Email & Password divider.
