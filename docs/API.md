# API Reference

Base URL: `/api/v1`. Interactive Swagger UI: `/api/docs`. For a full
request/response JSON example per endpoint (captured against the seeded
demo data), see [API_EXAMPLES.md](API_EXAMPLES.md).

All responses are wrapped as `{ "success": true, "data": ... }` on success,
or `{ "success": false, "statusCode", "path", "timestamp", "message" }` on
error. Every endpoint requires a valid `Authorization: Bearer <token>`
header unless marked **Public**. Endpoints marked with a role require the
authenticated user to have that role; endpoints marked "owner/admin" also
enforce resource-level ownership in the service layer (see
[SECURITY.md](SECURITY.md)).

## Auth (`/auth`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register as STUDENT or TEACHER (ADMIN cannot self-register). |
| POST | `/auth/login` | Public | Returns an access token; sets an httpOnly refresh-token cookie. |
| POST | `/auth/refresh` | Public (cookie) | Rotates the refresh token, returns a new access token. |
| POST | `/auth/logout` | Public (cookie) | Revokes the current refresh token. |
| GET | `/auth/me` | Any | Current authenticated user. |

## Users (`/users`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/users/me` | Any | Current user + profile. |
| GET | `/users/me/profile` | Any | Current user's profile only. |
| PATCH | `/users/me` | Any | Update own profile fields. |
| GET | `/users` | ADMIN | Paginated list of all users. |
| PATCH | `/users/:id/status` | ADMIN | Suspend/reactivate/delete-flag a user. |

## Grades & Topics (`/grades`, `/topics`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/grades`, `/topics` | Any | List. |
| GET | `/grades/:id`, `/topics/:id` | Any | Detail. |
| POST / PATCH / DELETE | `/grades`, `/topics` | ADMIN | Manage reference data. |

## Vocabulary (`/vocabulary-sets`, `/vocabulary-cards`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/vocabulary-sets` | Any | Paginated/search/filter (`gradeId`, `topicId`, `status`, `visibility`, `search`). Visibility-scoped: non-admins see `PUBLIC`+`PUBLISHED` sets plus their own. |
| GET | `/vocabulary-sets/:id` | Any | Detail with ordered cards. Same visibility scope. |
| POST | `/vocabulary-sets` | TEACHER/ADMIN | Create (owner forced to caller). |
| PATCH | `/vocabulary-sets/:id` | owner/admin | Update; publishing requires ≥1 card. |
| DELETE | `/vocabulary-sets/:id` | owner/admin | Soft delete. |
| POST | `/vocabulary-sets/:id/cards` | owner/admin | Add a card to the set. |
| DELETE | `/vocabulary-sets/:id/cards/:cardId` | owner/admin | Remove a card from the set. |
| GET | `/vocabulary-cards` | Any | Paginated/search by word. |
| GET | `/vocabulary-cards/:id` | Any | Detail. |
| POST | `/vocabulary-cards` | TEACHER/ADMIN | Create (reusable across sets). |
| PATCH / DELETE | `/vocabulary-cards/:id` | creator/admin | Update / soft delete. |

## Learning (`/learning`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/learning/sessions` | STUDENT | Start a session (optional `assignmentId`, membership-checked). |
| GET | `/learning/sessions` | Any | My sessions. |
| POST | `/learning/sessions/:id/end` | Any | End a session I own. |
| GET | `/learning/progress` | Any | My progress (`vocabularySetId`, `status` filters). |
| GET | `/learning/due-reviews` | Any | My due cards (`nextReviewAt <= now`). |
| POST | `/learning/reviews` | Any | Submit a review result; drives spaced repetition. Supports `idempotencyKey`. |
| GET | `/learning/history` | Any | My review log history. |

## Classrooms (`/classrooms`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/classrooms` | TEACHER/ADMIN | Create; generates a unique invite code. |
| GET | `/classrooms` | Any | Teachers see owned classrooms, students see joined ones, admin sees all. |
| GET | `/classrooms/:id` | owner/member/admin | Detail. |
| PATCH | `/classrooms/:id` | owner/admin | Update name/description/`isArchived`. |
| POST | `/classrooms/join` | STUDENT | Join via invite code; blocked if archived. |
| GET | `/classrooms/:id/students` | owner/admin | Active members. |
| DELETE | `/classrooms/:id/members/:studentId` | owner/admin | Soft-remove a member. |

## Assignments (`/assignments`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/assignments` | TEACHER/ADMIN | Assign a set to a classroom; auto-creates one submission per active member (transaction) + notifies them. |
| GET | `/assignments` | Any | Scoped by role (owner / classroom member / admin). |
| GET | `/assignments/:id` | owner/member/admin | Detail. |
| PATCH | `/assignments/:id` | owner/admin | Update title/start/due dates. |
| GET | `/assignments/:id/submissions` | owner/admin | All submissions for the assignment. |
| POST | `/assignments/:id/start` | STUDENT | Start my submission (checks membership + due window). |
| POST | `/assignments/:id/complete` | STUDENT | Complete my submission; score pulled from my submitted quiz attempt (never client-supplied); awards XP exactly once. |

## Quizzes (`/quizzes`, `/quiz-attempts`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/quizzes` | TEACHER/ADMIN | Create with nested questions/options. |
| GET | `/quizzes` | Any | Scoped (own / classroom member via assignment / public practice quiz). |
| GET | `/quizzes/:id` | Any (scoped) | Detail; `isCorrect` on options is stripped for non-owners. |
| POST | `/quizzes/:id/attempts` | STUDENT | Start an attempt; snapshots `totalQuestions`. |
| POST | `/quiz-attempts/:id/answers/:questionId` | STUDENT (owner) | Submit/replace one answer; correctness computed server-side. |
| POST | `/quiz-attempts/:id/submit` | STUDENT (owner) | Finalize, score, and award XP (idempotent). |
| GET | `/quiz-attempts/:id/result` | owner/quiz-owner/admin | Full result with correct answers revealed. |

## Gamification (`/gamification`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/gamification/me` | Any | XP, level, streaks, unlocked achievements. |

## Analytics (`/analytics`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/analytics/student/me` | STUDENT | My own progress/assignment/quiz aggregates. |
| GET | `/analytics/classrooms/:id` | owner/admin | Classroom-level aggregates. |
| GET | `/analytics/classrooms/:id/students` | owner/admin | Per-student breakdown within a classroom. |

## Notifications (`/notifications`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/notifications` | Any | My notifications, paginated. |
| PATCH | `/notifications/:id/read` | Any (owner) | Mark as read. |

## Health (`/health`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/health` | Public | Liveness. |
| GET | `/health/ready` | Public | Readiness (pings the database). |

## Pagination query shape

Most list endpoints accept: `page` (default 1), `limit` (default 20, max
100), `search`, `sortOrder` (`asc`/`desc`). Responses use:

```json
{ "items": [...], "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 0 } }
```
