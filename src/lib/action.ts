import "server-only";
import { ZodError } from "zod";
import { translateError } from "@/i18n/errors";
import { getLang } from "@/i18n/server";
import { AppError } from "./errors";

export type Result<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

/** Turns expected failures into messages in the visitor's language. Unexpected ones are logged and kept private. */
export async function run<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (e) {
    const fail = async (code: string, message: string): Promise<Result<T>> => ({ ok: false, code, message: translateError(message, await getLang()) });
    if (e instanceof AppError) return fail(e.code, e.message);
    if (e instanceof ZodError) return fail("input", e.issues[0]?.message ?? "Please check the form.");
    console.error(e);
    return fail("unknown", "Something went wrong. Please try again.");
  }
}
