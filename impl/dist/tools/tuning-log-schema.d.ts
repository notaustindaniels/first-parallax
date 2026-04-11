import { z } from 'zod';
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
export declare const TuningRoundSchema: z.ZodObject<{
    /** Round number, 0-indexed. Round 0 = baseline. Must be a non-negative integer. */
    round: z.ZodNumber;
    /** ISO 8601 timestamp when the test render was produced. */
    rendered_at: z.ZodString;
    /** Path to the test render MP4 (relative to the node directory). */
    render_path: z.ZodString;
    /** Paths to extracted keyframe PNGs. */
    keyframe_paths: z.ZodArray<z.ZodString, "many">;
    /** Quality preset used for the test render. */
    quality: z.ZodEnum<["draft", "review", "proof"]>;
    /** Duration of the test render in seconds. Must be positive. */
    render_duration_seconds: z.ZodNumber;
    /**
     * Snapshot of the initial preset parameters at the START of this round.
     * Required for round 0 (baseline). Optional for subsequent rounds.
     */
    preset_snapshot: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    /**
     * The Director Agent's Visual Critique.
     * null for round 0 (baseline) and if the Director has not yet reviewed.
     */
    director_critique: z.ZodNullable<z.ZodString>;
    /**
     * The number of Priority 1 issues identified by the Director.
     * null if not yet reviewed or if round 0.
     */
    priority_1_count: z.ZodNullable<z.ZodNumber>;
    /**
     * HITL disposition of the Director's critique.
     * null for round 0 and if human has not yet reviewed.
     */
    hitl_disposition: z.ZodNullable<z.ZodEnum<["approved", "modified", "rejected", "overridden"]>>;
    /**
     * Human's notes on the disposition.
     */
    hitl_notes: z.ZodNullable<z.ZodString>;
    /**
     * The feedback actually passed to the Code Agent.
     */
    approved_feedback: z.ZodNullable<z.ZodString>;
    /**
     * Summary of parameter changes made by the Code Agent.
     */
    changes_made: z.ZodNullable<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    round: number;
    quality: "draft" | "review" | "proof";
    rendered_at: string;
    render_path: string;
    keyframe_paths: string[];
    render_duration_seconds: number;
    preset_snapshot: Record<string, unknown> | null;
    director_critique: string | null;
    priority_1_count: number | null;
    hitl_disposition: "rejected" | "approved" | "modified" | "overridden" | null;
    hitl_notes: string | null;
    approved_feedback: string | null;
    changes_made: string | null;
}, {
    round: number;
    quality: "draft" | "review" | "proof";
    rendered_at: string;
    render_path: string;
    keyframe_paths: string[];
    render_duration_seconds: number;
    preset_snapshot: Record<string, unknown> | null;
    director_critique: string | null;
    priority_1_count: number | null;
    hitl_disposition: "rejected" | "approved" | "modified" | "overridden" | null;
    hitl_notes: string | null;
    approved_feedback: string | null;
    changes_made: string | null;
}>;
/** TypeScript type inferred from the TuningRound Zod schema. */
export type TuningRound = z.infer<typeof TuningRoundSchema>;
/**
 * The complete tuning log for a tuning objective.
 */
