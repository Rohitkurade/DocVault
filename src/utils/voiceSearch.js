export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isVoiceSearchSupported() {
  return Boolean(getSpeechRecognitionConstructor());
}

/**
 * Strips common conversational voice command prefixes/suffixes
 * so spoken queries like "find my passport document" become "passport".
 */
export function cleanVoiceQuery(rawTranscript) {
  if (typeof rawTranscript !== 'string') return '';
  const trimmed = rawTranscript.trim();
  if (!trimmed) return '';

  const stripped = trimmed
    .replace(
      /^(please\s+)?(find|show|search|open|get|locate|look\s+up)\s+(for\s+)?(me\s+)?(my\s+|the\s+)?/i,
      ''
    )
    .replace(/\s+(documents?|files?|pdfs?)$/i, '')
    .trim();

  return stripped || trimmed;
}

export function mapVoiceErrorMessage(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied. Please allow mic access in your browser.';
    case 'no-speech':
      return 'No speech detected. Tap the mic and try speaking again.';
    case 'audio-capture':
      return 'No microphone was found on this device.';
    case 'network':
      return 'Voice recognition network error. Please check your connection.';
    case 'aborted':
      return '';
    default:
      return 'Could not recognize voice input. Please try again.';
  }
}
