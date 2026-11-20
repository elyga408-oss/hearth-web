/** Made-up demo household for judges. No real family data. */
export const DEMO_FAMILY = {
  name: "The Clatterbuck family",
  /** Stable demo family id used in Firestore paths when signed in. */
  familyId: "clatterbuck-demo",
  tagline: "Kitchen-table chaos, still standing when Wi‑Fi isn't.",
  members: [
    { id: "june", name: "June Clatterbuck", role: "Keeper of the binder" },
    { id: "otis", name: "Otis Clatterbuck", role: "Flyer photographer" },
    { id: "pepper", name: "Pepper Clatterbuck", role: "Chore negotiator" },
    { id: "moss", name: "Moss Clatterbuck", role: "Private check-in writer" },
  ],
  samplePrompt:
    "The Clatterbucks need a 2-sentence kitchen reminder: school book fair is Friday 3–6pm in the cafeteria, and Pepper still owes Otis one dishwasher night. Keep it warm and practical.",
  boardSeed: [
    {
      id: "seed-note-1",
      type: "note" as const,
      title: "Binder sticky",
      body: "Spare key under the blue planter. Breaker panel: garage left wall.",
      createdBy: "June Clatterbuck",
      createdAtMs: Date.UTC(2026, 10, 10, 15, 0),
    },
    {
      id: "seed-list-1",
      type: "list" as const,
      title: "Groceries before book fair",
      body: "- apples\n- juice boxes\n- tape for Pepper's poster",
      createdBy: "Pepper Clatterbuck",
      createdAtMs: Date.UTC(2026, 10, 12, 18, 30),
    },
    {
      id: "seed-event-1",
      type: "event" as const,
      title: "School book fair",
      body: "Friday 3–6pm · cafeteria · bring cash or card",
      createdBy: "Otis Clatterbuck",
      createdAtMs: Date.UTC(2026, 10, 14, 9, 0),
    },
  ],
} as const;
