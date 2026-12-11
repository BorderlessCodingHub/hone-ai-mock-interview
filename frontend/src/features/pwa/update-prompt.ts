// Routes where a reload would cut off live work: an interview room and a
// review (study) session chat. Their reports and every other page are safe.
const SESSION_PATH = /^\/(interview|review-session)\/[^/]+\/?$/;

/** True while the user is inside an active interview or study session. */
export function isSessionPath(pathname: string | null | undefined): boolean {
  return !!pathname && SESSION_PATH.test(pathname);
}
