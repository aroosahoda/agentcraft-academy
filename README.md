# AgentCraft Academy

**Build agents. Level up as you go.** A local-first, game-inspired workshop that turns an agent idea into a practical learning campaign and an independently runnable agent project.

AgentCraft is designed for learners who want to understand agent engineering by building rather than copying an entire codebase. Start with your own objective, choose tools, learn the prerequisites one quest at a time, inspect actual executions, and export the resulting project.

## Quick start

### Requirements

- Node.js **20 or newer** ([download](https://nodejs.org/))
- Git or GitHub Desktop ([Git](https://git-scm.com/), [GitHub Desktop](https://desktop.github.com/))
- A modern web browser

No npm packages, paid API key, database, or model download is required for offline mode.

### Windows (PowerShell), macOS, or Linux

```bash
git clone https://github.com/aroosahoda/agentcraft-academy.git
cd agentcraft-academy
npm start
```

Visit **http://127.0.0.1:4173**. Keep the terminal open while using the application. Stop with Ctrl+C.

**GitHub Desktop + VS Code:** clone this repository in GitHub Desktop, open the cloned folder in VS Code, open its integrated terminal, and run `npm start`.

Run checks:
```bash
npm run check
npm test
```

## How to use the Academy

1. Start a **custom campaign**, or choose **Study Planner**, **Calculator Helper**, or **Research Assistant**.
2. Describe your agent's objective, sample input, and desired output. The app suggests relevant tools.
3. Complete a concept lesson, practical task, and knowledge checkpoint in each quest.
4. Use the **Agent lab** to test the current configuration and see a real execution trace.
5. Complete the evaluation and review the final configuration.
6. Download the standalone project in the **Launch bay**, or publish a new repository through GitHub CLI.

You can maintain multiple campaigns. Progress, XP and configuration are saved in browser localStorage. The Field guide lets you export/import a progress backup or remove a campaign.

## The quest map

| Quest | Learn | Build |
|---|---|---|
| Blueprint | Agent fundamentals and measurable acceptance criteria | Agent goal, input and output |
| The Brain | Model selection, prompts and uncertainty | System instructions, execution mode |
| Toolsmith | Tool contracts, functions and input validation | Tool set, custom JSON rules, real tool test |
| Memory Vault | Working memory, context and basic retrieval | Knowledge lines and memory preferences |
| Orchestrator | Allowlisted planning and bounded execution | Tool-call budget and sample run |
| Trial Grounds | Evaluation and repeatable checks | Input, expected phrase, pass/fail results |
| Trace Detective | Observability and debugging | Inspect actual events and describe diagnostic evidence |
| Launch | Reproducible packaging and publishing | Review and export runnable source and tests |

The roadmap is adapted to the goal, template, selected tools, and learning experience. The foundational sequence stays consistent. Each quest adds a configuration or execution artifact, and edits to earlier configuration invalidate downstream checkpoint completion so you can re-test.

## Example campaigns

- **Study Planner:** turn a learning goal into a practical checklist.
- **Calculator Helper:** execute a simple arithmetic tool and verify the result.
- **Research Assistant:** retrieve relevant source lines from a sample knowledge base.

All starter campaigns are generic examples. Custom campaigns and their progress are stored in the user's browser; the app does not seed personal projects for new users.

A custom campaign can choose from calculator, task planner, knowledge search, timeline investigator, trace analyzer, text analyzer, and a keyword-based custom rule tool. Toolsmith lets you write and test your own safe declarative rules. Extend `engine.mjs` with real domain-specific tools after export.

## Runtime modes

**Offline:** runs actual deterministic tool implementations without an LLM. The prompt is learning configuration only in offline mode. A small heuristic planner selects allowlisted tools and the report presents observations. No claim is made that this mode understands arbitrary natural language or implements a full autonomous agent.

**Optional Ollama:** install [Ollama](https://ollama.com/), then run:

```bash
ollama pull llama3.2:3b
```

Ensure Ollama is running (default port 11434). Open the **local** Academy at http://127.0.0.1:4173 (not the hosted demo). In **The Brain** quest or **Agent lab**, click **Check Ollama connection**, choose Ollama, and enter an exact model name from the installed model list. The local Node server uses Ollama's loopback endpoint and structured JSON tool selection. The runtime validates and caps tool calls and preserves the original evidence, then asks the model to synthesize a grounded report. If model tool selection is malformed or empty, a trace warning identifies the deterministic planner fallback; final synthesis still uses Ollama. It does not silently switch the whole run to offline mode. Test and verify model outputs. Memory is optional and bounded to four recent interactions in the UI.

### Troubleshooting Ollama (Windows)

Open a PowerShell terminal and run:

```powershell
ollama --version
ollama list
Invoke-RestMethod http://127.0.0.1:11434/api/tags
```

If no model is installed, run `ollama pull llama3.2:3b`. If the API is unreachable, start the Ollama desktop app (or run `ollama serve` in another terminal if no server is already running). A port-already-in-use message usually means the service is already running; check the tags endpoint before starting a second server.

Try a small inference directly before running AgentCraft:

```powershell
ollama run llama3.2:3b "Reply with OK"
```

Start AgentCraft with `npm start`, open http://127.0.0.1:4173, and check its model connection. Select the exact model name shown in Agent Lab; it may differ from the default. On first load or CPU-only computers, generation may take time. Each model request has a five-minute timeout; the agent displays planning, tool execution, and report-generation progress. If Ollama reports insufficient memory, use a smaller locally installed model and shorter input. Do not expose Ollama to the public internet.

The hosted preview deliberately does not connect to your computer's model. Export a progress backup from its Field guide and import it in the local app if you began a campaign there. Browser progress is origin-specific: keep using the same localhost/127.0.0.1 address you previously used to preserve existing local progress. After updating the Academy repository, restart its Node server and re-export any previously downloaded agents to use the updated runtime.

## Architecture

```mermaid
flowchart TD
  A[Describe agent] --> B[Campaign config and suggested tools]
  B --> C[Eight interactive quests]
  C --> D[Agent lab]
  D --> E[Bounded planner]
  E --> F[Allowlisted tools]
  F --> G[Observations]
  G --> H[Report and trace]
  H --> I[Evaluation]
  I -->|Revise| C
  I -->|Ready| J[Standalone project ZIP]
  J --> K[Run locally or publish]
```

```text
agentcraft-academy/
├── dist/
│   ├── index.html       # application shell
│   ├── styles.css       # responsive dashboard and game-style UI
│   ├── app.mjs          # state, quests, agent lab, launch bay
│   ├── engine.mjs       # reusable agent runtime and tools
│   ├── lessons.mjs      # concepts, missions, checkpoints
│   └── exporter.mjs     # standalone project and ZIP generator
├── server.mjs           # local static server, Ollama + GitHub CLI API
├── tests/               # dependency-free Node tests
├── package.json
└── README.md
```

The static frontend can be deployed on a static host with `dist/` as the publish directory. Static-only hosting supports offline agent runs, quest progression and ZIP export. It does **not** expose a local Ollama service or GitHub CLI from your computer. Do not expose the local server to public networks.

## Publish your generated agent

### In GitHub Desktop (no GitHub CLI required)

1. Download the agent ZIP and extract it.
2. Open the folder in VS Code. Read its README and run `npm start -- --offline` and `npm test`.
3. Create a new local repository from that folder using GitHub Desktop.
4. Commit the source and choose **Publish repository**.

### Inside the Academy (optional GitHub CLI)

Install [GitHub CLI](https://cli.github.com/), then authenticate in your own terminal:

```bash
gh auth login
gh auth status
```

Open the local Academy, go to Launch bay, and refresh connection. Enter a **new** repository name, choose private or public (private by default), review the exported files, and confirm publishing. The app uses your existing GitHub CLI session to create a new repo and push a commit. It never asks for or stores a token. If the repo name exists, it must be changed; the app does not overwrite existing repositories.

Publishing source code is different from deploying an agent API. The exported agent is a CLI application. You can add a web API or interface and deploy a Node.js service after export.

## Safety, privacy and known limitations

- The app is meant to run on loopback only; its API checks the Host and Origin and writes only known export filenames. GitHub operations require explicit confirmation. No arbitrary generated code is executed by the server.
- Local browser progress, sample inputs, knowledge and optional memory remain on the device. Exported projects contain the configuration and example inputs, **not** memory. Avoid committing private or sensitive data.
- Evaluation comprises output presence, tool budget, tool error and expected phrase checks. These are useful starter checks, not a guarantee of semantic correctness or production quality.
- Video buttons open relevant topic searches; curated documentation links accompany each lesson.
- The MVP supports a bounded library of tools and user-authored keyword rules, not arbitrary external APIs, autonomous coding, full vector RAG, professional trace infrastructure, or automatic cloud deployment for any agent idea. Extend the generated project for those needs.
- Persistent browser state is origin-specific, so a hosted preview and a local setup have separate progress. Export/import a backup to transfer it.
- For contributions, open an issue describing the new tool or quest, implement it with tests, and submit a PR.

Built as a practical learning project for aspiring agent engineers.

## Continue to Advanced Mode (v0.2)

After completing the eight Apprentice quests, select **Advanced path** or **Continue to Advanced Mode**. If you already exported an agent, use **Import existing agent** on the Command center and select its `agent.json`. This adds a new local campaign and marks the foundation as imported (not earned XP); it does not execute uploaded code or overwrite other campaigns.

| Tier | Quests | What you build |
| --- | --- | --- |
| Apprentice | Blueprint through Launch | An independently runnable foundational agent |
| Engineer | Data forge, Domain workshop, Evidence vault, Adaptive workflow | A source-aware runtime with validated structured inputs, domain tool, retrieval and a bounded controller |
| Architect | Benchmark arena, Run archive, Safety gate, Release workshop | A benchmark suite, local run summaries, safety checks, browser app, JSON API and deployment package |

The advanced path selects a domain from your campaign tools and uses your objective and data. You may change the target capability and tool, subject to the allowlisted toolkit. Each lesson has a domain-specific practice task, learning-resource search, runnable checkpoint and XP; later quests unlock after successful checks. Editing an earlier artifact invalidates dependent progress. All campaign settings, samples and run summaries are browser-local. Use synthetic inputs and the backup tool before changing browsers or machines.

**How to use it:** In Data forge, define the next capability and validate 1–20 JSON records with unique `id` and `text`. In Domain workshop, select your tool. In Evidence vault, search terms or use `*` to include all source records explicitly. The controller abstains when evidence is missing and permits only listed tools. For temporal data, the advanced tool preserves source IDs, corrects explicit line offsets and labels unknown offsets; host-clock estimation and cross-source relationships remain coding extensions. In Benchmark arena, review a draft case suite, add a correct expected tool-output phrase, and include an absent-evidence case. All Architect release checks must pass.

Once Engineer is complete, **Download advanced ZIP** gives you the original runtime plus `advanced.mjs`, `advanced.json`, `advanced-cli.mjs`, `advanced.test.mjs` and `ROADMAP.md`. After extracting:

```sh
npm run advanced
npm run advanced -- --file records.json --query "*"
npm run advanced -- --save-summary run-summary.json
npm test
```

The advanced lab runs the same offline module right inside the browser. The original foundation CLI still supports optional local Ollama. The advanced path uses deterministic retrieval and conditional routing, not an autonomous LLM or custom code executing in the browser. The exported roadmap guides additional domain coding and integrations rather than claiming to implement arbitrary custom tools automatically. Engineer exports have a benchmark test skipped until Benchmark arena is passed; Architect exports include the learner's benchmark test. Publishing the advanced bundle via GitHub CLI is optional, requires explicit review, creates a new repository, and never overwrites an existing one. To continue an existing GitHub project, review the upgraded ZIP and merge the desired files using GitHub Desktop.

Review intentional sample inputs and notes before publication; saved run archives and session memory are not included in exported projects. The host remains owner-private and the GitHub source includes no user-specific campaigns.

## Architect release studio (v0.3)

After all 16 quests, **Release studio** runs a seven-check acceptance gate and lets you rehearse the actual versioned request/response contract using the same runtime used in the exported HTTP service. Review the records, output, source IDs, observations and metrics, then download the Architect ZIP.

The Architect export adds a standalone HTTP server, a browser client, a service smoke suite, a Dockerfile and a release guide. Extract the ZIP and run:

```sh
npm run verify
npm run serve
```

Open http://127.0.0.1:8787. Use the synthetic sample, or send your own structured records with a query. The API exposes `GET /healthz`, `GET /api/meta`, `GET /api/contract` and `POST /api/run`. It abstains rather than inventing evidence on no-match requests, bounds tool calls and rejects unapproved configuration fields. The browser lab is a rehearsal; the exported service is the actual HTTP implementation. Learner data and summary archives remain local unless explicitly included in the exported configuration.

Offline mode is the default. Optional local Ollama explanations require `ALLOW_OLLAMA=1`, an installed configured model, and a loopback bind. The model explains the deterministic observations; it cannot invoke tools or override results. Source IDs are structurally validated, not semantic proof. For remote deployment, follow the generated RELEASE.md, configure a strong APP_TOKEN and use HTTPS. Remote mode disables the sample endpoint and Ollama. The package is a tested starting point, not a complete multi-user production security system.

### Interface

The workshop uses native CSS and Web Animations API: staggered screen entrances, cursor-lit cards, a live campaign workflow preview and subtle transitions. Motion patterns are inspired by Motion Primitives and Magic UI; no UI framework, remote animation package or required external service was added. Reduced-motion preferences are respected and the layout adapts to small screens.
