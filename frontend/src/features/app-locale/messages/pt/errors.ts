import type { ErrorsMessages } from "../en/errors";

/** Brazilian Portuguese copy for the `errors` namespace. Same shape as en. */
export const errors: ErrorsMessages = {
  server: "Algo deu errado do nosso lado. Tente novamente em instantes.",
  unavailable:
    "O Hone está temporariamente indisponível. Tente novamente em instantes.",
  timeout: "O Hone demorou demais para responder. Tente novamente em instantes.",
  network:
    "Não conseguimos falar com o Hone. Verifique sua conexão e tente novamente.",
  interrupted:
    "A conexão caiu antes de a resposta terminar. Verifique sua conexão e tente novamente.",
  turnInProgress:
    "Sua resposta anterior ainda está sendo processada. O retorno vai aparecer aqui em instantes.",
  sessionExpired: "Sua sessão expirou. Entre novamente para continuar.",
  refreshFailed: "Não foi possível atualizar os dados mais recentes.",
  fallback: "Tente novamente.",
  retrying: "Tentando novamente…",
  goBack: "Voltar",
};
