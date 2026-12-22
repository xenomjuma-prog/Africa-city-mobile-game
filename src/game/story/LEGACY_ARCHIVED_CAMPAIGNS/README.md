# LEGACY_ARCHIVED_CAMPAIGNS

Immutable, read-only backup of all previous **AFRICA CITY** storylines archived during the transition to the sole active campaign:

**ECHOES OF MJI MKUU — THE JUMA CHRONICLES** (`Season 1: THE LONG WAY HOME`)

## Archived Campaigns & Continuations

| ID | Campaign / Continuation | Archived Contents | SHA-256 |
| --- | --- | --- | --- |
| `legacy_jacaranda_ledger` | **The Jacaranda Ledger** | 15 missions (`m01`–`m15`), 5 decisions, 3 endings, 9 cutscenes, Chapters 1–4 | `d786e7ca781facd6bc964abf2dfdb80c4bb925776598c682fcf5eff00ed04031` |
| `legacy_mji_mkuu_saga` | **Mji Mkuu Saga** | 0 missions (no `saga_s1_*` missions existed prior to transition; stub preserved), 1 decision (`dec_saga_s1`) | `bc0951382f882168af1208b6b6d803f2eff599d1fe777d635a90ff624176d3a5` |
| `legacy_mji_mkuu_chronicles_s1` | **The Mji Mkuu Chronicles: A New Beginning** | 5 missions (`chron_s1_01`–`05`), 1 decision (`dec_chron_s1`), 4 cutscenes, 7 character bios, 8 seasons, 3 continuations (`The People's City`, `The Empire of Mji Mkuu`, `Shadows Over Mji Mkuu`), Malik Station Café snapshot | `22b129c244647d54f90b7cd5f6687874d48f1bdaeb2f0f417a5a9bede17bf114` |

## Additional Backups
- `LegacyNpcDialogueArchive.ts`: verbatim pre-cleanup snapshot of all 16 NPCs' legacy bios, greetings, quick prompts, and `decisionReactions` (including `ending_people` / `The People's City`, `ending_empire` / `The Empire of Mji Mkuu`, and `ending_shadow` / `Shadows Over Mji Mkuu`).

## Separation Guarantee
- Nothing in this folder is registered in New Game, Continue, mission catalogs, active cutscenes, NPC dialogue routing, map markers, or endings.
- Only legacy save detection helpers (`detectLegacyCampaignId`, `isLegacyStoryMissionId`) and read-only lookup maps are imported for non-destructive legacy save archival and migration.
