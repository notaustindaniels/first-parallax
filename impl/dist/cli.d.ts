#!/usr/bin/env node
/**
 * depthkit CLI — Commander-based CLI with render, validate, and preview commands.
 * OBJ-046 — CLI Interface
 *
 * @module
 */
import { Command } from 'commander';
/**
 * Creates and configures the Commander program instance.
 * Exported for testing — allows invoking CLI commands programmatically
 * without spawning a child process.
 *
 * The returned program has exitOverride() enabled. Instead of calling
 * process.exit(), Commander throws a CommanderError with exitCode and
 * message.
 *
 * @returns Configured Commander.Command instance with all commands registered.
 */
export declare function createProgram(): Command;
//# sourceMappingURL=cli.d.ts.map