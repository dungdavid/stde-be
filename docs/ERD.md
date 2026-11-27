# Entity-Relationship Diagram

Rendered from [`prisma/schema.prisma`](../prisma/schema.prisma). GitHub and
most Markdown viewers render Mermaid `erDiagram` blocks natively.

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : has
    USER ||--o{ REFRESH_TOKEN : owns
    USER ||--o| USER_GAMIFICATION_PROFILE : has
    USER ||--o{ XP_TRANSACTION : earns
    USER ||--o{ USER_ACHIEVEMENT : unlocks
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ VOCABULARY_SET : owns
    USER ||--o{ VOCABULARY_CARD : creates
    USER ||--o{ CLASSROOM : teaches
    USER ||--o{ CLASSROOM_MEMBER : joins
    USER ||--o{ LEARNING_PROGRESS : tracks
    USER ||--o{ REVIEW_LOG : logs
    USER ||--o{ LEARNING_SESSION : runs
    USER ||--o{ ASSIGNMENT_SUBMISSION : submits
    USER ||--o{ QUIZ_ATTEMPT : attempts

    GRADE ||--o{ VOCABULARY_SET : categorizes
    TOPIC ||--o{ VOCABULARY_SET : categorizes

    VOCABULARY_SET ||--o{ VOCABULARY_SET_CARD : contains
    VOCABULARY_CARD ||--o{ VOCABULARY_SET_CARD : "belongs to many"
    VOCABULARY_SET ||--o{ ASSIGNMENT : "assigned via"
    VOCABULARY_SET ||--o{ QUIZ : "quizzed via"

    VOCABULARY_CARD ||--o{ LEARNING_PROGRESS : "progress for"
    VOCABULARY_CARD ||--o{ REVIEW_LOG : "reviewed in"
    VOCABULARY_CARD ||--o{ QUIZ_QUESTION : "asked about"
    LEARNING_PROGRESS ||--o{ REVIEW_LOG : history
    LEARNING_SESSION ||--o{ REVIEW_LOG : groups

    CLASSROOM ||--o{ CLASSROOM_MEMBER : has
    CLASSROOM ||--o{ ASSIGNMENT : "assigned in"

    ASSIGNMENT ||--o{ ASSIGNMENT_SUBMISSION : tracks
    ASSIGNMENT ||--o{ LEARNING_SESSION : "optionally groups"
    ASSIGNMENT ||--o{ QUIZ : "optionally scopes"
    ASSIGNMENT_SUBMISSION ||--o{ QUIZ_ATTEMPT : "scored by"

    QUIZ ||--o{ QUIZ_QUESTION : has
    QUIZ ||--o{ QUIZ_ATTEMPT : attempted
    QUIZ_QUESTION ||--o{ QUIZ_OPTION : has
    QUIZ_QUESTION ||--o{ QUIZ_ANSWER : answered
    QUIZ_OPTION ||--o{ QUIZ_ANSWER : "chosen as"
    QUIZ_ATTEMPT ||--o{ QUIZ_ANSWER : contains

    ACHIEVEMENT ||--o{ USER_ACHIEVEMENT : "unlocked as"
```

## Notes

- `VOCABULARY_SET_CARD` is the many-to-many join between `VOCABULARY_SET`
  and `VOCABULARY_CARD`, carrying a per-set `order`. A card may appear in
  any number of sets.
- `LEARNING_PROGRESS` is strictly per `(user, card)` — never per set —
  because mastery of a word doesn't depend on which set introduced it.
- `QUIZ.assignmentId` and `LEARNING_SESSION.assignmentId` are both
  **optional**: a quiz/session can be standalone self-study or tied to a
  specific teacher assignment.
- See [docs/DATABASE.md](DATABASE.md) for delete-behavior (`onDelete`)
  rules, which aren't representable in the diagram above.
