# API Examples (Request & Response)

Companion to [API.md](API.md) (quick-reference table) and
[AUTHENTICATION.md](AUTHENTICATION.md) (auth model). This file gives a
copy-pasteable request/response example for every endpoint, captured live
against the seeded demo data, so the front-end can integrate without
guessing field names.

**Base URL:** `http://localhost:4000/api/v1` (local) — swap in your deployed
URL in production.

**Every response is wrapped:**
```json
// success
{ "success": true, "data": /* endpoint-specific shape below */ }

// error
{ "success": false, "statusCode": 404, "path": "/api/v1/...", "timestamp": "...", "message": "..." }
```
`message` is a string for most errors, but an **array of strings** for
`class-validator` body-validation failures (400) — see
[Validation errors](#validation-errors) below.

**Auth header** (all endpoints except those marked Public):
```
Authorization: Bearer <accessToken>
```

**Demo credentials** used in every example below — see
[DEVELOPMENT_GUIDE.md](DEVELOPMENT_GUIDE.md) for the full list:
- Student: `duy.anh@stde.local` / `Demo@12345`
- Teacher: `thu.trang@stde.local` / `Demo@12345`
- Admin: `admin@stde.local` / `Demo@12345`

---

## Table of contents

- [Auth](#auth)
- [Users](#users)
- [Grades](#grades)
- [Topics](#topics)
- [Vocabulary Sets](#vocabulary-sets)
- [Vocabulary Cards](#vocabulary-cards)
- [Learning](#learning)
- [Classrooms](#classrooms)
- [Assignments](#assignments)
- [Quizzes](#quizzes)
- [Quiz Attempts](#quiz-attempts)
- [Gamification](#gamification)
- [Analytics](#analytics)
- [Notifications](#notifications)
- [Health](#health)
- [Validation errors](#validation-errors)

---

## Auth

### POST /auth/register — Public

Register a STUDENT or TEACHER. `role` defaults to `STUDENT` if omitted;
`ADMIN` is rejected. `gradeLevel` (6–9) only makes sense for students.

**Request**
```json
{
  "email": "newstudent@example.com",
  "password": "Secret123",
  "fullName": "Nguyen Van A",
  "role": "STUDENT",
  "gradeLevel": 7
}
```

**Response** `201`
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "a70cbba3-68b4-464c-a5eb-f62202ca7487",
      "email": "newstudent@example.com",
      "role": "STUDENT",
      "fullName": "Nguyen Van A"
    }
  }
}
```
Also sets a `Set-Cookie: refresh_token=...; Path=/api/v1/auth; HttpOnly; SameSite=Lax` header. Browser clients must send requests with `credentials: 'include'` to receive/send this cookie.

Password must be ≥8 chars with at least one letter and one number, or you get a [validation error](#validation-errors). Registering with an email that already exists returns `409 Conflict`.

### POST /auth/login — Public

**Request**
```json
{ "email": "duy.anh@stde.local", "password": "Demo@12345" }
```

**Response** `201` — same shape as register:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
      "email": "duy.anh@stde.local",
      "role": "STUDENT",
      "fullName": "Nguyễn Trần Duy Anh"
    }
  }
}
```
Wrong password or unknown email both return the same `401`:
```json
{ "success": false, "statusCode": 401, "path": "/api/v1/auth/login", "timestamp": "...", "message": "Invalid email or password" }
```

### POST /auth/refresh — Public (requires the `refresh_token` cookie)

No body. The browser sends the cookie automatically if `credentials:
'include'` is set; non-browser clients must forward the `Cookie` header
manually.

**Response** `201` — new access token + rotated refresh cookie, same shape as login. Calling it again with the **old** (now-rotated) cookie returns:
```json
{ "success": false, "statusCode": 401, "path": "/api/v1/auth/refresh", "timestamp": "...", "message": "Refresh token has already been used" }
```

### POST /auth/logout — Public (cookie)

No body. **Response** `204 No Content` (empty body). Clears the refresh cookie.

### GET /auth/me

**Response** `200`
```json
{
  "success": true,
  "data": {
    "id": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "email": "duy.anh@stde.local",
    "role": "STUDENT",
    "fullName": "Nguyễn Trần Duy Anh"
  }
}
```

---

## Users

### GET /users/me

**Response** `200`
```json
{
  "success": true,
  "data": {
    "id": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "email": "duy.anh@stde.local",
    "role": "STUDENT",
    "status": "ACTIVE",
    "createdAt": "2026-11-27T04:15:03.961Z",
    "profile": {
      "fullName": "Nguyễn Trần Duy Anh",
      "avatarUrl": null,
      "dateOfBirth": null,
      "gradeLevel": 7,
      "school": "THCS Chu Văn An",
      "bio": null
    }
  }
}
```

### GET /users/me/profile

**Response** `200` — just the `profile` object from above:
```json
{
  "success": true,
  "data": {
    "fullName": "Nguyễn Trần Duy Anh",
    "avatarUrl": null,
    "dateOfBirth": null,
    "gradeLevel": 7,
    "school": "THCS Chu Văn An",
    "bio": null
  }
}
```

### PATCH /users/me

All fields optional; only send what changed.

**Request**
```json
{ "bio": "I love learning English!", "school": "THCS Chu Văn An" }
```

**Response** `200` — same shape as `GET /users/me` with updated fields.

### GET /users — ADMIN only

Paginated. Query: `page`, `limit`, `search`, `sortOrder` (all optional).

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
        "email": "duy.anh@stde.local",
        "role": "STUDENT",
        "status": "ACTIVE",
        "createdAt": "2026-11-27T04:15:03.961Z",
        "profile": { "fullName": "Nguyễn Trần Duy Anh", "avatarUrl": null, "dateOfBirth": null, "gradeLevel": 7, "school": "THCS Chu Văn An", "bio": null }
      }
    ],
    "meta": { "total": 13, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### PATCH /users/:id/status — ADMIN only

**Request**
```json
{ "status": "SUSPENDED" }
```
`status` is one of `ACTIVE`, `SUSPENDED`, `DELETED`.

**Response** `200` — the updated user, same shape as a `GET /users` item.

---

## Grades

Reference data. `GET` is open to any authenticated role; mutations are ADMIN only.

### GET /grades

**Response** `200` — **not paginated**, a plain array:
```json
{
  "success": true,
  "data": [
    { "id": "b8e3b5cc-e392-4f46-ba92-f24743c32c5e", "level": 6, "name": "Grade 6", "createdAt": "...", "updatedAt": "..." },
    { "id": "f60fafd6-e42c-423b-be2f-7ee2029c3053", "level": 7, "name": "Grade 7", "createdAt": "...", "updatedAt": "..." },
    { "id": "f9b02746-546e-4f7f-9aff-330cf83ab999", "level": 8, "name": "Grade 8", "createdAt": "...", "updatedAt": "..." },
    { "id": "74c023b2-f019-4a2e-b802-9b12f5268de8", "level": 9, "name": "Grade 9", "createdAt": "...", "updatedAt": "..." }
  ]
}
```

### GET /grades/:id — same shape as one item above.

### POST /grades — ADMIN

**Request**
```json
{ "level": 6, "name": "Grade 6" }
```
**Response** `201` — the created grade. Duplicate `level` → `409`.

### PATCH /grades/:id — ADMIN
**Request:** `{ "name": "Lớp 6" }` → **Response** `200`, updated grade.

### DELETE /grades/:id — ADMIN
**Response** `204 No Content`.

---

## Topics

Same pattern as Grades, with a `slug` instead of `level`.

### GET /topics

**Response** `200` — plain array:
```json
{
  "success": true,
  "data": [
    { "id": "...", "name": "Family", "slug": "family", "createdAt": "...", "updatedAt": "..." },
    { "id": "...", "name": "Health and Nutrition", "slug": "health-nutrition", "createdAt": "...", "updatedAt": "..." }
  ]
}
```

### POST /topics — ADMIN
**Request**
```json
{ "name": "Hobbies", "slug": "hobbies" }
```
`slug` must be lowercase, alphanumeric, hyphen-separated (e.g. `health-nutrition`). **Response** `201`, the created topic.

### PATCH /topics/:id — ADMIN / DELETE /topics/:id — ADMIN
Same pattern as Grades.

---

## Vocabulary Sets

Visibility rule: non-admins see `PUBLIC`+`PUBLISHED` sets plus their own (any status/visibility).

### GET /vocabulary-sets

Query (all optional): `page`, `limit`, `search`, `sortOrder`, `gradeId`, `topicId`, `status` (`DRAFT`|`PUBLISHED`|`ARCHIVED`), `visibility` (`PUBLIC`|`PRIVATE`).

```
GET /vocabulary-sets?search=Healthy&limit=2
```

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-010000000001",
        "title": "Unit 2: Healthy Living - Sống Khỏe & Dinh Dưỡng",
        "description": "Trọn bộ từ vựng cốt lõi về chế độ ăn uống lành mạnh, dinh dưỡng và thói quen thể chất, chuẩn sách Global Success Lớp 7.",
        "gradeId": "f60fafd6-e42c-423b-be2f-7ee2029c3053",
        "topicId": "6168c5e8-e7f5-411e-b414-faaa4c0952e2",
        "ownerId": "ea28d9f2-f08c-454d-a187-079bebe5a69e",
        "visibility": "PUBLIC",
        "status": "PUBLISHED",
        "createdAt": "2026-11-27T04:15:13.007Z",
        "updatedAt": "2026-11-27T04:15:13.007Z",
        "deletedAt": null,
        "grade": { "id": "f60fafd6-e42c-423b-be2f-7ee2029c3053", "level": 7, "name": "Grade 7", "createdAt": "...", "updatedAt": "..." },
        "topic": { "id": "6168c5e8-e7f5-411e-b414-faaa4c0952e2", "name": "Health and Nutrition", "slug": "health-nutrition", "createdAt": "...", "updatedAt": "..." },
        "_count": { "setCards": 12 }
      }
    ],
    "meta": { "total": 1, "page": 1, "limit": 2, "totalPages": 1 }
  }
}
```
Note: list items include `_count.setCards` (card count) but **not** the cards themselves — fetch the detail endpoint for the ordered card list.

### GET /vocabulary-sets/:id

Returns the set **with its ordered cards**. 403 if private/unowned and you're not an admin.

**Response** `200` (cards truncated to 2 of 12 for brevity — real response includes all 12 in `order`):
```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-010000000001",
    "title": "Unit 2: Healthy Living - Sống Khỏe & Dinh Dưỡng",
    "description": "...",
    "gradeId": "f60fafd6-e42c-423b-be2f-7ee2029c3053",
    "topicId": "6168c5e8-e7f5-411e-b414-faaa4c0952e2",
    "ownerId": "ea28d9f2-f08c-454d-a187-079bebe5a69e",
    "visibility": "PUBLIC",
    "status": "PUBLISHED",
    "createdAt": "2026-11-27T04:15:13.007Z",
    "updatedAt": "2026-11-27T04:15:13.007Z",
    "deletedAt": null,
    "grade": { "id": "f60fafd6-e42c-423b-be2f-7ee2029c3053", "level": 7, "name": "Grade 7" },
    "topic": { "id": "6168c5e8-e7f5-411e-b414-faaa4c0952e2", "name": "Health and Nutrition", "slug": "health-nutrition" },
    "setCards": [
      {
        "id": "...",
        "vocabularySetId": "00000000-0000-4000-8000-010000000001",
        "vocabularyCardId": "00000000-0000-4000-8000-020000000100",
        "order": 0,
        "createdAt": "...",
        "vocabularyCard": {
          "id": "00000000-0000-4000-8000-020000000100",
          "word": "calorie",
          "phonetic": "/ˈkæləri/",
          "meaningVi": "lượng calo, năng lượng từ thức ăn",
          "definitionEn": "A unit of energy supplied by food.",
          "exampleEn": "Running for 30 minutes burns around 300 calories.",
          "exampleVi": "Chạy bộ trong 30 phút tiêu hao khoảng 300 calo.",
          "imageUrl": null,
          "audioUrl": null,
          "createdById": "ea28d9f2-f08c-454d-a187-079bebe5a69e",
          "createdAt": "...", "updatedAt": "...", "deletedAt": null
        }
      },
      {
        "id": "...",
        "vocabularySetId": "00000000-0000-4000-8000-010000000001",
        "vocabularyCardId": "00000000-0000-4000-8000-020000000101",
        "order": 1,
        "createdAt": "...",
        "vocabularyCard": { "id": "00000000-0000-4000-8000-020000000101", "word": "nutrient", "phonetic": "/ˈnjuːtriənt/", "meaningVi": "chất dinh dưỡng, dưỡng chất thiết yếu", "...": "..." }
      }
    ]
  }
}
```

### POST /vocabulary-sets — TEACHER/ADMIN

`ownerId` is never accepted from the client — it's always the caller.

**Request**
```json
{
  "title": "My New Vocabulary Set",
  "description": "Optional description",
  "gradeId": "f60fafd6-e42c-423b-be2f-7ee2029c3053",
  "topicId": "6168c5e8-e7f5-411e-b414-faaa4c0952e2",
  "visibility": "PRIVATE"
}
```
`gradeId`, `topicId`, `description`, `visibility` are all optional (`visibility` defaults to `PRIVATE`).

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "05836217-ef77-4dec-ab92-644c22edcf99",
    "title": "My New Vocabulary Set",
    "description": "Optional description",
    "gradeId": null,
    "topicId": null,
    "ownerId": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
    "visibility": "PRIVATE",
    "status": "DRAFT",
    "createdAt": "2026-11-27T06:56:04.157Z",
    "updatedAt": "2026-11-27T06:56:04.157Z",
    "deletedAt": null
  }
}
```

### PATCH /vocabulary-sets/:id — owner/admin

**Request** (publish a set — requires ≥1 card already added, else `400`):
```json
{ "status": "PUBLISHED" }
```
**Response** `200` — updated set (same shape as create response).

### DELETE /vocabulary-sets/:id — owner/admin
**Response** `204 No Content`. Soft delete — the row still exists with `deletedAt` set, invisible to all list/detail queries afterward.

### POST /vocabulary-sets/:id/cards — owner/admin

**Request**
```json
{ "vocabularyCardId": "60d9ebc6-04e0-47eb-8c2a-b0521f20b8d7" }
```
**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "6b262db4-bfc3-453f-80b3-488af3d6a585",
    "vocabularySetId": "05836217-ef77-4dec-ab92-644c22edcf99",
    "vocabularyCardId": "60d9ebc6-04e0-47eb-8c2a-b0521f20b8d7",
    "order": 0,
    "createdAt": "2026-11-27T06:56:37.852Z"
  }
}
```
Adding the same card twice → `409`. `order` is assigned automatically (append to end).

### DELETE /vocabulary-sets/:id/cards/:cardId — owner/admin
**Response** `204 No Content`. Only removes the set↔card link — the card itself still exists for reuse elsewhere.

---

## Vocabulary Cards

Cards are reusable across many sets; `GET` is open to any role.

### GET /vocabulary-cards

Query: `page`, `limit`, `search` (matches `word`), `sortOrder`.

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      { "id": "00000000-0000-4000-8000-020000000004", "word": "grandmother", "phonetic": "/ˈɡrænˌmʌð.ər/", "meaningVi": "bà", "definitionEn": "A family member: grandmother.", "exampleEn": "My grandmother is very kind.", "exampleVi": "bà của tôi rất tốt bụng.", "imageUrl": null, "audioUrl": null, "createdById": "991689cb-6776-45c3-9c0f-5a3b75560c86", "createdAt": "...", "updatedAt": "...", "deletedAt": null }
    ],
    "meta": { "total": 60, "page": 1, "limit": 20, "totalPages": 3 }
  }
}
```

### GET /vocabulary-cards/:id — single card, same shape as a list item.

### POST /vocabulary-cards — TEACHER/ADMIN

**Request**
```json
{
  "word": "example",
  "phonetic": "/ɪɡˈzæmpl/",
  "meaningVi": "ví dụ",
  "definitionEn": "A thing characteristic of its kind.",
  "exampleEn": "This is just an example.",
  "exampleVi": "Đây chỉ là một ví dụ.",
  "imageUrl": "https://cdn.example.com/example.png",
  "audioUrl": "https://cdn.example.com/example.mp3"
}
```
Only `word` and `meaningVi` are required; `imageUrl`/`audioUrl` must be valid URLs if provided (the API expects pre-hosted media — there is no file upload endpoint).

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "60d9ebc6-04e0-47eb-8c2a-b0521f20b8d7",
    "word": "example",
    "phonetic": "/ɪɡˈzæmpl/",
    "meaningVi": "ví dụ",
    "definitionEn": null,
    "exampleEn": "This is just an example.",
    "exampleVi": null,
    "imageUrl": null,
    "audioUrl": null,
    "createdById": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
    "createdAt": "2026-11-27T06:56:06.054Z",
    "updatedAt": "2026-11-27T06:56:06.054Z",
    "deletedAt": null
  }
}
```

### PATCH /vocabulary-cards/:id — creator/admin / DELETE /vocabulary-cards/:id — creator/admin
PATCH accepts any subset of the create fields; DELETE is a soft delete (`204 No Content`).

---

## Learning

All endpoints operate on the **current user** — there is no way to pass another user's id.

### POST /learning/sessions

**Request** (both forms valid):
```json
{}
```
```json
{ "assignmentId": "00000000-0000-4000-8000-030000000001" }
```
If `assignmentId` is given, you must be an active member of that assignment's classroom (else `403`).

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "...",
    "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "assignmentId": null,
    "startedAt": "2026-11-27T07:00:00.000Z",
    "endedAt": null,
    "cardsReviewed": 0,
    "createdAt": "2026-11-27T07:00:00.000Z"
  }
}
```

### GET /learning/sessions

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      { "id": "00000000-0000-4000-8000-080000000001", "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38", "assignmentId": "00000000-0000-4000-8000-030000000001", "startedAt": "2026-11-27T03:20:29.353Z", "endedAt": "2026-11-27T03:20:29.353Z", "cardsReviewed": 5, "createdAt": "2026-11-27T04:20:29.354Z" },
      { "id": "00000000-0000-4000-8000-080000000002", "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38", "assignmentId": null, "startedAt": "2026-11-26T03:20:07.420Z", "endedAt": "2026-11-26T03:28:07.420Z", "cardsReviewed": 8, "createdAt": "2026-11-27T04:20:31.512Z" }
    ],
    "meta": { "total": 2, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### POST /learning/sessions/:id/end
No body. **Response** `200` — the session with `endedAt` set.

### GET /learning/progress

Query: `page`, `limit`, `vocabularySetId`, `status` (`NEW`|`LEARNING`|`MASTERED`) — all optional. Note there is no row at all for a card the student has never reviewed (i.e. "not started" ≠ a `NEW`-status row; it's simply absent).

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "d5f1f1d7-0b32-4062-9122-7d26f1ecaa36",
        "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
        "vocabularyCardId": "00000000-0000-4000-8000-020000000106",
        "status": "LEARNING",
        "correctCount": 1,
        "incorrectCount": 1,
        "easeFactor": 2.3,
        "intervalDays": 1,
        "nextReviewAt": "2026-11-27T03:50:07.420Z",
        "lastReviewedAt": "2026-11-26T03:20:07.420Z",
        "createdAt": "2026-11-27T04:20:16.987Z",
        "updatedAt": "2026-11-27T04:20:16.987Z",
        "vocabularyCard": { "id": "00000000-0000-4000-8000-020000000106", "word": "hydration", "phonetic": "/haɪˈdreɪʃn/", "meaningVi": "sự cung cấp đủ nước cho cơ thể", "...": "..." }
      }
    ],
    "meta": { "total": 8, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### GET /learning/due-reviews

Same shape as `/learning/progress` but filtered to `nextReviewAt <= now`, ordered soonest-first. Same optional `vocabularySetId` filter.

### POST /learning/reviews

Drives the spaced-repetition algorithm. `idempotencyKey` is **strongly recommended** — if you retry the same request (e.g. after a flaky network response) with the same key, you get the original result back instead of double-processing.

**Request**
```json
{
  "vocabularyCardId": "00000000-0000-4000-8000-020000000102",
  "result": "CORRECT",
  "idempotencyKey": "client-generated-uuid-or-any-unique-string"
}
```
`result` is `CORRECT` or `INCORRECT`. `learningSessionId` is optional (links the review to a session started via `POST /learning/sessions`).

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "7536eb53-1837-41e8-82ba-1a4d7782eda1",
    "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "vocabularyCardId": "00000000-0000-4000-8000-020000000102",
    "learningProgressId": "f49a30b5-b033-488b-b610-b0e82c56c5b4",
    "learningSessionId": null,
    "result": "CORRECT",
    "easeFactorBefore": 2.3,
    "easeFactorAfter": 2.4,
    "intervalBefore": 1,
    "intervalAfter": 3,
    "idempotencyKey": "client-generated-uuid-or-any-unique-string",
    "reviewedAt": "2026-11-27T06:56:11.391Z"
  }
}
```
Calling again with the same `idempotencyKey` returns this exact same object (not a new one, no double-counting).

### GET /learning/history

Query: `page`, `limit`, `sortOrder` (newest first by default). **Response** `200` — paginated `ReviewLog` rows, same per-item shape as the review submission response above.

---

## Classrooms

### POST /classrooms — TEACHER/ADMIN

**Request**
```json
{ "name": "Class 7B", "description": "Optional description" }
```
**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "a0b812ee-824f-456d-9427-26e6d23aed57",
    "name": "Class 7B",
    "description": "Optional description",
    "teacherId": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
    "inviteCode": "9493KJTQ",
    "isArchived": false,
    "createdAt": "2026-11-27T06:56:13.317Z",
    "updatedAt": "2026-11-27T06:56:13.317Z"
  }
}
```
`inviteCode` is auto-generated (8 random uppercase alphanumeric chars, ambiguous characters like `0`/`O`/`1`/`I` excluded) — never client-supplied.

### GET /classrooms

Scoped by role: teachers see classrooms they own, students see classrooms they've joined, admins see all.

**Response** `200` (as seen by the owning teacher)
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "ecb04334-a468-4d89-89d8-5d5430a002a1",
        "name": "Tiếng Anh 7A2",
        "description": "THCS Chu Văn An • Global Success - Tiếng Anh 7 (Học kỳ 2)",
        "teacherId": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
        "inviteCode": "ENG7A2",
        "isArchived": false,
        "createdAt": "2026-11-27T04:18:51.178Z",
        "updatedAt": "2026-11-27T04:18:51.178Z",
        "_count": { "members": 3 }
      }
    ],
    "meta": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### GET /classrooms/:id — owner/member/admin
