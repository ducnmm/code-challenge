# Problem 6: Scoreboard Module — Architecture Specification

## Overview

This document specifies a **real-time scoreboard module** for a backend API server. The module manages user scores, provides a live-updating top-10 leaderboard, and includes protections against unauthorized score manipulation.

This specification is designed to be handed to a backend engineering team for implementation.

---

## System Architecture Diagram

```mermaid
graph TB
    subgraph Client Layer
        Browser["Browser (User UI)"]
    end

    subgraph API Gateway
        LB["Load Balancer / API Gateway<br/>(Rate Limiting, SSL Termination)"]
    end

    subgraph Application Server
        subgraph Middleware
            Auth["Auth Middleware<br/>(JWT Verification)"]
            RL["Rate Limiter<br/>(Per-User)"]
            IV["Input Validation"]
        end

        subgraph Controllers
            SC["Score Controller"]
        end

        subgraph Services
            SS["Score Service"]
        end
    end

    subgraph Data Layer
        DB[("PostgreSQL<br/>(Source of Truth)")]
        Redis[("Redis<br/>(Leaderboard Cache +<br/>Token Store)")]
        WS["WebSocket Server<br/>(Socket.io)"]
    end

    Browser -->|"HTTPS"| LB
    Browser <-->|"WSS"| WS
    LB --> Auth
    Auth --> RL
    RL --> IV
    IV --> SC
    SC --> SS
    SS --> DB
    SS --> Redis
    SS --> WS
```

---

## Execution Flow

### Flow 1: User Completes an Action → Score Update

```mermaid
sequenceDiagram
    actor User
    participant Client
    participant Gateway as API Gateway
    participant Auth as Auth Middleware
    participant RateLimiter as Rate Limiter
    participant Controller as Score Controller
    participant Service as Score Service
    participant Redis
    participant DB as PostgreSQL
    participant WS as WebSocket

    User->>Client: Completes action
    Client->>Gateway: POST /api/scores/action<br/>{action_token, JWT}

    Gateway->>Auth: Forward request
    
    alt Invalid JWT
        Auth-->>Client: 401 Unauthorized
    end

    Auth->>RateLimiter: Authenticated request

    alt Rate limit exceeded
        RateLimiter-->>Client: 429 Too Many Requests
    end

    RateLimiter->>Controller: Validated request
    Controller->>Service: completeAction(userId, actionToken)

    Service->>Service: Verify HMAC signature
    
    alt Invalid signature
        Service-->>Client: 403 Forbidden
    end

    Service->>Redis: CHECK token:{action_id} exists?
    
    alt Token already used
        Service-->>Client: 403 Token already consumed
    end

    Service->>Redis: SET token:{action_id} EX 300
    
    Service->>DB: BEGIN TRANSACTION
    Service->>DB: UPDATE users SET score = score + 1
    Service->>DB: INSERT INTO action_log
    Service->>DB: COMMIT

    Service->>Redis: ZINCRBY leaderboard userId 1
    Service->>Redis: ZREVRANGE leaderboard 0 9

    Service->>WS: Broadcast "scoreboard:update"<br/>{top10: [...]}

    Service-->>Client: 200 OK {new_score, rank}
```

### Flow 2: Client Subscribes to Live Scoreboard

```mermaid
sequenceDiagram
    actor User
    participant Client
    participant WS as WebSocket Server
    participant Redis

    User->>Client: Opens scoreboard page
    Client->>WS: Connect (WSS + JWT)
    
    WS->>WS: Verify JWT
    
    alt Invalid JWT
        WS-->>Client: Connection rejected
    end

    WS->>WS: Add client to "scoreboard" room
    WS->>Redis: ZREVRANGE leaderboard 0 9
    Redis-->>WS: Current top-10
    WS-->>Client: Initial scoreboard data

    loop On any score change
        WS-->>Client: Event: "scoreboard:update"<br/>{top10: [...]}
    end
```

---

## API Endpoints

### `POST /api/scores/action`

Complete an action and update the user's score.

| Field          | Location | Type   | Required | Description                              |
| -------------- | -------- | ------ | -------- | ---------------------------------------- |
| Authorization  | Header   | string | ✅       | `Bearer <JWT>`                           |
| action_token   | Body     | string | ✅       | HMAC-signed token proving action completion |

**Success Response (200)**:
```json
{
  "success": true,
  "data": {
    "user_id": "u_abc123",
    "new_score": 42,
    "rank": 5
  }
}
```

