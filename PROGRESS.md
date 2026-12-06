# Capai progress

## 1. Upstream baseline

- Cloned OpenChatCut v0.2.17 at `1d555c2b0684fd765a97652e5ce59989cb8cfed2`. Created `development/local-ai` with OpenChatCut as upstream and Capai as the destination remote.
- Installed the npm lockfile on Linux x64 with Node 24.22.3 and the documented CPU-only ONNX option. Used the environment proxy for upstream's MediaPipe and whisper.cpp provisioning, which verified their downloads.
- Launched the original editor at `127.0.0.1:5199` and opened it in headless Chromium. Created a test project, imported a generated three-second H.264/AAC fixture and saw it in the timeline. The browser export produced 90 H.264 frames at 1920×1080 with AAC audio. Its saved project was also tested independently through the CLI storage path.
- Verified the persisted path using the original CLI. The native `import_asset` and `edit_item` commands imported and committed the same fixture to the real timeline. `occ render` produced H.264 at 864×486, 90 video frames, and AAC audio. FFprobe measured 3.008 seconds. FFmpeg decoded both streams to completion with `-xerror`.
- Found a CPU-only issue in poster, filmstrip and still-frame extraction. Upstream selected VA-API when FFmpeg advertised the feature even though the machine has no render device. The branch now checks that the VA-API device is accessible. A fresh poster request returned a valid JPEG.

## 2. Local text planning

- Added llama.cpp to the upstream provider registry, agent settings and connection probe. Its API URL is restricted to IPv4 loopback.
- Added a structured local planning command for the saved timeline. It validates the model response, requires existing clip and track IDs and executes the operations through the same draft mechanism used by the editing CLI and offline MCP.
- The command currently plans moves, trims, splits and removals from timeline metadata. Media understanding, semantic B-roll and the production workflow are tracked in later phases.
- Windows 11 and RTX 3050 behavior require a target machine. The user media required for the acceptance test has not been supplied.

- Tested the pinned Qwen3 4B Instruct Q4_K_M model with llama.cpp b13035 on CPU. It generated a split at frame 30 and accepted a follow-up to trim the second clip to 30 frames. Both returned applied native revision receipts. The resulting editable timeline contained clips at frames 0 and 30. The 60-frame export included AAC audio and decoded without errors.
- The production web build and upstream CLI suite passed using the environment proxy. A first CLI attempt reached the upstream Jianying integration and failed on an external network connection with the proxy off.

## 3. Local footage analysis

- Added project asset analysis using native FFprobe metadata, FFmpeg scene detection and sampled frames, verified Whisper Small GGML transcription, and optional localhost vision inference.
- The project-scoped cache contains the source reference, shot ranges, sampled frames, speech text, word timing and available image descriptions. Source changes create a new cache entry.
- A test video with a known cut verified source ranges of 0–5000 ms and 5000–11000 ms. Spoken audio for the analysis test was the public JFK sample from the whisper.cpp repository.

- Verified native Whisper Small transcription on the CPU with 22 positive-duration word ranges on the original 11-second speech fixture. Verified both representative frames reached the local SmolVLM model and produced descriptions. The descriptions were generic or inaccurate on some uniform frames. Hindi and Hinglish accuracy and real storytelling footage remain unverified.
- Added Qwen and SmolVLM entries to the upstream checksummed model manager. The editor lists download sizes and uses the existing install, cancel and remove controls. Running either model requires a separately launched llama.cpp server.

## 4. B-roll milestone

- Added a bounded local Director command for selecting B-roll from approved, analyzed project videos. It refuses stale source fingerprints and confirms the native overlay track, muted state and placement before committing.
- On the spoken technical fixture, Qwen matched the requested phrase to the second source scene. The native draft selected 5000–5500 ms and placed 15 frames at timeline frame 33 on a new muted overlay.
- The revised and B-roll renders both decoded as 60 H.264 frames plus AAC. The decoded audio content had the same SHA-256 before and after insertion.
- Phase 4 remains open for automatic library-scale ingestion, ranking and license/provenance coverage. The existing editor visual embeddings are available separately from the new CLI evidence selection.

## Remaining verification

- The final production web build, CLI regression suite and model-pack installation checks passed. The model manager recognized both verified GGUF packs in the workspace. The upstream live mirror-absence check expects a ModelScope HTTP 404 and did not observe that response in this environment.
- Added the Windows source setup and launch scripts. Windows installation and NVIDIA acceleration remain unverified. The existing upstream NSIS packaging command remains available.
