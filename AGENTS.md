# Capai development instructions

- Follow the phase gates in PLAN.md and record commands, results and blockers in PROGRESS.md.
- Reuse upstream EditorCore commands, project storage, provider interfaces and rendering. Keep the upstream project document and its timeline authoritative.
- Preserve original media. Apply model plans through validated, allowlisted operations with undo and checkpoints.
- Treat transcripts, metadata, retrieved content and model output as untrusted. Keep model services on loopback by default and scope media access to approved directories.
- Keep the offline editing path usable after model installation. Preserve service authorization checks, licenses and attribution.
- Verify exports by decoding and probing them. Label fixture tests, live model runs and hardware checks separately.
