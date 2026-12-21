import "server-only";
import { ZodError } from "zod";
import { AppError } from "./errors";

export type Result<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

/** Turns expected failures into messages. Unexpected ones are logged and kept private. */
export async function run<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, code: e.code, message: e.message };
    if (e instanceof ZodError) return { ok: false, code: "input", message: e.issues[0]?.message ?? "Please check the form." };
    console.error(e);
    return { ok: false, code: "unknown", message: "Something went wrong. Please try again." };
  }
}
