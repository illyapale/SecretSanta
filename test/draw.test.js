import { test } from "node:test";
import assert from "node:assert/strict";
import { draw, DrawError } from "../src/draw.js";

const people = (spec) =>
  spec.split(" ").map((s) => {
    const [id, gender] = s.split(":");
    return { id, name: id, gender: gender === "m" ? "male" : gender === "f" ? "female" : null };
  });

function assertValid(ps, result, { pairs = [], matchByGender = false } = {}) {
  assert.equal(result.size, ps.length);
  const receivers = new Set(result.values());
  assert.equal(receivers.size, ps.length, "everyone receives exactly once");
  const byId = new Map(ps.map((p) => [p.id, p]));
  for (const [g, r] of result) {
    assert.notEqual(g, r, "nobody gives to themselves");
    for (const [a, b] of pairs) {
      assert.ok(!(g === a && r === b) && !(g === b && r === a), `couple ${a}/${b} drew each other`);
    }
    if (matchByGender) assert.equal(byId.get(g).gender, byId.get(r).gender);
  }
}

test("basic draw is a valid derangement", () => {
  const ps = people("a b c d e");
  for (let i = 0; i < 200; i++) assertValid(ps, draw(ps));
});

test("couples never draw each other", () => {
  const ps = people("a b c d e f");
  const pairs = [["a", "b"], ["c", "d"], ["e", "f"]];
  for (let i = 0; i < 200; i++) assertValid(ps, draw(ps, { pairs }), { pairs });
});

test("gender matching keeps males with males and females with females", () => {
  const ps = people("a:m b:m c:m d:f e:f f:f g:f");
  for (let i = 0; i < 200; i++) assertValid(ps, draw(ps, { matchByGender: true }), { matchByGender: true });
});

test("gender matching combined with same-gender couples", () => {
  const ps = people("a:m b:m c:m d:m e:f f:f g:f");
  const pairs = [["a", "b"]];
  for (let i = 0; i < 200; i++) {
    assertValid(ps, draw(ps, { pairs, matchByGender: true }), { pairs, matchByGender: true });
  }
});

test("result is random", () => {
  const ps = people("a b c d e f");
  const seen = new Set();
  for (let i = 0; i < 100; i++) seen.add(JSON.stringify([...draw(ps)]));
  assert.ok(seen.size > 10);
});

test("too few participants", () => {
  assert.throws(() => draw(people("a b")), DrawError);
});

test("couple in a group of three is impossible", () => {
  assert.throws(() => draw(people("a b c"), { pairs: [["a", "b"]] }), /No valid draw|nobody/);
});

test("only one person of a gender", () => {
  assert.throws(() => draw(people("a:m b:f c:f d:f"), { matchByGender: true }), /only one male participant/);
});

test("missing gender when gender matching is on", () => {
  assert.throws(() => draw(people("a:m b:m c d:f e:f"), { matchByGender: true }), /no gender is set for: c/);
});

test("two people of a gender who are a couple", () => {
  assert.throws(
    () => draw(people("a:m b:m c:f d:f e:f"), { matchByGender: true, pairs: [["a", "b"]] }),
    /a has nobody they are allowed to give a gift to \(they can't draw their partner and they can only give to another male participant\)/,
  );
});

test("person in two couples is rejected", () => {
  assert.throws(() => draw(people("a b c d"), { pairs: [["a", "b"], ["a", "c"]] }), /more than one couple/);
});

test("gender matching is ignored when off", () => {
  const ps = people("a:m b:f c:f");
  assertValid(ps, draw(ps));
});
