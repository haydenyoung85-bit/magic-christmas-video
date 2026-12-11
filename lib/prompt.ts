/** Step 2 (animate): seedance-1-lite turns the cartoonized still into the video. */
export const BASE_PROMPT =
  "Warm painterly storybook cartoon illustration. The cartoon characters come alive: they break into a big happy smile, wave warmly at the camera, then blow a kiss. Softly falling snow, twinkling Christmas lights, gentle slow camera push-in. Maintain a consistent storybook cartoon illustration style throughout, hand-painted look. No text.";

/** Step 1 (cartoonize): flux-kontext-pro turns the customer's photo into a storybook illustration. */
export const CARTOON_PROMPT =
  "Transform this photo into a warm storybook cartoon illustration: painterly brushwork, rich Christmas reds and greens, cozy glowing holiday atmosphere with twinkling lights and a decorated Christmas tree, gentle falling snow. Keep each person's exact likeness, age, hairstyle, clothing colors, pose and friendly expression, drawn as charming storybook cartoon characters. No text, no signs, no letters or writing anywhere in the image.";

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
