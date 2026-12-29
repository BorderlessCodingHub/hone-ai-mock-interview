import { z } from "zod";

import { isValidTimeZone } from "../service/local-date";

export const evolutionQuerySchema = z.object({
  /** The user's IANA time zone, so weeks start on their Monday. */
  tz: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine(isValidTimeZone, "Unknown time zone")
    .optional(),
});