Same item shape as above, without `_count`.

### PATCH /classrooms/:id — owner/admin

**Request** (archiving stops new students from joining — existing members and assignment history are preserved):
```json
{ "isArchived": true }
```
**Response** `200` — the updated classroom.

### POST /classrooms/join — STUDENT

**Request**
```json
{ "inviteCode": "ENG7A2" }
```
**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "9c83dee1-829c-441a-aec1-704cd6f199f2",
    "classroomId": "ecb04334-a468-4d89-89d8-5d5430a002a1",
    "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "isActive": true,
    "joinedAt": "2026-11-27T04:18:55.903Z",
    "removedAt": null
  }
}
```
Invalid code → `404`. Already an active member → `409`. Archived classroom → `400`.

### GET /classrooms/:id/students — owner/admin

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "9c83dee1-829c-441a-aec1-704cd6f199f2",
        "classroomId": "ecb04334-a468-4d89-89d8-5d5430a002a1",
        "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
        "isActive": true,
        "joinedAt": "2026-11-27T04:18:55.903Z",
        "removedAt": null,
        "student": {
          "id": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
          "email": "duy.anh@stde.local",
          "role": "STUDENT",
          "profile": {
            "id": "383bdd50-7277-4786-af69-8365e1dad28e",
            "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
            "fullName": "Nguyễn Trần Duy Anh",
            "avatarUrl": null, "dateOfBirth": null, "gradeLevel": 7,
            "school": "THCS Chu Văn An", "bio": null,
            "createdAt": "...", "updatedAt": "..."
          }
        }
      }
    ],
    "meta": { "total": 3, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```
