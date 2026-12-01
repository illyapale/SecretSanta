// Secret Santa draw: assigns every participant exactly one recipient so that
// nobody gives to themselves, couples never draw each other, and (optionally)
// people only give to someone of the same gender.

export class DrawError extends Error {
  constructor(message) {
    super(message);
    this.name = "DrawError";
  }
}

/**
 * @param {{id: string, name: string, gender?: string|null}[]} participants
 * @param {{pairs?: [string, string][], matchByGender?: boolean, random?: () => number}} options
 * @returns {Map<string, string>} giver id -> receiver id
 */
export function draw(participants, { pairs = [], matchByGender = false, random = Math.random } = {}) {
  validate(participants, pairs, matchByGender);

  const partnerOf = new Map();
  for (const [a, b] of pairs) {
    partnerOf.set(a, b);
    partnerOf.set(b, a);
  }
  const canGive = (giver, receiver) =>
    giver.id !== receiver.id &&
    partnerOf.get(giver.id) !== receiver.id &&
    (!matchByGender || giver.gender === receiver.gender);

  // Candidate receivers for each giver, in random order so the result is random.
  const candidates = participants.map((giver) =>
    shuffle(participants.filter((r) => canGive(giver, r)), random),
  );

  for (let i = 0; i < participants.length; i++) {
    if (candidates[i].length === 0) {
      const p = participants[i];
      const reasons = [];
      if (partnerOf.has(p.id)) reasons.push("they can't draw their partner");
      if (matchByGender) reasons.push(`they can only give to another ${p.gender === "male" ? "boy" : "girl"}`);
      throw new DrawError(
        `${p.name} has nobody they are allowed to give a gift to` +
          (reasons.length ? ` (${reasons.join(" and ")}).` : ".") +
          " Add more people or change the rules.",
      );
    }
  }

  // Perfect bipartite matching (givers -> receivers) with augmenting paths.
  // If none exists, no valid draw exists for these rules.
  const index = new Map(participants.map((p, i) => [p.id, i]));
  const receiverOwner = new Array(participants.length).fill(-1);
  const order = shuffle([...participants.keys()], random);

  for (const g of order) {
    const seen = new Array(participants.length).fill(false);
    if (!augment(g, seen)) {
      throw new DrawError(
        "No valid draw exists with these rules. Add more participants, remove a couple, or turn gender matching off.",
      );
    }
  }

  function augment(g, seen) {
    for (const r of candidates[g]) {
      const ri = index.get(r.id);
      if (seen[ri]) continue;
      seen[ri] = true;
      if (receiverOwner[ri] === -1 || augment(receiverOwner[ri], seen)) {
        receiverOwner[ri] = g;
        return true;
      }
    }
    return false;
  }

  const result = new Map();
  receiverOwner.forEach((g, ri) => result.set(participants[g].id, participants[ri].id));
  return result;
}

function validate(participants, pairs, matchByGender) {
  if (participants.length < 3) {
    throw new DrawError("Add at least 3 participants before drawing.");
  }
  const ids = new Set(participants.map((p) => p.id));
  const paired = new Set();
  for (const [a, b] of pairs) {
    if (!ids.has(a) || !ids.has(b)) throw new DrawError("A couple refers to a participant who is not in this event.");
    for (const id of [a, b]) {
      if (paired.has(id)) {
        const p = participants.find((x) => x.id === id);
        throw new DrawError(`${p.name} is in more than one couple.`);
      }
      paired.add(id);
    }
  }
  if (matchByGender) {
    const missing = participants.filter((p) => p.gender !== "male" && p.gender !== "female");
    if (missing.length) {
      throw new DrawError(
        `Gender matching is on, but no gender is set for: ${missing.map((p) => p.name).join(", ")}.`,
      );
    }
    for (const g of ["male", "female"]) {
      const count = participants.filter((p) => p.gender === g).length;
      if (count === 1) {
        throw new DrawError(
          `Gender matching is on, but there is only one ${g === "male" ? "boy" : "girl"}, so they have nobody to give to. Add another or turn gender matching off.`,
        );
      }
    }
  }
}

function shuffle(arr, random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
