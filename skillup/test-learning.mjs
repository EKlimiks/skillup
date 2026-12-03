import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = (filename) => readFileSync(new URL(filename, import.meta.url), 'utf8');
const { skills, checkAnswer } = runInNewContext(
  read('./content.js') + '\n' + read('./study.js') + '\n({ skills: SKILLS, checkAnswer })',
);

test('old lesson and card keys still identify a graded exercise', () => {
  const counts = {
    en: [8, 8, 6, 8, 8],
    js: [6, 6, 6, 6, 6],
    fo: [6, 6, 6, 6, 6],
    mo: [6, 6, 6, 6, 6],
    sc: [6, 6, 6, 6, 6],
    ca: [6, 6, 6, 6, 6],
  };
  const lessons = skills.flatMap((skill) => skill.lessons);
  const ids = new Set(lessons.map((lesson) => lesson.id));
  assert.equal(lessons.length, 30);
  assert.equal(ids.size, lessons.length);

  for (const [prefix, sizes] of Object.entries(counts)) {
    sizes.forEach((size, index) => {
      const id = prefix + '-' + (index + 1);
      assert.equal(lessons.find((lesson) => lesson.id === id)?.cards.length, size, id);
    });
  }

  for (const { id, guide, cards } of lessons) {
    assert(guide.idea && guide.example && guide.takeaway, id);
    assert(cards[guide.first ?? 0], id);
    for (const card of cards) {
      assert(card.q.trim() && card.explain.trim(), id);
      if (card.type === 'choice') {
        assert(card.options.length >= 3 && card.options[card.a], card.q);
        assert.equal(new Set(card.options).size, card.options.length, card.q);
      } else if (card.type === 'build') {
        assert(checkAnswer(card.parts.join(' '), [card.a]), card.q);
        assert(!checkAnswer(card.parts.slice(0, -1).join(' '), [card.a]), card.q);
      } else {
        assert.equal(card.type, 'type', card.q);
        assert(checkAnswer(card.a, card.accept), card.q);
      }
    }
  }
});

test('grading accepts orthography variants and rejects partial or changed values', () => {
  assert(checkAnswer('  PLEASE! ', ['please']));
  assert(checkAnswer('ЧЁРНО‑БЕЛЫЙ', ['черно-белый']));
  assert(checkAnswer('I’m here.', ["I'm here"]));
  assert(checkAnswer('[1, 2, 3]', ['[1,2,3]']));
  assert(!checkAnswer('not please', ['please']));
  assert(!checkAnswer('-8', ['8']));
  assert(!checkAnswer('[1,3,2]', ['[1,2,3]']));
});
