# DevLens AI — GitHub Code Review Lab

A developer education prototype built with Codex.\n\n**Live demo:** https://devlens-ai-github.aerialcacao64.chatgpt.site Open a public GitHub repository, select a supported source file or paste code, inspect common mistakes and explanations, select proposed fixes, and copy the revision. A selected GitHub issue becomes context for an AI review prompt. No code is executed or written back to GitHub.

## Try it
- Hosted demo: no key needed; deterministic rules for JavaScript, TypeScript, Python and JSON. Limited pattern checks; not a full parser, linter, security scan or guarantee.
- Run locally: `python server.py` then open `http://127.0.0.1:8765`.
- Optional live Gemini review: set `GEMINI_API_KEY` and `GEMINI_MODEL` privately in your shell (use a model available to your API key). Start the server. The optional button sends the source code and issue context to Gemini; do not include secrets, private employer code, or sensitive data. Model output is only a suggestion; it may be wrong. No provider calls are enabled in the hosted static demo.
- Use Copy AI review prompt in ChatGPT or Codex for deeper logic review; verify any suggested changes and run tests yourself.
- GitHub repo fetching is read-only, public only, limited to supported files <=150 KB, up to 300 files and 20 open issues. GitHub rate limits apply.

## Tests
```
node --test tests/engine.test.mjs
python -m unittest discover -s tests -p 'test_*.py' -v
```
Browser rules and GitHub response handling use offline tests; Gemini transport is mocked, not a live API evaluation.
References: [GitHub REST trees](https://docs.github.com/en/rest/git/trees), [GitHub repository contents](https://docs.github.com/en/rest/repos/contents), [Gemini API docs](https://ai.google.dev/gemini-api/docs).