Note: `student` never includes `passwordHash` — only `id`, `email`, `role`, `profile`.

### DELETE /classrooms/:id/members/:studentId — owner/admin
**Response** `204 No Content`. Soft-removes (sets `isActive: false`) — the student can re-join later with the invite code, which reactivates the same membership row.

---

## Assignments

### POST /assignments — TEACHER/ADMIN

Creates one `AssignmentSubmission` per active classroom member automatically (in a transaction) and sends each of them an `ASSIGNMENT_CREATED` notification.

**Request**
```json
{
  "classroomId": "ecb04334-a468-4d89-89d8-5d5430a002a1",
  "vocabularySetId": "00000000-0000-4000-8000-010000000001",
  "title": "Unit 2 Homework",
  "startAt": "2026-11-27T00:00:00.000Z",
  "dueAt": "2026-11-30T23:59:00.000Z"
}
```
`startAt`/`dueAt` are optional ISO-8601 strings. The vocabulary set must be owned by you, or be `PUBLIC`+`PUBLISHED`.

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-030000000001",
    "classroomId": "ecb04334-a468-4d89-89d8-5d5430a002a1",
    "vocabularySetId": "00000000-0000-4000-8000-010000000001",
    "teacherId": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
    "title": "Unit 2 Homework",
    "startAt": null,
    "dueAt": "2026-11-30T23:59:00.000Z",
    "createdAt": "2026-11-27T04:19:09.045Z",
    "updatedAt": "2026-11-27T04:19:09.045Z"
  }
}
```

### GET /assignments

Scoped: teacher sees assignments they created, student sees assignments for classrooms they're an active member of, admin sees all.

**Response** `200` — items include nested `vocabularySet` and `classroom`:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-030000000001",
        "classroomId": "ecb04334-a468-4d89-89d8-5d5430a002a1",
        "vocabularySetId": "00000000-0000-4000-8000-010000000001",
        "teacherId": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
        "title": "Unit 2: Healthy Living - Từ vựng cốt lõi & Quiz kiểm tra",
        "startAt": null,
        "dueAt": "2026-11-27T10:19:09.044Z",
        "createdAt": "2026-11-27T04:19:09.045Z",
        "updatedAt": "2026-11-27T04:19:09.045Z",
        "vocabularySet": { "id": "00000000-0000-4000-8000-010000000001", "title": "Unit 2: Healthy Living - Sống Khỏe & Dinh Dưỡng", "...": "..." },
        "classroom": { "id": "ecb04334-a468-4d89-89d8-5d5430a002a1", "name": "Tiếng Anh 7A2", "...": "..." }
      }
    ],
    "meta": { "total": 5, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### GET /assignments/:id — owner/member/admin
Single item with the same nested shape as above, plus the full `vocabularySet`/`classroom` objects (not just id+name).

### PATCH /assignments/:id — owner/admin
**Request:** `{ "title": "New title", "dueAt": "2026-12-05T23:59:00.000Z" }` (classroom/vocabularySet cannot be changed after creation). **Response** `200` — updated assignment.

### GET /assignments/:id/submissions — owner/admin

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "a2179231-60c5-4c17-9cd1-b63206d03cb2",
        "assignmentId": "00000000-0000-4000-8000-030000000001",
        "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
        "status": "IN_PROGRESS",
        "startedAt": "2026-11-27T03:19:11.700Z",
        "completedAt": null,
        "score": null,
        "xpAwarded": false,
        "createdAt": "2026-11-27T04:19:11.700Z",
        "updatedAt": "2026-11-27T04:19:11.700Z",
        "student": { "id": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38", "email": "duy.anh@stde.local", "role": "STUDENT", "profile": { "fullName": "Nguyễn Trần Duy Anh", "...": "..." } }
      }
    ],
    "meta": { "total": 3, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### POST /assignments/:id/start — STUDENT

No body. Fails with `400` if outside the `startAt`/`dueAt` window, `403` if you're not a classroom member.

**Response** `200`
```json
{
  "success": true,
  "data": {
    "id": "a2179231-60c5-4c17-9cd1-b63206d03cb2",
    "assignmentId": "00000000-0000-4000-8000-030000000001",
    "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "status": "IN_PROGRESS",
    "startedAt": "2026-11-27T07:05:00.000Z",
    "completedAt": null,
    "score": null,
    "xpAwarded": false,
    "createdAt": "...", "updatedAt": "..."
  }
}
```

### POST /assignments/:id/complete — STUDENT

No body — **the score is never client-supplied.** The server looks up your latest `SUBMITTED` quiz attempt for this assignment and uses *its* score. If you haven't submitted a quiz yet, you get:
```json
{ "success": false, "statusCode": 400, "path": "/api/v1/assignments/.../complete", "timestamp": "...", "message": "Submit the quiz for this assignment before marking it complete" }
```

**Response** `200` (after a successful quiz submission) — note `xpAwarded: true` and `score` filled in:
```json
{
  "success": true,
  "data": {
    "id": "a2179231-60c5-4c17-9cd1-b63206d03cb2",
    "assignmentId": "00000000-0000-4000-8000-030000000001",
    "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "status": "COMPLETED",
    "startedAt": "2026-11-27T07:05:00.000Z",
    "completedAt": "2026-11-27T07:10:00.000Z",
    "score": 80,
    "xpAwarded": true,
    "createdAt": "...", "updatedAt": "..."
  }
}
```
Calling `complete` again simply returns the same already-completed submission unchanged — **XP is never awarded twice**, even if this endpoint is called repeatedly or concurrently.

---

## Quizzes

### POST /quizzes — TEACHER/ADMIN

Nested create: questions + options in one call. `assignmentId` is optional (omit for a standalone practice quiz tied only to a vocabulary set). For `MULTIPLE_CHOICE` / `LISTENING` / `IMAGE_TO_WORD` / `WORD_TO_MEANING` questions, exactly one option must have `isCorrect: true`. `SPELLING` questions take no options — the student's typed answer is matched against the card's `word`.

**Request**
```json
{
  "title": "Unit 2 Quiz",
  "vocabularySetId": "00000000-0000-4000-8000-010000000001",
  "assignmentId": "00000000-0000-4000-8000-030000000001",
  "questions": [
    {
      "vocabularyCardId": "00000000-0000-4000-8000-020000000101",
      "type": "MULTIPLE_CHOICE",
      "prompt": "Which word means 'essential nutrient'?",
      "options": [
        { "text": "Calorie", "isCorrect": false },
        { "text": "Nutrient", "isCorrect": true },
        { "text": "Vegetarian", "isCorrect": false },
        { "text": "Allergy", "isCorrect": false }
      ]
    },
    {
      "vocabularyCardId": "00000000-0000-4000-8000-020000000100",
      "type": "SPELLING",
      "prompt": "Spell the word for the unit of energy supplied by food."
    }
  ]
}
```

**Response** `201` — includes the generated question/option ids:
```json
{
  "success": true,
  "data": {
    "id": "da2fadde-f2b6-488b-8006-bc04fca5d3c4",
    "title": "Unit 2 Quiz",
    "vocabularySetId": "00000000-0000-4000-8000-010000000001",
    "assignmentId": "00000000-0000-4000-8000-030000000001",
    "createdById": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
    "createdAt": "...", "updatedAt": "...",
    "questions": [
      {
        "id": "3bb3914e-392b-4e79-8b4f-0d04eda7b0da",
        "quizId": "da2fadde-f2b6-488b-8006-bc04fca5d3c4",
        "vocabularyCardId": "00000000-0000-4000-8000-020000000101",
        "type": "MULTIPLE_CHOICE",
        "prompt": "Which word means 'essential nutrient'?",
        "order": 0,
        "options": [
          { "id": "...", "quizQuestionId": "3bb3914e-...", "text": "Calorie", "isCorrect": false, "order": 0 },
          { "id": "...", "quizQuestionId": "3bb3914e-...", "text": "Nutrient", "isCorrect": true, "order": 1 }
        ]
      }
    ]
  }
}
```

### GET /quizzes

Query: `page`, `limit`, `vocabularySetId`, `assignmentId`. Scoped: your own quizzes, or quizzes for assignments in classrooms you belong to, or standalone quizzes on `PUBLIC`+`PUBLISHED` sets.

**Response** `200` — list items are flat (no nested questions):
```json
{
  "success": true,
  "data": {
    "items": [
      { "id": "00000000-0000-4000-8000-040000000001", "title": "Unit 2: Healthy Living - Kiểm tra từ vựng", "vocabularySetId": "00000000-0000-4000-8000-010000000001", "assignmentId": "00000000-0000-4000-8000-030000000001", "createdById": "66dd89f2-...", "createdAt": "...", "updatedAt": "..." }
    ],
    "meta": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

### GET /quizzes/:id — **answer-hiding behavior**

The quiz creator (and ADMIN) see the real `isCorrect` values. Everyone else sees `isCorrect: false` on **every** option, regardless of the true answer — so a student can't inspect the answer key before attempting.

**As the STUDENT** (`isCorrect` always `false`):
```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-040000000001",
    "title": "Unit 2: Healthy Living - Kiểm tra từ vựng",
    "vocabularySetId": "00000000-0000-4000-8000-010000000001",
    "assignmentId": "00000000-0000-4000-8000-030000000001",
    "createdById": "66dd89f2-3848-4401-9c93-3760c2fcef6e",
    "createdAt": "...", "updatedAt": "...",
    "questions": [
      {
        "id": "e2e3358c-aabe-4dc2-b484-20f8f3e1fc6f",
        "quizId": "00000000-0000-4000-8000-040000000001",
        "vocabularyCardId": "00000000-0000-4000-8000-020000000101",
        "type": "MULTIPLE_CHOICE",
        "prompt": "Which word best describes this healthy eating concept: a substance that provides nourishment for growth?",
        "order": 0,
        "vocabularyCard": { "id": "00000000-0000-4000-8000-020000000101", "word": "nutrient", "meaningVi": "chất dinh dưỡng, dưỡng chất thiết yếu", "...": "..." },
        "options": [
          { "id": "80135321-...", "quizQuestionId": "e2e3358c-...", "text": "Calorie", "isCorrect": false, "order": 0 },
          { "id": "71b4cb00-...", "quizQuestionId": "e2e3358c-...", "text": "Nutrient", "isCorrect": false, "order": 1 },
          { "id": "61baec3d-...", "quizQuestionId": "e2e3358c-...", "text": "Vegetarian", "isCorrect": false, "order": 2 },
          { "id": "37d2eda7-...", "quizQuestionId": "e2e3358c-...", "text": "Allergy", "isCorrect": false, "order": 3 }
        ]
      }
    ]
  }
}
```

**As the owning TEACHER** — identical except the real answer is visible:
```json
{ "id": "71b4cb00-...", "quizQuestionId": "e2e3358c-...", "text": "Nutrient", "isCorrect": true, "order": 1 }
```

### POST /quizzes/:id/attempts — STUDENT

No body. Requires the same access as `GET /quizzes/:id` (private/unrelated quizzes return `403`). Snapshots `totalQuestions`; if the quiz belongs to an assignment and you have a submission for it, the attempt is auto-linked via `assignmentSubmissionId`.

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "642f5c65-75de-4b81-afb0-1ef61cb70c64",
    "quizId": "00000000-0000-4000-8000-040000000001",
    "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "assignmentSubmissionId": "a2179231-60c5-4c17-9cd1-b63206d03cb2",
    "status": "IN_PROGRESS",
    "startedAt": "2026-11-27T07:10:00.000Z",
    "submittedAt": null,
    "totalQuestions": 5,
    "correctAnswers": 0,
    "score": null
  }
}
```

---

## Quiz Attempts

### POST /quiz-attempts/:id/answers/:questionId — STUDENT (attempt owner)

Submit (or replace — it's an upsert) your answer for one question. Correctness is always computed server-side; the client never sends `isCorrect`.

**Request — option-based question:**
```json
{ "selectedOptionId": "71b4cb00-7c31-4236-a77b-00557ec6f2ad" }
```
**Request — SPELLING question:**
```json
{ "textAnswer": "calorie" }
```
(Matching is case-insensitive, trimmed.)

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "d56d5860-6338-46d8-bc1a-5843d1a3a31c",
    "quizAttemptId": "4ccd8417-ccde-4fd5-90c4-3afc0ff49eff",
    "quizQuestionId": "54b67329-8157-4f74-9f7c-7fce82675c76",
    "selectedOptionId": null,
    "textAnswer": "calorie",
    "isCorrect": true,
    "answeredAt": "2026-11-27T07:10:05.000Z"
  }
}
```
Submitting to a question that doesn't belong to this quiz, or to an already-`SUBMITTED` attempt, returns `400`/`404`.

