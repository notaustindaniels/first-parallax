// src/tools/tuning-log-schema.ts
// OBJ-058 — Zod schema for TuningLog validation.
// Tracks Director Agent tuning rounds for scene geometry and camera preset tuning.

import { z } from 'zod';

// ────────────────────────────────────────────
// TuningRound Schema
// ────────────────────────────────────────────

/**
 * A single round of the Director Agent -> HITL -> Code Agent loop.
 *
 * Round 0 is the baseline capture (Step 0 of the workflow):
 * all feedback fields are null. The render serves as the TC-16
 * comparison baseline.
 *
 * Rounds 1+ are active tuning rounds with Director review and
 * HITL gating.
 */
export const TuningRoundSchema = z.object({
  /** Round number, 0-indexed. Round 0 = baseline. Must be a non-negative integer. */
  round: z.number().int().nonnegative(),

  /** ISO 8601 timestamp when the test render was produced. */
  rendered_at: z.string(),

  /** Path to the test render MP4 (relative to the node directory). */
  render_path: z.string(),

  /** Paths to extracted keyframe PNGs. */
  keyframe_paths: z.array(z.string()),

  /** Quality preset used for the test render. */
  quality: z.enum(['draft', 'review', 'proof']),

  /** Duration of the test render in seconds. Must be positive. */
  render_duration_seconds: z.number().positive(),

  /**
   * Snapshot of the initial preset parameters at the START of this round.
   * Required for round 0 (baseline). Optional for subsequent rounds.
   */
  preset_snapshot: z.record(z.string(), z.unknown()).nullable(),

  /**
   * The Director Agent's Visual Critique.
   * null for round 0 (baseline) and if the Director has not yet reviewed.
   */
  director_critique: z.string().nullable(),

  /**
   * The number of Priority 1 issues identified by the Director.
   * null if not yet reviewed or if round 0.
   */
  priority_1_count: z.number().int().nonnegative().nullable(),

  /**
   * HITL disposition of the Director's critique.
   * null for round 0 and if human has not yet reviewed.
   */
  hitl_disposition: z.enum(['approved', 'modified', 'rejected', 'overridden']).nullable(),

  /**
   * Human's notes on the disposition.
   */
  hitl_notes: z.string().nullable(),

  /**
   * The feedback actually passed to the Code Agent.
   */
  approved_feedback: z.string().nullable(),

  /**
   * Summary of parameter changes made by the Code Agent.
   */
  changes_made: z.string().nullable(),
});

/** TypeScript type inferred from the TuningRound Zod schema. */
export type TuningRound = z.infer<typeof TuningRoundSchema>;

// ────────────────────────────────────────────
// TuningLog Schema
// ────────────────────────────────────────────

/**
 * The complete tuning log for a tuning objective.
 */
export const TuningLogSchema = z.object({
  /** The objective ID (e.g., 'OBJ-059'). */
  objective_id: z.string().min(1),

  /** The geometry or preset being tuned. */
  target: z.string().min(1),

  /** The camera path(s) being tested. */
  camera_paths: z.array(z.string()),

  /** Ordered list of tuning rounds. Round 0 is the baseline. */
  rounds: z.array(TuningRoundSchema),

  /**
   * Current convergence status.
   * 'in_progress' — rounds are ongoing.
   * 'converged' — human has signed off (no P1 issues).
   * 'abandoned' — tuning was stopped without convergence.
   */
  status: z.enum(['in_progress', 'converged', 'abandoned']),

  /** ISO 8601 timestamp of last update. */
  updated_at: z.string(),
});

/** TypeScript type inferred from the TuningLog Zod schema. */
export type TuningLog = z.infer<typeof TuningLogSchema>;

// ────────────────────────────────────────────
// Budget Counting Utility
// ────────────────────────────────────────────

/**
 * Count budget-counted rounds in a tuning log.
 * Only rounds where feedback was passed to the Code Agent count toward
 * the 5-round convergence budget (TC-15).
 *
 * Excluded from count:
 * - Round 0 (baseline)
 * - Rounds with hitl_disposition === 'rejected'
 * - Rounds with hitl_disposition === null (not yet reviewed)
 */
export function countBudgetRounds(rounds: TuningRound[]): number {
  return rounds.filter(
    (r) =>
      r.round !== 0 &&
      r.hitl_disposition !== null &&
      r.hitl_disposition !== 'rejected',
  ).length;
}
