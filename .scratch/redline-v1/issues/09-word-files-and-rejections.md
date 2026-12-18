# 09: Word files, and clear rejections

**What to build:** The user can upload a Word document as well as a PDF. Files Redline cannot read reliably are turned away with a clear reason and what to do next: scanned or image-only files (no OCR, by design), empty files, damaged files, password-protected files and unsupported types.

**Blocked by:** 02

**Status:** done

**Needs from the user:** approval for the Word-reading dependency.

- [x] A Word document is read in the browser and analysed like a PDF (story 8)
- [x] A scanned or image-only PDF is rejected with a message explaining why (story 9)
- [x] Empty, damaged, password-protected and unsupported files each get their own clear message (story 10)
- [x] Document reader tests use invented files only, one per case above

## Comments

Checked with generated files and files made by macOS, not with a contract saved by Word itself.
