# QuizArena

**A real-time multiplayer quiz platform built with the MERN stack and Socket.IO.**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)

QuizArena lets an authenticated host create a quiz, review automatically selected questions or write custom questions, and open a lobby. Authenticated participants enter a six-digit code, choose a display name and compete in timed rounds. The server calculates scores, publishes round statistics and stores completed results in MongoDB.

The interface is primarily in French. This is a development project; the current security changes require full integration testing before public deployment.

## Features

- Account registration with email verification, sign-in, session refresh and logout.
- Optional Google OAuth and password recovery (external credentials required).
- Configurable quiz creation, difficulty levels, categories and player capacity.
- Automatic question sampling with review and replacement, or manual question creation.
- Real-time lobbies, host controls, timed multiple-choice rounds and player feedback.
- Server-side scoring, answer distributions, session rankings, result history and an aggregate leaderboard.
- Server-enforced session ownership, membership, input validation and request limits.

## Architecture

```mermaid
flowchart TD
  Host[Host] --> React[React frontend]
  Player[Players] --> React
  React <-->|REST and cookies| Express[Express API]
  React <-->|Authenticated real-time events| Socket[Socket.IO game engine]
  Express --> Auth[Authentication and authorization]
  Express --> DB[(MongoDB)]
  Auth --> DB
  Socket --> DB
  Socket --> State[In-memory active sessions]
  Auth --> Mail[Gmail SMTP]
  Auth --> Google[Google OAuth]
```

The backend uses Express, Mongoose, Socket.IO, bcrypt, JWT, Nodemailer and the Google authentication library. The frontend uses React, React Router, Axios, Socket.IO Client, Recharts and Tailwind CSS.

## Getting started

Requirements: Git, Node.js 22 (used for the local unit tests), npm, MongoDB and a Gmail account/app password for registration and recovery. Google OAuth credentials are optional.

```bash
git clone https://github.com/ZouCherif/QuizArena.git
cd QuizArena
```

Create `backend/.env` and `frontend/.env` using their respective `.env.example` files. Generate a strong access-token signing secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Backend settings:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URI` | MongoDB connection string |
| `ACCESS_TOKEN_SECRET` | Random JWT signing secret, at least 32 characters |
| `PORT` | Backend port (3500 by default) |
| `NODE_ENV` | Set to `production` when served over HTTPS |
| `ALLOWED_ORIGINS` | Comma-separated browser origins |
| `FRONTEND_URL` | Frontend URL used in reset emails |
| `SEND_EMAIL`, `EMAIL_PWD` | Gmail address and app password |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google OAuth credentials |

Frontend settings:

| Variable | Purpose |
| --- | --- |
| `REACT_APP_API_URL` | Backend URL (defaults to `http://localhost:3500`) |
| `REACT_APP_GOOGLE_CLIENT_ID` | Optional Google OAuth client ID |

Do not commit `.env` files. Use `localhost` consistently for the frontend and backend in local development. Production must use HTTPS and a same-site frontend/backend deployment; cross-site cookie authentication is intentionally unsupported by this configuration.

In one terminal:

```bash
cd backend
npm ci
node server.js
```

In another:

```bash
cd frontend
npm ci
npm start
```

Open <http://localhost:3000>. Register and verify an account, then create a quiz. For a first game, select manual creation or populate the question bank before using automatic selection. Use two different accounts in separate browser profiles to test hosting and playing.

### Example question bank document

Insert an example into the `questions` collection in the database referenced by `DATABASE_URI` (or create questions from the UI):

```javascript
// mongosh; select the configured database first.
db.questions.insertOne({
  category: "Science",
  difficulty: "Facile",
  question: "Which planet is known as the Red Planet?",
  options: ["Earth", "Mars", "Venus", "Jupiter"],
  correct_answer: "Mars"
});
```

Automatic selection requires sufficient questions for each requested category/difficulty group. Manual questions are owned by their creator.

## Game flow

```mermaid
sequenceDiagram
  participant H as Host
  participant S as Server
  participant P as Player
  H->>S: Create and configure quiz via REST
  H->>S: Create session (authenticated socket)
  P->>S: Resolve six-digit code via REST
  P->>S: Join session (code and display name)
  S-->>H: Updated lobby
  H->>S: Start quiz
  loop Each round
    S-->>P: Public question and deadline
    S-->>H: Public question and deadline
    P->>S: Submit answer with round index
    S-->>P: Answer accepted / result
    S-->>H: Round distribution and ranking
    H->>S: Next question
  end
  S->>S: Persist final results
  S-->>H: Finish
  S-->>P: Finish
```

A correct answer earns `round(100 × (1 − elapsed_ms / 20000))` points during the 20-second round. Incorrect, unanswered and late responses earn zero. The server controls the elapsed time, validates the round and prevents duplicate submissions. A round ends when its deadline expires or all connected participants have answered.

