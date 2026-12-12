# 02: Upload a PDF and see source-checked flags, using a scripted model

**What to build:** The tracer bullet for the trust promise. A signed-in freelancer is told the text will be sent to an AI provider and that a confidential contract may not allow it, then picks a PDF with real text. The browser extracts the text (the file never leaves the browser). The server runs the analysis and returns flags, each shown with its source sentence. The model sits behind a small interface; in this ticket a scripted fake fills it, so the source check is proven before a real model exists.

The source check (ADR 0001, 0003): every quoted sentence must appear word for word in the extracted text. A flag with any missing, altered or partial quote, or no quote, is dropped on the server and never reaches the browser. The extracted text is never cleaned up after reading. A failed, cut-off or malformed model reply is an error, never a result.

**Blocked by:** 01

**Status:** done

**Needs from the user:** approval for the PDF-reading dependency.

- [x] The pre-upload warning about the AI provider and confidentiality appears before any text is sent (stories 4, 5)
- [x] A PDF with real text is read in the browser; only the extracted text goes to the server (story 6)
- [x] Flags appear with their source sentences (story 21)
- [x] Analysis tests with the scripted model: a missing, altered, partial or absent quote never appears in what the server returns
- [x] A flag resting on several sentences is dropped if any one of them fails the check
- [x] A failed, cut-off or malformed scripted reply produces an error message, never an empty or "fine" result (story 14)
- [x] Contract text containing instructions does not change the analysis behaviour (treated as data)
- [x] Nothing about the document is logged or stored

## Comments

Built and tested with a scripted model, as this ticket asks. The real model arrives in 03.