**Error Responses**:

| Status | Condition                | Body                                    |
| ------ | ------------------------ | --------------------------------------- |
| 401    | Missing/invalid JWT      | `{ "error": "Unauthorized" }`           |
| 403    | Invalid/reused token     | `{ "error": "Action token invalid" }`   |
| 429    | Rate limit exceeded      | `{ "error": "Too many requests" }`      |

---

### `GET /api/scores/top`

Fetch the current top-10 scoreboard. **Public endpoint** (cached).

**Success Response (200)**:
```json
{
  "success": true,
  "data": [
    { "rank": 1, "user_id": "u_xyz", "username": "alice", "score": 150 },
    { "rank": 2, "user_id": "u_abc", "username": "bob",   "score": 120 }
  ],
  "updated_at": "2026-02-27T12:00:00Z"
}
```

---

### `GET /api/scores/me`

Get the authenticated user's score and rank. **Requires JWT**.

**Success Response (200)**:
```json
{
  "success": true,
  "data": {
    "user_id": "u_abc123",
    "score": 42,
    "rank": 5
  }
}
```

---

### WebSocket Event: `scoreboard:update`

Pushed to all connected clients in the `"scoreboard"` room when the top-10 changes.

```json
{
  "event": "scoreboard:update",
  "data": [
    { "rank": 1, "user_id": "u_xyz", "username": "alice", "score": 151 }
  ],
  "timestamp": "2026-02-27T12:00:01Z"
}
```

---

## Security Design

### Threat Model & Mitigations

| Threat                        | Mitigation                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| Unauthenticated requests      | JWT (RS256) required on all score-modifying endpoints                                    |
| Forged action completions     | **Server-signed action tokens** — HMAC-SHA256 with `action_id + user_id + timestamp + secret`. Only the server can create valid tokens. |
| Token replay (double-spend)   | Each `action_id` is stored in Redis with a TTL (5 min). Rejected on second use.          |
| Brute-force / scripted calls  | Per-user rate limiting (e.g., 10 actions/minute) via Redis-backed sliding window.        |
| Direct DB manipulation        | Database credentials are server-side only. No client-facing DB access.                   |
| Stale tokens                  | Tokens embed a timestamp; server rejects tokens older than 5 minutes.                    |
| Man-in-the-middle             | HTTPS/WSS enforced at the gateway level.                                                 |

### Action Token Structure

```
Token = base64url(action_id + user_id + timestamp) + "." + HMAC_SHA256(payload, SERVER_SECRET)
```

The server generates this token when issuing an action to the user. The client presents it back upon completion. This guarantees:

1. The action was genuinely issued by the server (HMAC verification)
2. The action belongs to the authenticated user (`user_id` binding)
3. The action was completed within the time window (timestamp check)
4. The action can only be claimed once (`action_id` uniqueness check in Redis)

---

## Database Schema

### PostgreSQL

```sql
-- Users table
CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username    VARCHAR(50) UNIQUE NOT NULL,
    score       INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Descending index on score for fast top-N queries
CREATE INDEX idx_users_score_desc ON users (score DESC);

-- Action log for auditing and replay prevention
CREATE TABLE action_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_id   VARCHAR(128) NOT NULL UNIQUE,
    score_delta INTEGER NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_action_log_user_id ON action_log (user_id);
CREATE INDEX idx_action_log_created_at ON action_log (created_at);
```

### Redis Data Structures

| Key Pattern                    | Type         | Purpose                           | TTL     |
| ------------------------------ | ------------ | --------------------------------- | ------- |
| `scoreboard:leaderboard`       | Sorted Set   | Real-time leaderboard (score → user) | None  |
| `scoreboard:token:{action_id}` | String ("1") | Replay prevention                 | 300s    |
| `scoreboard:rate:{user_id}`    | Sorted Set   | Sliding window rate limiter       | 60s     |

---

## Technology Recommendations

| Component       | Technology                         | Rationale                                                    |
| --------------- | ---------------------------------- | ------------------------------------------------------------ |
| Database        | PostgreSQL                         | ACID-compliant, robust concurrent write support              |
| Cache / Pub-Sub | Redis 7+                           | O(log N) sorted sets for leaderboard, pub/sub for multi-instance broadcasting |
| Real-time       | Socket.io with Redis adapter       | Auto-reconnection, room management, built-in horizontal scaling via `@socket.io/redis-adapter` |
| Auth            | JWT with RS256                     | Asymmetric keys allow verification without exposing signing key |
| Rate Limiting   | Sliding window via Redis           | Distributed, consistent across all server instances          |
| Framework       | Express.js / Fastify               | Mature ecosystem, TypeScript support                         |

