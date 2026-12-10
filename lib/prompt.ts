export const BASE_PROMPT =
  "A warm, joyful Christmas moment. The person (or people) in the photo smile big, wave at the camera, then blow a kiss. Their faces and features stay exactly the same as in the photo. Soft snow falls, warm twinkling Christmas lights glow in the background, cozy festive atmosphere, gentle slow camera push-in. Natural, realistic motion, high detail.";

export const MAX_NAMES = 3;
export const MAX_NAME_LENGTH = 30;
export const MAX_MESSAGE_LENGTH = 120;

/** Remove quotes and control characters from user text. */
export function cleanText(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f"“”]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * The AI model is never asked to draw text (models misspell it). Names and the message are
 * overlaid afterwards by composeGiftVideo, so the prompt is the same for every order.
 */
export function buildPrompt(_input?: { names?: string[]; message?: string }): string {
  return BASE_PROMPT;
}
