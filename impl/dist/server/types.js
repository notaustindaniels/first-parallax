/**
 * Shared types for the depthkit HTTP server module.
 *
 * OBJ-055: n8n HTTP endpoint and job lifecycle types.
 *
 * @module
 */
import { z } from 'zod';
// ────────────────────────────────────────────
// Request / Response Types
// ────────────────────────────────────────────
/**
 * Zod schema for POST /jobs request body validation.
 */
export const CreateJobRequestSchema = z.object({
    topic: z.string().min(1, 'topic is required and must be a non-empty string'),
    duration: z.number().positive('duration must be a positive number'),
    style: z.string().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    fps: z.number().int().positive().optional(),
}).strict().passthrough();
// Use a looser schema that strips unknown fields
export const CreateJobRequestSchemaStrip = z.object({
    topic: z.string().min(1, 'topic is required and must be a non-empty string'),
    duration: z.number().positive('duration must be a positive number'),
    style: z.string().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    fps: z.number().int().positive().optional(),
});
//# sourceMappingURL=types.js.map