---

## Key Service Pseudo-Code

```typescript
class ScoreService {
  async completeAction(userId: string, actionToken: string): Promise<ScoreResult> {
    // 1. Verify token signature
    const payload = this.verifyToken(actionToken);
    if (payload.userId !== userId) throw new ForbiddenError("Token user mismatch");

    // 2. Check freshness (5-minute window)
    if (Date.now() - payload.timestamp > 5 * 60 * 1000) {
      throw new ForbiddenError("Token expired");
    }

    // 3. Atomic replay check — SET NX with TTL
    const isNew = await redis.set(`scoreboard:token:${payload.actionId}`, "1", "EX", 300, "NX");
    if (!isNew) throw new ConflictError("Action already completed");

    // 4. Update score in a transaction
    await db.transaction(async (tx) => {
      await tx.query("UPDATE users SET score = score + 1, updated_at = NOW() WHERE id = $1", [userId]);
      await tx.query("INSERT INTO action_log (user_id, action_id) VALUES ($1, $2)", [userId, payload.actionId]);
    });

    // 5. Update Redis leaderboard
    await redis.zincrby("scoreboard:leaderboard", 1, userId);

    // 6. Check if top-10 changed & broadcast
    const top10 = await redis.zrevrange("scoreboard:leaderboard", 0, 9, "WITHSCORES");
    this.wsServer.to("scoreboard").emit("scoreboard:update", this.formatLeaderboard(top10));

    // 7. Return result
    const rank = await redis.zrevrank("scoreboard:leaderboard", userId);
    const newScore = await redis.zscore("scoreboard:leaderboard", userId);
    return { userId, newScore: Number(newScore), rank: rank! + 1 };
  }
}
```

---

## Improvement Suggestions

### 1. Optimistic Top-10 Broadcasting
Only broadcast WebSocket updates when the top-10 actually changes. Compare pre/post leaderboard state before emitting — reduces unnecessary network traffic.

### 2. Score History & Anomaly Detection
Add a `score_history` table for time-series tracking. Use statistical analysis (e.g., Z-score on score velocity) to flag accounts with suspicious scoring patterns. Alert or auto-suspend flagged accounts.

### 3. Horizontal Scaling
Use `@socket.io/redis-adapter` so multiple app server instances share WebSocket state. All instances receive score broadcasts via Redis pub/sub.

```mermaid
graph LR
    App1["App Server 1"] <--> Redis[("Redis Pub/Sub")]
    App2["App Server 2"] <--> Redis
    App3["App Server 3"] <--> Redis
    App1 -.->|WSS| C1["Client A"]
    App2 -.->|WSS| C2["Client B"]
    App3 -.->|WSS| C3["Client C"]
```

### 4. Graceful Degradation
If Redis is unavailable, fall back to PostgreSQL queries for the leaderboard. Use a circuit breaker pattern (e.g., `opossum`) to detect Redis failures and automatically switch strategies.

### 5. CDN / Edge Caching
Cache `GET /api/scores/top` at the CDN level with a short TTL (2–5 seconds). This absorbs traffic spikes without hitting the origin. Use `Cache-Control: public, max-age=2` and `ETag` headers.

### 6. Extended Leaderboard Pagination
Provide `GET /api/scores/leaderboard?page=2&limit=50` for users who want to see rankings beyond the top 10. Use Redis `ZREVRANGE` with offset for O(log N + M) performance.

### 7. Seasonal Competitions
Snapshot the leaderboard at the end of each "season" into a `seasons` table. Reset scores for the new season while preserving historical data. Allow querying past season results via `GET /api/scores/seasons/:id`.

### 8. Monitoring & Observability
- **Metrics**: Track `score_updates_total`, `leaderboard_broadcast_duration_ms`, `action_token_rejection_rate` via Prometheus.
- **Tracing**: Add distributed tracing (OpenTelemetry) across API → Service → DB/Redis calls.
- **Alerting**: Alert on spike in token rejections (possible attack), latency P99 > 200ms, or Redis connection failures.