### POST /quiz-attempts/:id/submit — STUDENT (attempt owner)

No body. Finalizes the attempt: counts correct answers, computes `score = round(correct/total*100)`, and awards XP once (idempotent — the unique constraint on the XP ledger prevents a second award even on retry).

**Response** `201`
```json
{
  "success": true,
  "data": {
    "id": "4ccd8417-ccde-4fd5-90c4-3afc0ff49eff",
    "quizId": "00000000-0000-4000-8000-040000000001",
    "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "assignmentSubmissionId": "7ac84440-ca80-4abd-a921-41b4358c4720",
    "status": "SUBMITTED",
    "startedAt": "2026-11-27T04:00:32.879Z",
    "submittedAt": "2026-11-27T04:00:42.152Z",
    "totalQuestions": 1,
    "correctAnswers": 1,
    "score": 100
  }
}
```

### GET /quiz-attempts/:id/result — owner / quiz-owner / admin

Only available after submission; includes every answer with the question, your choice, and the correct answer (safe to reveal now that the attempt is finalized).

**Response** `200`
```json
{
  "success": true,
  "data": {
    "id": "4ccd8417-ccde-4fd5-90c4-3afc0ff49eff",
    "quizId": "00000000-0000-4000-8000-040000000001",
    "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
    "assignmentSubmissionId": "7ac84440-ca80-4abd-a921-41b4358c4720",
    "status": "SUBMITTED",
    "startedAt": "...", "submittedAt": "...",
    "totalQuestions": 1, "correctAnswers": 1, "score": 100,
    "quiz": { "id": "00000000-0000-4000-8000-040000000001", "title": "Unit 2 Quiz", "...": "..." },
    "answers": [
      {
        "id": "d56d5860-...",
        "quizAttemptId": "4ccd8417-...",
        "quizQuestionId": "54b67329-...",
        "selectedOptionId": null,
        "textAnswer": "apple",
        "isCorrect": true,
        "answeredAt": "...",
        "question": { "id": "54b67329-...", "type": "SPELLING", "prompt": "...", "vocabularyCard": { "word": "apple", "...": "..." }, "options": [] },
        "selectedOption": null
      }
    ]
  }
}
```

