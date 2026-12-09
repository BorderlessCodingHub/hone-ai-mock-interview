import type { InterviewLocale } from "@/types/interview";

/** The composer's editing tools: the code block toggle and expand. */
export type ComposerEditorCopy = {
  insertCodeBlock: string;
  exitCodeBlock: string;
  /** Touch hint while the caret is in a code block. */
  codeBlockCue: string;
  /** Screen-reader hint while the caret is in a code block. */
  codeBlockCueLabel: string;
  expandEditor: string;
  collapseEditor: string;
};

const copy: Record<InterviewLocale, ComposerEditorCopy> = {
  en: {
    insertCodeBlock: "Insert code block",
    exitCodeBlock: "Exit code block",
    codeBlockCue: "Code block · tap </> to exit",
    codeBlockCueLabel:
      "You are in a code block. The code button leaves it and continues on a new line of text.",
    expandEditor: "Expand editor",
    collapseEditor: "Collapse editor",
  },
  pt: {
    insertCodeBlock: "Inserir bloco de código",
    exitCodeBlock: "Sair do bloco de código",
    codeBlockCue: "Código · toque em </> para sair",
    codeBlockCueLabel:
      "Você está em um bloco de código. O botão de código sai dele e continua numa nova linha de texto.",
    expandEditor: "Expandir editor",
    collapseEditor: "Recolher editor",
  },
};

export function getComposerEditorCopy(
  locale: InterviewLocale,
): ComposerEditorCopy {
  return copy[locale] ?? copy.en;
}
