// Pure ticket stamp for the PRs payload. server.mjs cannot be imported in tests: it listens on load.
// withLocalTickets reads each manifest and passes it here.

/** Flattens shippedTo whether /stow-knowledge stored a string or a list of strings. */
export function shippedToText(value) {
  if (value == null || value === false) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(shippedToText).filter(Boolean).join('\n');
  if (typeof value === 'object') return shippedToText(value.ref ?? value.url ?? value.text ?? '');
  return String(value);
}

/** True when shippedTo names this pull request by its URL or by #number / pull/number. */
export function shippedListsPr(shippedTo, pr) {
  const text = shippedToText(shippedTo);
  if (!text || !pr) return false;
  if (pr.url && text.includes(String(pr.url))) return true;
  const n = Number(pr.number);
  if (!Number.isInteger(n) || n < 0) return false;
  return new RegExp(`(?:#|\\bpull/)${n}(?!\\d)`).test(text);
}

/**
 * The localTicket object, or null when there is no manifest.
 * An empty object (unreadable JSON) still returns a ticket with blank title and stage.
 */
export function localTicketFields(ticketId, manifest, pr) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return null;
  return {
    id: ticketId,
    stage: manifest.workflowStage || '',
    title: typeof manifest.title === 'string' ? manifest.title : '',
    shipped: shippedListsPr(manifest.shippedTo, pr),
  };
}

/**
 * Copies localTicket onto each PR. `readManifest(id)` returns the parsed manifest, or null when the
 * folder is missing. The same ticket can ship on one PR and not another, so the manifest is read
 * once and applied per PR. The cached gh payload is not mutated.
 */
export async function enrichPrLists(data, readManifest) {
  const cache = new Map();
  const fieldsFor = async (pr) => {
    const id = pr?.ticketId;
    if (!id || !/^BS-\d+$/.test(id)) return null;
    if (!cache.has(id)) cache.set(id, Promise.resolve().then(() => readManifest(id)));
    const manifest = await cache.get(id);
    if (!manifest) return null;
    return localTicketFields(id, manifest, pr);
  };
  const enrich = async (list) => Promise.all((list || []).map(async (pr) => {
    const localTicket = await fieldsFor(pr);
    return localTicket ? { ...pr, localTicket } : pr;
  }));
  return {
    ...data,
    needsReview: await enrich(data?.needsReview),
    mine: await enrich(data?.mine),
    recent: await enrich(data?.recent),
  };
}
