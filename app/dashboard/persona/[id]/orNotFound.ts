import { notFound } from "next/navigation";
import { PersonaNotFoundError } from "@/services/persona";

// The layout already answers 404 for a missing or foreign persona; the page loads data in parallel,
// so it must end in the same 404 instead of an unhandled error in the server log.
export async function orNotFound<T>(load: Promise<T>): Promise<T> {
  try {
    return await load;
  } catch (err) {
    if (err instanceof PersonaNotFoundError) notFound();
    throw err;
  }
}
