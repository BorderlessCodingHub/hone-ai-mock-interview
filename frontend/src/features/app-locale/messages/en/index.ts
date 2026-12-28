// Combines the per-namespace files. Each namespace has one owner; edit
// your own <ns>.ts, not this index (see ../../README.md).
import { common } from "./common";
import { shell } from "./shell";
import { dashboard } from "./dashboard";
import { profile } from "./profile";
import { resumes } from "./resumes";
import { onboarding } from "./onboarding";
import { pwa } from "./pwa";
import { quota } from "./quota";
import { errors } from "./errors";
import { practice } from "./practice";
import { interview } from "./interview";
import { study } from "./study";
import { feedback } from "./feedback";
import { review } from "./review";
import { guide } from "./guide";

export const en = {
  common,
  shell,
  dashboard,
  profile,
  resumes,
  onboarding,
  pwa,
  quota,
  errors,
  practice,
  interview,
  study,
  feedback,
  review,
  guide,
};

/** Shape every locale must match; derived from the English copy. */
export type AppMessages = typeof en;
