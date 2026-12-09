import type { InterviewLocale } from "@/features/interview-locale/use-interview-locale";

export type SttCopy = {
  record: string;
  stop: string;
  transcribe: string;
  discard: string;
  tooShort: string;
  permissionDenied: string;
  transcribing: string;
  genericError: string;
  rateLimited: string;
  unsupported: string;
  cancel: string;
  timeout: string;
  noSpeechDetected: string;
  recording: string;
  recorded: string;
  reviewTitle: string;
  reviewHint: string;
  reviewReady: string;
  use: string;
  useLabel: string;
  edit: string;
  editLabel: string;
  reRecord: string;
  retry: string;
  dismiss: string;
  errorTitle: string;
  sendAfterRecording: string;
  sendAfterReview: string;
  sendAfterError: string;
};

const sttCopy: Record<InterviewLocale, SttCopy> = {
  en: {
    record: "Record a voice answer",
    stop: "Stop recording",
    transcribe: "Transcribe",
    discard: "Discard",
    tooShort: "Recording is too short. Please try again.",
    permissionDenied: "Microphone permission was denied.",
    transcribing: "Transcribing…",
    genericError: "We couldn't transcribe your recording. Please try again.",
    rateLimited: "Too many transcription requests. Please try again later.",
    unsupported: "Your browser doesn't support audio recording.",
    cancel: "Cancel",
    timeout: "Transcription timed out. Please try again.",
    noSpeechDetected: "No speech detected in the recording. Please try again.",
    recording: "Recording…",
    recorded: "Recording ready. Transcribe it or discard it.",
    reviewTitle: "Voice transcript",
    reviewHint: "Not in your answer yet. Check it, then use it.",
    reviewReady:
      "Transcript ready to review. Use it, edit it, re-record or discard it.",
    use: "Use",
    useLabel: "Add transcript to your answer",
    edit: "Edit",
    editLabel: "Edit transcript",
    reRecord: "Re-record",
    retry: "Retry",
    dismiss: "Dismiss",
    errorTitle: "Transcription failed",
    sendAfterRecording: "Finish your voice answer to send",
    sendAfterReview: "Use or discard the transcript to send",
    sendAfterError: "Retry or dismiss the recording to send",
  },
  pt: {
    record: "Gravar uma resposta por voz",
    stop: "Parar gravação",
    transcribe: "Transcrever",
    discard: "Descartar",
    tooShort: "A gravação é muito curta. Tente novamente.",
    permissionDenied: "A permissão do microfone foi negada.",
    transcribing: "Transcrevendo…",
    genericError: "Não foi possível transcrever a gravação. Tente novamente.",
    rateLimited: "Muitas solicitações de transcrição. Tente novamente mais tarde.",
    unsupported: "Seu navegador não oferece suporte à gravação de áudio.",
    cancel: "Cancelar",
    timeout: "A transcrição demorou demais. Tente novamente.",
    noSpeechDetected: "Nenhuma fala detectada na gravação. Tente novamente.",
    recording: "Gravando…",
    recorded: "Gravação pronta. Transcreva ou descarte.",
    reviewTitle: "Transcrição de voz",
    reviewHint: "Ainda não está na sua resposta. Confira e depois use.",
    reviewReady:
      "Transcrição pronta para revisão. Use, edite, grave de novo ou descarte.",
    use: "Usar",
    useLabel: "Adicionar transcrição à sua resposta",
    edit: "Editar",
    editLabel: "Editar transcrição",
    reRecord: "Gravar de novo",
    retry: "Tentar de novo",
    dismiss: "Fechar",
    errorTitle: "A transcrição falhou",
    sendAfterRecording: "Conclua a resposta por voz para enviar",
    sendAfterReview: "Use ou descarte a transcrição para enviar",
    sendAfterError: "Tente de novo ou feche a gravação para enviar",
  },
};

export function getSttCopy(locale: InterviewLocale | "en" | "pt"): SttCopy {
  return sttCopy[locale];
}
