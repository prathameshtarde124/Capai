# Capai architecture

Capai is a source branch of OpenChatCut. React and Electron provide the project workspace. The native EditorCore reducers and commands own timeline mutations. SQLite stores the project documents, version history, and agent recovery records. The source project document remains the authoritative timeline, including track settings, captions, effects, and source references.

## Local editing

1. The CLI reads the saved project from the active library. The application also exposes its existing agent workspace and authenticated MCP bridge.
2. The bounded local CLI sends the instruction and timeline metadata to llama.cpp over loopback. It requests a structured plan with the four supported native operations.
3. The plan is checked against the canonical upstream tool catalog, the inspected clip and track IDs, and the tool argument schema. The project snapshot is checked again during the native edit session.
4. A native draft stages operations. A tool failure discards the draft. An applied draft records a version and a revision receipt through the existing offline MCP editing runtime.
5. The application and CLI use the existing Remotion and FFmpeg renderer. Rendering reads the project document and leaves the source media intact.

## Footage analysis

The analysis CLI resolves imported media through the existing local media resolver. FFprobe reads source properties. FFmpeg performs scene-boundary analysis, extracts one representative frame per range, and prepares PCM audio for the optional Whisper Small pass. The optional vision stage receives actual JPEG frames and returns descriptions from a local llama.cpp model.

The derived cache stores one versioned manifest and associated JPEGs per source fingerprint and analysis configuration. It is separate from project persistence. Facts from the probe and scene detector are stored alongside model-generated descriptions and the transcript. These descriptions can be wrong and should be checked against the footage. Transcript offsets refer to the original audio clock.

## Existing editor capabilities

| Capability | Upstream integration |
| --- | --- |
| Timeline and undo | Native command builder, reducers, snapshots and offline edit sessions |
| Conversational agent and MCP | Canonical tool catalog, approval policies and durable recovery |
| Media search | ChineseCLIP image embeddings, source-window metadata, transcript search and SQLite vector storage |
| Audio and captions | Mixer, track roles and ducking, local ASR, editable word-level captions and SRT export |
| Rendering and QA | Remotion compositions, FFmpeg encoding and upstream export inspection |
| Model packs | Pinned downloads with checksum verification, installation and removal |

The B-roll command filters cached scene evidence to explicitly selected project assets and verifies that each source matches the analyzed file. The local Director selects a candidate or abstains. A native draft creates a muted overlay, places the exact source window over the original clip and commits both changes as one revision. Fully automated batch library indexing, story and genre orchestration, preview repair and the redesigned workspace are tracked in [PLAN.md](../PLAN.md).