---

## Gamification

### GET /gamification/me

**Response** `200`
```json
{
  "success": true,
  "data": {
    "profile": {
      "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
      "totalXp": 200,
      "level": 3,
      "currentStreak": 7,
      "longestStreak": 7,
      "lastActivityOn": "2026-11-26T00:00:00.000Z",
      "updatedAt": "2026-11-27T06:35:46.641Z"
    },
    "achievements": [
      {
        "id": "925c79d2-c73d-467c-ad02-46c6ab66d64e",
        "userId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38",
        "achievementId": "e70e213c-cfbd-4634-b19d-fff8d227b122",
        "unlockedAt": "2026-11-27T04:20:41.555Z",
        "achievement": {
          "id": "e70e213c-cfbd-4634-b19d-fff8d227b122",
          "code": "STREAK_7_DAYS",
          "name": "7-Day Streak",
          "description": "Practiced for 7 days in a row.",
          "iconUrl": null,
          "xpReward": 50,
          "createdAt": "2026-11-27T04:04:16.393Z"
        }
      }
    ]
  }
}
```
`level = floor(totalXp / 100) + 1` (see `src/gamification/gamification.constants.ts` — tune `XP_PER_LEVEL` there, not in the front-end).

---

## Analytics

### GET /analytics/student/me — STUDENT

