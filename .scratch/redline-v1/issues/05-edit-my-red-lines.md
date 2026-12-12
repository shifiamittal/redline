# 05: Edit my red lines, saved per user

**What to build:** A freelancer can see their red lines, add new ones in their own words, edit and remove them. A red line they write counts as Medium. The two fixed checks are shown as always on and not removable, with a short reason. A note explains that a red line only catches what is written: it cannot flag a clause the contract never mentions. Red lines persist between visits and the next analysis follows them.

**Blocked by:** 01, 04

**Status:** ready-for-human

- [ ] Add, edit and remove red lines; changes persist across sign-out and sign-in (stories 35, 39)
- [x] A user-written red line is analysed as Medium (story 36)
- [x] The fixed checks are visible, marked not removable, and are not stored as editable red lines (story 37)
- [x] The "only catches what is written" note is shown on the red-lines screen (story 38)
- [x] A new analysis uses the current red lines
- [x] Database test: one test user cannot read, change or delete another user's red lines, enforced by row-level security, not only the app (story 3)

## Comments

Built and tested against the real migration in pglite and a local stand-in for Supabase. The first criterion stays open until the migration is run on a real Supabase project and someone signs out and back in.
