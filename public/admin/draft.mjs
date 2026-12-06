export const DRAFT_KEY = 'h3h.editor.draft.v1';
export function readDraft(storage) {
  try {
    const draft = JSON.parse(storage.getItem(DRAFT_KEY));
    const c = draft?.content;
    if (draft?.version !== 1 || typeof draft.revision !== 'string' || !Number.isFinite(draft.savedAt) || !c?.hero || !c.now || !c.cats || !c.letter || !c.additions || !Array.isArray(c.cards) || c.cards.length !== 3 || !Array.isArray(c.entries)) return null;
    const object = value => value && typeof value === 'object' && !Array.isArray(value);
    if (![c.hero,c.now,c.cats,c.letter,c.additions,...c.cards,...c.entries].every(object) || !Array.isArray(c.letter.paragraphs) || c.letter.paragraphs.length !== 3) return null;
    return draft;
  } catch { return null; }
}
export function writeDraft(storage, content, revision, now = Date.now()) {
  try { storage.setItem(DRAFT_KEY, JSON.stringify({version:1, content, revision, savedAt:now})); return true; } catch { return false; }
}
export function removeDraft(storage) { try { storage.removeItem(DRAFT_KEY); return true; } catch { return false; } }