export declare const TuningLogSchema: z.ZodObject<{
    /** The objective ID (e.g., 'OBJ-059'). */
    objective_id: z.ZodString;
    /** The geometry or preset being tuned. */
    target: z.ZodString;
    /** The camera path(s) being tested. */
    camera_paths: z.ZodArray<z.ZodString, "many">;
    /** Ordered list of tuning rounds. Round 0 is the baseline. */
    rounds: z.ZodArray<z.ZodObject<{
        /** Round number, 0-indexed. Round 0 = baseline. Must be a non-negative integer. */
        round: z.ZodNumber;
        /** ISO 8601 timestamp when the test render was produced. */
        rendered_at: z.ZodString;
        /** Path to the test render MP4 (relative to the node directory). */
        render_path: z.ZodString;
        /** Paths to extracted keyframe PNGs. */
        keyframe_paths: z.ZodArray<z.ZodString, "many">;
        /** Quality preset used for the test render. */
        quality: z.ZodEnum<["draft", "review", "proof"]>;
        /** Duration of the test render in seconds. Must be positive. */
        render_duration_seconds: z.ZodNumber;
        /**
         * Snapshot of the initial preset parameters at the START of this round.
         * Required for round 0 (baseline). Optional for subsequent rounds.
         */
        preset_snapshot: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        /**
         * The Director Agent's Visual Critique.
         * null for round 0 (baseline) and if the Director has not yet reviewed.
         */
        director_critique: z.ZodNullable<z.ZodString>;
        /**
         * The number of Priority 1 issues identified by the Director.
         * null if not yet reviewed or if round 0.
         */
        priority_1_count: z.ZodNullable<z.ZodNumber>;
        /**
         * HITL disposition of the Director's critique.
         * null for round 0 and if human has not yet reviewed.
         */
        hitl_disposition: z.ZodNullable<z.ZodEnum<["approved", "modified", "rejected", "overridden"]>>;
        /**
         * Human's notes on the disposition.
         */
        hitl_notes: z.ZodNullable<z.ZodString>;
        /**
         * The feedback actually passed to the Code Agent.
         */
        approved_feedback: z.ZodNullable<z.ZodString>;
        /**
         * Summary of parameter changes made by the Code Agent.
         */
        changes_made: z.ZodNullable<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        round: number;
        quality: "draft" | "review" | "proof";
        rendered_at: string;
        render_path: string;
        keyframe_paths: string[];
        render_duration_seconds: number;
        preset_snapshot: Record<string, unknown> | null;
        director_critique: string | null;
        priority_1_count: number | null;
        hitl_disposition: "rejected" | "approved" | "modified" | "overridden" | null;
        hitl_notes: string | null;
        approved_feedback: string | null;
        changes_made: string | null;
    }, {
        round: number;
        quality: "draft" | "review" | "proof";
        rendered_at: string;
        render_path: string;
        keyframe_paths: string[];
        render_duration_seconds: number;
        preset_snapshot: Record<string, unknown> | null;
        director_critique: string | null;
        priority_1_count: number | null;
        hitl_disposition: "rejected" | "approved" | "modified" | "overridden" | null;
        hitl_notes: string | null;
        approved_feedback: string | null;
        changes_made: string | null;
    }>, "many">;
    /**
     * Current convergence status.
     * 'in_progress' — rounds are ongoing.
     * 'converged' — human has signed off (no P1 issues).
     * 'abandoned' — tuning was stopped without convergence.
     */
    status: z.ZodEnum<["in_progress", "converged", "abandoned"]>;
    /** ISO 8601 timestamp of last update. */
    updated_at: z.ZodString;
}, "strip", z.ZodTypeAny, {
    status: "in_progress" | "converged" | "abandoned";
    objective_id: string;
    target: string;
    camera_paths: string[];
    rounds: {
        round: number;
        quality: "draft" | "review" | "proof";
        rendered_at: string;
        render_path: string;
        keyframe_paths: string[];
        render_duration_seconds: number;
        preset_snapshot: Record<string, unknown> | null;
        director_critique: string | null;
        priority_1_count: number | null;
        hitl_disposition: "rejected" | "approved" | "modified" | "overridden" | null;
        hitl_notes: string | null;
        approved_feedback: string | null;
        changes_made: string | null;
    }[];
    updated_at: string;
}, {
    status: "in_progress" | "converged" | "abandoned";
    objective_id: string;
    target: string;
    camera_paths: string[];
    rounds: {
        round: number;
        quality: "draft" | "review" | "proof";
        rendered_at: string;
        render_path: string;
        keyframe_paths: string[];
        render_duration_seconds: number;
        preset_snapshot: Record<string, unknown> | null;
        director_critique: string | null;
        priority_1_count: number | null;
        hitl_disposition: "rejected" | "approved" | "modified" | "overridden" | null;
        hitl_notes: string | null;
        approved_feedback: string | null;
        changes_made: string | null;
    }[];
    updated_at: string;
}>;
/** TypeScript type inferred from the TuningLog Zod schema. */
export type TuningLog = z.infer<typeof TuningLogSchema>;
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
export declare function countBudgetRounds(rounds: TuningRound[]): number;
//# sourceMappingURL=tuning-log-schema.d.ts.map