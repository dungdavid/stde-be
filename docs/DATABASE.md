# Database

PostgreSQL via Prisma. Full schema: [`prisma/schema.prisma`](../prisma/schema.prisma).
See also [docs/ERD.md](ERD.md) for a diagram.

## Conventions

- **Primary keys:** UUID (`@default(uuid())`, stored as native `uuid`
  column, not a string).
- **Timestamps:** `timestamptz(3)`, written in UTC by the application
  (Prisma's `DateTime` always round-trips as UTC internally).
- **Naming:** Prisma models are `PascalCase`; `@map`/`@@map` translate them
  to `snake_case` tables/columns in SQL.
- **Soft delete:** `VocabularySet` and `VocabularyCard` use a `deletedAt`
  column instead of hard deletes — both can be referenced by historical
  records (assignments, quizzes, learning progress) that must never be
  silently destroyed by a content edit. All queries filter `deletedAt:
  null` explicitly; there is no Prisma middleware doing this implicitly,
  so remember to add the filter in any new query.

## Delete-behavior rules

Per the "never cascade-delete historical records" requirement:

| Relation | onDelete | Why |
|---|---|---|
| `VocabularySetCard.vocabularySet` | `Cascade` | Deleting a set removes just the join rows, not the reusable cards. |
| `VocabularySetCard.vocabularyCard` | `Restrict` | A card in active use by a set can't be hard-deleted (service layer soft-deletes instead). |
| `LearningProgress.vocabularyCard`, `ReviewLog.vocabularyCard`, `QuizQuestion.vocabularyCard` | `Restrict` | Historical learning/quiz data must survive a card edit; hard-deleting a referenced card is blocked at the DB level. |
| `Assignment.classroom` / `.vocabularySet` / `.teacher` | `Restrict` | No assignment can be silently orphaned by deleting its classroom, set, or teacher. There is deliberately no `DELETE /assignments/:id` endpoint — assignments are permanent history once created. |
| `AssignmentSubmission.assignment` / `.student` | `Restrict` | Submission history is immutable once created. |
| `XpTransaction.user` | `Restrict` | The XP ledger is an append-only audit trail. |
| `LearningSession.assignment`, `Quiz.assignment`, `QuizAttempt.assignmentSubmission`, `QuizAnswer.selectedOption` | `SetNull` | These are *optional* links; losing the link (e.g. an admin manually clears an assignment) shouldn't delete the session/attempt/answer itself. |
| `UserProfile.user`, `RefreshToken.user`, `ClassroomMember.*`, quiz question/option children of their parent `Quiz`/`QuizQuestion` | `Cascade` | These rows have no meaning independent of their parent and aren't "historical" in the same sense. |

## Key invariants enforced by unique constraints

- `LearningProgress`: `@@unique([userId, vocabularyCardId])` — one progress
  row per student per card, ever.
- `ClassroomMember`: `@@unique([classroomId, studentId])` — prevents
  duplicate membership (re-joining after being removed updates the
  existing row instead of inserting a new one).
- `AssignmentSubmission`: `@@unique([assignmentId, studentId])` — exactly
  one submission per student per assignment.
- `QuizAnswer`: `@@unique([quizAttemptId, quizQuestionId])` — answering the
  same question twice in one attempt upserts, never duplicates.
- `XpTransaction`: `@@unique([reason, sourceType, sourceId])` — this is the
  mechanism that makes XP awards idempotent. The same "assignment X
  completed by student Y" event can only ever create one row, so retried
  or concurrent completion requests cannot double-award XP. See
  `GamificationService.awardXp`.
- `UserAchievement`: `@@unique([userId, achievementId])` — an achievement
  can only be unlocked once per user.
- `ReviewLog.idempotencyKey`: optional unique column — if the client
  supplies one, a retried review submission returns the original log
  instead of processing twice.

## Concurrency

`LearningService.submitReview` locks the `LearningProgress` row with
`SELECT ... FOR UPDATE` inside a Prisma interactive transaction before
computing the next spaced-repetition state. Without this, two concurrent
review submissions for the same (user, card) pair could both read the same
stale `easeFactor`/`intervalDays` and silently lose one update ("last write
wins" race). See the comment in `learning.service.ts`.

## Learning content vs. learning progress

Per the spec's explicit rule: **`VocabularyCard` never stores any
per-student state.** All learning state (status, counts, ease factor,
interval, next/last review) lives in `LearningProgress`, keyed by
`(userId, vocabularyCardId)`. A card can belong to many `VocabularySet`s
(via `VocabularySetCard`) and is reused as-is; only the join table's
`order` is per-set.

## Migrations

```bash
npm run prisma:migrate:dev     # local dev: create + apply + generate client
npm run prisma:migrate:deploy  # CI/production: apply pending migrations only
```

The Neon connection string provided for this project is a **pooled**
(PgBouncer) endpoint (hostname ends in `-pooler`). Prisma Migrate needs a
direct (non-pooled) connection to run `CREATE TABLE`/advisory locks
reliably, so `schema.prisma` declares a separate `directUrl`. Neon's
convention is that the non-pooled endpoint is the same hostname with
`-pooler` removed — `DIRECT_DATABASE_URL` in `.env` is set accordingly. See
[docs/ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md).