**Response** `200`
```json
{
  "success": true,
  "data": {
    "xp": 200,
    "level": 3,
    "currentStreak": 7,
    "longestStreak": 7,
    "learningProgress": { "NEW": 0, "LEARNING": 5, "MASTERED": 3 },
    "assignments": { "NOT_STARTED": 2, "IN_PROGRESS": 1, "COMPLETED": 2 },
    "quizzes": { "attempted": 1, "averageScore": 100 }
  }
}
```
`learningProgress` counts only cards with an existing progress row (see the `/learning/progress` note above) — it is **not** "all cards in all your sets."

### GET /analytics/classrooms/:id — owner/admin

**Response** `200`
```json
{
  "success": true,
  "data": {
    "memberCount": 3,
    "assignmentCount": 3,
    "totalSubmissions": 9,
    "completedSubmissions": 1,
    "completionRate": 0.1111111111111111,
    "averageScore": 100
  }
}
```

### GET /analytics/classrooms/:id/students — owner/admin

**Response** `200` — a plain array (not paginated):
```json
{
  "success": true,
  "data": [
    { "studentId": "7aa2929e-0161-4cf7-93f3-fef9e54dcf38", "fullName": "Nguyễn Trần Duy Anh", "xp": 200, "level": 3, "totalAssignments": 3, "completedAssignments": 1, "averageScore": 100 },
    { "studentId": "50077437-4384-47af-bc08-6ff4b9f575de", "fullName": "Linh Chi", "xp": 100, "level": 2, "totalAssignments": 3, "completedAssignments": 0, "averageScore": 0 },
    { "studentId": "14cb64e2-19e9-450a-818a-248e7483b168", "fullName": "Minh Khôi", "xp": 50, "level": 1, "totalAssignments": 3, "completedAssignments": 0, "averageScore": 0 }
  ]
}
```

