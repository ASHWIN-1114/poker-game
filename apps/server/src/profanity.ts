// Very small, friendly filter for when the host turns it on. Masks the middle of matched words.
const WORDS = ["fuck", "shit", "bitch", "cunt", "asshole", "dick", "bastard", "slut", "whore", "fag", "retard", "nigger", "nigga"];
const RE = new RegExp(`\\b(${WORDS.join("|")})\\w*`, "gi");

export const cleanText = (text: string) => text.replace(RE, (w) => w[0] + "*".repeat(Math.max(1, w.length - 2)) + w[w.length - 1]);
