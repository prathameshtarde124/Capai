# Local Director setup

## Run from source

Clone the Capai branch with Git and install Node.js 24.22.1 or later in the Node 24 release line. On Windows, run `SETUP.bat` for the first build, and `START.bat` to run the Electron editor. The source launch scripts still need a Windows runtime check. On Linux, install with `ONNXRUNTIME_NODE_INSTALL=skip npm ci` for CPU use and launch with `npm run dev`.

Initial dependency, runtime and model downloads require network access. The model server and core local workflows use localhost after provisioning.

Capai uses the OpenChatCut project store, timeline, tool schemas and renderer. The existing **Settings → Agent model → llama.cpp (Local)** entry connects the editor chat to an OpenAI-compatible llama.cpp server.

## Start the model

Install a llama.cpp CPU or CUDA build for your operating system. Download **Qwen3 4B Director** or **SmolVLM 256M Vision** under **Settings → Local AI → llama.cpp models**. The manager places each verified model file under `~/.openchatcut/asr-models/<publisher>/<repository>/` (under the user's profile on Windows). If downloading manually, verify the SHA-256 before starting the server.

```text
llama-server --api-key-file /path/to/private-key.txt --no-webui --model /path/to/Qwen3-4B-Instruct-2507-Q4_K_M.gguf --alias capai-director --host 127.0.0.1 --port 8089 --ctx-size 8192 --parallel 1 --n-gpu-layers 0 --jinja
```

Put a random token on a single line in the private key file. Enter the same token in the llama.cpp provider API key field, or set `LLM_LLAMA_CPP_API_KEY` for the CLI. Use `llama-server.exe` and quoted paths on Windows. The example runs on CPU. CUDA offload depends on the installed runtime and available VRAM, including memory already used by the editor. Keep the server bound to loopback.

| Dependency | Source and terms |
| --- | --- |
| OpenChatCut | AGPL-3.0-or-later. See [LICENSE](../LICENSE) and upstream notices. |
| llama.cpp | MIT. See [upstream source and release artifacts](https://github.com/ggml-org/llama.cpp). |
| Qwen3-4B-Instruct-2507 | Apache-2.0. See the [Qwen model card](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507). |
| Q4_K_M GGUF | Apache-2.0 as declared by the [pinned quantization repository](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/tree/a06e946bb6b655725eafa393f4a9745d460374c9). File `Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, 2,497,281,120 bytes. |

GGUF SHA-256

```text
3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597
```

Upstream npm dependencies are pinned by [package-lock.json](../package-lock.json). Before binary distribution, audit the [Remotion license](https://www.remotion.dev/license) for the distributor's organization and the [FFmpeg terms](https://ffmpeg.org/legal.html) for the exact bundled executable and enabled libraries. Source AGPL terms do not determine those third-party distribution terms.

## Use the bounded CLI workflow

Close the target project's editor tab so the CLI can claim its offline edit session. If the app runs in an isolated development profile, pass its library root via `--data-dir`. See the path printed by `npm run dev`.

```sh
npm run occ -- local-edit "Project name" --instruction "Split the first clip at one second"
npm run occ -- local-edit "Project name" --instruction "Split the first clip at one second" --apply
npm run occ -- render "Project name" --resolution 480p --out preview.mp4
```

The CLI validates a new plan on each invocation. Use the app's version history to restore a previous accepted revision. The planner sends clip IDs, track IDs, types and timing to the local model. It supports move, trim, split and remove and leaves inference about footage content to later workflow stages.

Set `LLM_LLAMA_CPP_BASE_URL` or `LLM_LLAMA_CPP_MODEL` to override the saved profile for the CLI. The editor stores these values in its existing per-provider settings.

## Analyze imported footage

Use `occ media ls <project>` to find the asset ID. This example detects scene boundaries and extracts representative frames. Add `--transcribe` after installing **Whisper Small** in the existing **Settings → Local AI** model manager. Use `--language hi`, `--language en`, or `--language auto` for multilingual detection.

```sh
npm run occ -- analyze "Project name" --asset "<asset ID>" --transcribe --language auto
```

The output path points to the analysis manifest and its sibling JPEGs in the active project's cache. With `--json`, standard output contains the manifest. Scene detection returns up to 48 detected changes per asset. One frame per detected range supplies visual evidence. This sample size can miss actions that occur elsewhere in the scene.

To test vision on limited hardware, stop the Director server and launch SmolVLM with llama.cpp on the same loopback port. Use the [pinned Apache-2.0 model files](https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF/tree/b9e4379657e1450d04d02eec8e345667265b0a00).

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `SmolVLM-256M-Instruct-Q8_0.gguf` | 175,054,528 | `2a31195d3769c0b0fd0a4906201666108834848db768af11de1d2cef7cd35e65` |
| `mmproj-SmolVLM-256M-Instruct-Q8_0.gguf` | 103,769,856 | `7e943f7c53f0382a6fc41b6ee0c2def63ba4fded9ab8ed039cc9e2ab905e0edd` |

```sh
llama-server --api-key-file /path/to/private-key.txt --no-webui --model /path/to/vision.gguf --mmproj /path/to/projector.gguf --no-mmproj-offload --alias capai-vision --host 127.0.0.1 --port 8089 --ctx-size 4096 --parallel 1 --n-gpu-layers 0
LLM_LLAMA_CPP_MODEL=capai-vision npm run occ -- analyze "Project name" --asset "<asset ID>" --vision --transcribe
```

Set the model alias in the shell environment before running the command on Windows. The native ASR path uses whisper.cpp v1.9.2 and the [pinned Whisper Small Q5_1 companion](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1). Both are distributed under MIT terms. OpenChatCut verifies the model checksum before transcription.

## Insert B-roll from approved analyzed assets

Run analysis with `--vision` and optionally `--transcribe` for each candidate video. Stop the vision server and start the Director server before selecting cutaways. Select the IDs of the authorized videos from the current project's pool.

```sh
npm run occ -- b-roll "Project name" --assets "asset-id-1,asset-id-2" --instruction "Use a quiet hallway as a cutaway" --at 16s --duration 2s --apply
```

The CLI checks the clip and asset versions, sends the approved scene descriptions and transcript excerpts to the local model, and allows it to abstain. It trims the source window to the requested duration and stages it on a muted overlay track. The existing clip remains on its original track with its original audio. Omit `--apply` to validate the draft and discard it.

This CLI path ranks evidence for up to 32 scenes at a time. The upstream editor's separate local visual semantics pack provides project-wide embedding search. The CLI currently uses scene descriptions and speech evidence, and requires the user to select the authorized candidate assets.