---

## Notifications

### GET /notifications

**Response** `200`
```json
{
  "success": true,
  "data": {
    "items": [
      { "id": "00000000-0000-4000-8000-090000000003", "userId": "7aa2929e-...", "type": "ACHIEVEMENT_UNLOCKED", "title": "Achievement unlocked: 7-Day Streak", "body": "Practiced for 7 days in a row.", "isRead": false, "metadata": null, "createdAt": "2026-11-27T04:20:37.436Z" },
      { "id": "00000000-0000-4000-8000-090000000002", "userId": "7aa2929e-...", "type": "ASSIGNMENT_CREATED", "title": "New assignment: Unit 3: Community Service - Từ vựng Hoạt động vì cộng đồng", "body": "Due 2026-11-29T04:19:17.047Z", "isRead": false, "metadata": null, "createdAt": "2026-11-27T04:20:35.900Z" }
    ],
    "meta": { "total": 3, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```
`type` is one of `ASSIGNMENT_CREATED`, `ASSIGNMENT_DUE_SOON`, `ACHIEVEMENT_UNLOCKED`, `CLASSROOM_JOIN`, `GENERAL`.

### PATCH /notifications/:id/read
No body. **Response** `200` (empty `data`, just marks it read — safe to call on a notification you don't own, it's a no-op `updateMany` scoped to your own `userId`).

