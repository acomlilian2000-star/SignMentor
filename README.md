# SignMentor

SignMentor is a Next.js App Router learning studio by SignBridge Labs. It includes a beginner introductions curriculum, an animated SVG practice stage, proactive coaching, custom lesson generation, and a local profile store.

## Run locally

1. Install Node.js 20.9 or newer.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and add an OpenAI API key if you want to use OpenAI. Without one, the app tries local Ollama and then uses its deterministic offline fallback.
4. Start the development server with `npm run dev`, then open `http://localhost:3000`.

The local Ollama defaults are `http://localhost:11434` and `llama3.2:3b`. Change them with `OLLAMA_BASE_URL` and `OLLAMA_MODEL`.

## Accounts

Create an account with an email address and a password of at least 6 characters, or sign in with those credentials. Passwords are stored as salted `scrypt` hashes; the API returns learner profiles without password hashes. Use **Launch Instant Demo** to open the built-in `demo@signmentor.ai` classroom without creating credentials.

## Validation

- `npm run typecheck` checks the TypeScript application.
- `npm run build` creates the production build.

Profile data is written to `data/users.json` when the runtime filesystem permits it. The directory is created on demand and ignored by Git; if storage is read-only, profiles remain available in memory for the lifetime of the process.

## Learning note

Sign languages are complete natural languages with regional and community variation. SignMentor's visual examples and generated custom lessons are practice aids, not authoritative instruction. Learners should also seek Deaf-led teaching and local community resources.
