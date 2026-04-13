# Nakama Tic-Tac-Toe Server

Server-authoritative Tic-Tac-Toe backend built on Nakama runtime (TypeScript).

## Features

- Server-authoritative match loop and move validation
- Quick matchmaking (`find_or_create_match`)
- Room APIs:
  - `create_room`
  - `list_rooms`
  - `join_room`
- Dockerized local stack (`nakama` + `postgres`)

## RPC Contract

- `find_or_create_match`  
  Request: `{}`  
  Response: `{ "matchId": "<id>" }`

- `create_room`  
  Request: `{ "roomName": "My Room" }`  
  Response: `{ "matchId": "<id>" }`

- `list_rooms`  
  Request: `{}`  
  Response:
  `{ "rooms": [{ "matchId": "...", "playerCount": 1, "maxPlayers": 2, "label": "tictactoe" }] }`

- `join_room`  
  Request: `{ "matchId": "<id>" }`  
  Response: `{ "matchId": "<id>" }`

## Local Development

### Prerequisites

- Docker + Docker Compose
- Node.js 18+ and npm

### Run

1. Build runtime bundle:
   - `npm install`
   - `npm run build`
2. Start services:
   - `docker compose up --build`
3. Verify Nakama:
   - `http://localhost:7350/`

Nakama uses server key `defaultkey` from `local.yml`.

## Cloud Deployment Notes

Use the same container strategy in production:

1. Build and push custom Nakama image (includes runtime JS module).
2. Provision Postgres (managed DB preferred).
3. Set persistent volume for Nakama data when needed.
4. Run migration before app startup:
   - `/nakama/nakama migrate up --database.address ...`
5. Expose ports:
   - `7350` (HTTP/API), `7351` (gRPC), `7349` (console if required)
6. Configure environment-level secrets:
   - DB credentials
   - server key
7. Add health checks on `GET /` for `7350`.

## Deployment Checklist

- [ ] Runtime bundle builds without TypeScript errors
- [ ] `find_or_create_match`, `create_room`, `list_rooms`, `join_room` registered on startup
- [ ] Two players can join and game starts automatically
- [ ] Invalid moves are rejected server-side
- [ ] Disconnect during active game emits game-over event
- [ ] Frontend points to production Nakama host/port
- [ ] Public endpoint reachable over HTTPS (recommended)