---

## Health

### GET /health — Public
```json
{ "success": true, "data": { "status": "ok", "timestamp": "2026-11-27T06:53:07.428Z" } }
```

### GET /health/ready — Public
```json
{ "success": true, "data": { "status": "ready" } }
```
Returns `503` with `{"message": "Database is not reachable"}` if the DB ping fails — use this one for deployment health checks, not `/health`.

---

## Validation errors

Every `400` from a bad request body has the same shape, with `message` as an **array**, one entry per failed field/rule (from `class-validator`):

```json
{
  "success": false,
  "statusCode": 400,
  "path": "/api/v1/vocabulary-cards",
  "timestamp": "2026-11-27T06:53:09.149Z",
  "message": [
    "word must be shorter than or equal to 100 characters",
    "word must be longer than or equal to 1 characters",
    "word must be a string",
    "meaningVi must be shorter than or equal to 200 characters",
    "meaningVi must be longer than or equal to 1 characters",
    "meaningVi must be a string"
  ]
}
```
(That example is from `POST /vocabulary-cards` with an empty `{}` body — both required fields missing triggers every one of their decorators.)

Unknown/extra fields in the body are **silently stripped**, not rejected — except they trigger a validation error too since `forbidNonWhitelisted: true` is enabled globally, so sending a field the DTO doesn't declare (e.g. `ownerId` on `POST /vocabulary-sets`) returns:
```json
{ "message": ["property ownerId should not exist"] }
```
This is intentional — it's the server's defense against mass-assignment; never try to set `ownerId`/`teacherId`/`createdById`/`role` directly from the client.

`403` (role or ownership failure) and `401` (missing/invalid/expired token, or inactive account) always have a plain string `message`, never an array.
