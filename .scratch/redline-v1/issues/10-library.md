# 10: Library: save, reopen, delete

**What to build:** Nothing is stored until the user clicks "Save to library" (ADR 0007). Before leaving an unsaved result, the user is warned it will be lost. Saved documents appear in a list; the user can reopen one, see its analysis as it was saved, ask questions about it, and delete it. Deleting removes the text and the analysis.

**Blocked by:** 01, 02, 08

**Status:** ready-for-agent

- [ ] Saving stores the extracted text, analysis, document-type answer and date, only on click (story 40)
- [ ] Leaving an unsaved result shows a warning (story 41)
- [ ] The library lists saved documents and reopens one without re-uploading (story 42)
- [ ] The question box works on a reopened document (story 43)
- [ ] Delete removes the text and analysis (story 44)
- [ ] Database test: one test user cannot read, change or delete another user's saved documents, enforced by row-level security (story 3)
