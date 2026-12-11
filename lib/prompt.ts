/** Step 2 (animate): seedance-1-lite turns the 3D animated Christmas still into the video. */
export const BASE_PROMPT =
  "3D animated Pixar-style Christmas movie scene. The 3D animated characters come alive: they break into big happy smiles, wave warmly at the camera, then blow a kiss. Twinkling Christmas tree lights, softly flickering fireplace, snow gently falling outside the frosty window, gentle slow camera push-in. Maintain a consistent crisp 3D animated movie style throughout. No text.";

/** Step 1 (cartoonize): google/nano-banana turns the customer's photo into a Pixar-style 3D animated Christmas scene. */
export const CARTOON_PROMPT =
  "Turn the person or people in this photo into an adorable, heart-warming Pixar-style 3D animated Christmas movie scene. Keep each person's exact likeness, age, hair, and warm natural smiles — charming, appealing Disney/Pixar 3D animated characters with natural expressive eyes (not exaggerated or creepy). Dress them in cozy matching festive Christmas outfits: chunky red, forest-green, and cream knit holiday sweaters and scarves, with cute knit Santa hats where natural. Place them together in a magical, cozy 3D animated Christmas Eve cabin with a glowing decorated Christmas tree, wrapped presents, twinkling warm fairy lights, a softly glowing fireplace, and gentle snow falling outside a frosty window. Cinematic Pixar 3D movie lighting, rich crisp colors, clean white balance (no yellow tint). No text, no letters, no signs.";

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
