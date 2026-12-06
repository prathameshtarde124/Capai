# Capai implementation plan

Each phase requires the listed verification before work moves to the next phase.

- [x] **1. Upstream baseline.** Record the upstream commit, inspect the project format and module boundaries, install locked dependencies, launch the editor, import media, edit the native timeline and export a playable H.264 MP4. Decode the export and probe its streams and duration.
- [x] **2. Local Director.** Connect a quantized Qwen model via the existing OpenAI-compatible provider. Validate structured plans against the native tool catalog, limit file access and tool loops, and test actual timeline changes, undo and recovery using local inference.
- [x] **3. Footage analysis.** Integrate FFprobe, audio extraction, local multilingual word-timed ASR, scene detection, keyframes and lightweight local vision. Reuse project storage and verify invalidation after media changes.
- [ ] **4. B-roll.** Import folders and index exact scene ranges, captions, transcripts and embeddings. Verify relevance ranking, source rights, repetition limits and native timeline insertion over the original narration.
- [ ] **5. Audio and captions.** Verify non-destructive speech enhancement, music ducking, independent audio layers, clipping prevention, caption layout and word timing, editable styling, translation and SRT export.
- [ ] **6. Production orchestration.** Route the requested specialist roles through bounded stages. Test genre guidance, stored preferences, actual job progress, low-resolution preview, deterministic and subjective QA, and at most two repair passes. Verify model integrity, residency and CPU fallback.
- [ ] **7. Workspace.** Verify the conversational layout, import, voice commands, preview, undo, redo, export and access to advanced timeline controls.
- [ ] **8. Release.** Run the user-provided storytelling acceptance test, conversational revision and MP4 validation. Audit dependency distribution terms, document installation, add Windows scripts and test packaging and runtime on supported hardware.

The acceptance test requires the user's 30-second storytelling footage and authorized B-roll and music. A generated technical fixture can verify the upstream export path.