## REST API overview

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/register/getVerificationCode` | Send verification code |
| POST | `/register/verifyCode` | Exchange code for one-time registration proof |
| POST | `/register` | Create verified account |
| POST | `/login` | Authenticate |
| POST | `/login/googleOAuth` | Google authorization-code exchange |
| GET | `/login/me` | Current authenticated account |
| POST | `/login/refreshAccessToken` | Rotate refresh token |
| POST | `/login/forgotPassword` | Request password reset |
| POST | `/login/resetPassword/:token` | Reset password |
| POST | `/logout` | Revoke session |
| POST | `/questions` | Generate draft quiz |
| POST | `/questions/single` | Replace a question |
| POST | `/questions/save` | Save owned draft question selection |
| POST | `/questions/manual` | Create a custom quiz |
| GET | `/join/:sessionCode` | Resolve live session code |
| GET | `/join/getCode/:id` | Retrieve owned session code |
| GET | `/history` | List accessible completed games |
| GET | `/history/session/:id` | Read results as a participant or host |
| GET | `/ranking` | Public aggregate leaderboard (username and score only) |

All quiz, join and history endpoints require a valid session cookie. The Socket.IO connection is authenticated separately.

## Socket.IO events

| Direction | Event | Description |
| --- | --- | --- |
| Client → server | `create session` | Open or resume an owned session |
| Client → server | `join session` | Enter a lobby with a valid code |
| Client → server | `start quiz` | Host starts game |
| Client → server | `submit answer` | Player submits an answer for a specific round |
| Client → server | `next question` | Host advances after results |
| Server → client | `session created`, `session joined` | Lobby state |
| Server → client | `player joined`, `player left` | Updated lobby |
| Server → client | `quiz started`, `question` | Round start and public question |
| Server → client | `answer accepted`, `answered` | Player and host notifications |
| Server → client | `stop`, `result`, `results` | Round closure and statistics |
| Server → client | `finish`, `session closed` | Session completion or closure |

The server persists completed results before sending `finish`; clients do not instruct it to store arbitrary game data.

## Project structure

```text
backend/
├── config/          Environment and CORS configuration
├── controllers/     REST request handlers
├── middlewares/     Authentication, request limits and error handling
├── models/          Mongoose schemas
├── routes/          API routes
├── services/        Authentication helpers and game engine
├── tests/           Node.js unit and simulated game tests
└── server.js        Application entry point
frontend/
├── public/
└── src/
    ├── components/  Authentication, lobby and game components
    ├── context/     Account state
    ├── pages/       Quiz creation, play, ranking and history
    └── utils/       Axios API client
```

## Security and verification

[![Backend tests](https://github.com/ZouCherif/QuizArena/actions/workflows/backend-tests.yml/badge.svg)](https://github.com/ZouCherif/QuizArena/actions/workflows/backend-tests.yml)

GitHub Actions runs the existing Node.js 22 unit and simulated game tests on pull requests and pushes to main. This CI baseline does not cover browser/database integration or dependency auditing.

- Passwords are bcrypt-hashed. Access tokens use signed JWTs and HttpOnly cookies; refresh tokens are random, hashed at rest and rotated.
- Email verification uses cryptographic codes, expiry, attempt limits and one-time proofs. Password-reset tokens are hashed and expire.
- Only the session owner can perform host actions. Players must be authenticated and provide the session code; answers are tied to the active round.
- No correct answer or internal question ID is included in the live question payload. Aggregate rankings omit private account fields.
- In-memory request/event limits, CORS allowlists and server-side validation are included. Production requires HTTPS and additional operational controls.

Run the dependency-free local tests on Node.js 22:

```bash
cd backend
node --test tests/*.test.js
```

The simulated game tests cover authorization, capacity, round identity, duplicate and late answers, scoring and persistence calls. They do not replace integration tests with MongoDB and real browsers.

## Known limitations and deployment notes

- Active sessions and rate limits are process-local. Use a single backend instance; distributed state, shared rate limits and recovery require further development.
- Public/private quiz type is stored as metadata; participation still requires a code. Public discovery/search is not implemented.
- The shared question bank is accessible to authenticated quiz creators. For high-stakes competition, use controlled question access and a dedicated role model.
- Current authentication permits one refreshable session per account. A new login invalidates previous sessions. Use separate accounts to test multiplayer.
- Existing quiz and result records without ownership information are not automatically made accessible. Back up and review the database before migrating; legacy duplicate result IDs may require cleanup before a unique index can be created.
- Existing accounts may need to sign in again; older tokens are incompatible. Review case-normalization of legacy email addresses. No automatic account merging is performed for Google sign-in.
- The dependency lockfiles have not been upgraded or audited as part of this change. Run `npm audit`, resolve relevant findings, and perform full integration tests before deployment.

## Author

[ZouCherif](https://github.com/ZouCherif)

No repository-wide license has been confirmed.
