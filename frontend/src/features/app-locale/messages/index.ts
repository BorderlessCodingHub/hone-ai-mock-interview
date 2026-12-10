import type { AppLocale } from "../app-locale";
import { en, type AppMessages } from "./en";
import { pt } from "./pt";

export type { AppMessages };

export const APP_MESSAGES: Record<AppLocale, AppMessages> = { en, pt };
