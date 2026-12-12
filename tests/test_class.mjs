import assert from 'node:assert/strict';
import { makeQ, pickFresh, pickDue, pickGrammar, grammarDue, levelStatus, applyResult, defaultState, normalizeState, nextLevel, promptFor, PACES } from '../js/classroom.js';
const W = (id, level, topic) => ({ id, fi: id, vi: id, level, topic });
const words = [W('a', 'A1', 't1'), W('b', 'A1', 't1'), W('c', 'A1', 't2'), W('d', 'A1', 't2'), W('e', 'A1', 't2'), W('f', 'A2', 't3')];
const prog = new Map([['a', { id: 'a', seen: 1, due: 0 }]]);
// chọn từ mới: chủ đề còn nhiều từ nhất (t2), chỉ đúng cấp, bỏ từ đã học
let f = pickFresh(words, prog, 'A1', 2);
assert.deepEqual(f.map((w) => w.id), ['c', 'd']);
f = pickFresh(words, prog, 'A1', 4);
assert.equal(f.length, 4); assert.ok(!f.some((w) => w.id === 'a' || w.level !== 'A1'));
// từ đến hạn
assert.deepEqual(pickDue(words, prog, 1000).map((w) => w.id), ['a']);
// ngữ pháp
const m = { books: [{ id: '1', topics: [{ id: 'x' }, { id: 'y' }] }] };
assert.equal(pickGrammar(m, 'A1', {}).id, 'x');
assert.equal(pickGrammar(m, 'A1', { x: 1 }).id, 'y');
assert.equal(pickGrammar(m, 'A1', { x: 1, y: 1 }), null);
assert.equal(pickGrammar(m, 'C1', {}), null);
assert.equal(grammarDue({ lesson: 1, pace: 1 }), true);
assert.equal(grammarDue({ lesson: 2, pace: 1 }), false);
assert.equal(grammarDue({ lesson: 3, pace: 2 }), true);
// trạng thái cấp
const st = levelStatus(words, new Map(['b', 'c', 'd', 'e'].map((i) => [i, { id: i, seen: 1 }])), m, 'A1', { x: 1, y: 1 });
assert.equal(st.seen, 4); assert.equal(st.total, 5); assert.equal(st.ready, false);
const st2 = levelStatus(words, new Map(['a', 'b', 'c', 'd', 'e'].map((i) => [i, { id: i, seen: 1 }])), m, 'A1', { x: 1, y: 1 });
assert.equal(st2.ready, true);
// điểm và nhịp: học nhanh
let s = defaultState('A1');
let r = applyResult(s, 95); assert.equal(r.outcome, 'advance'); assert.equal(r.state.lesson, 2); assert.equal(r.state.pace, 1);
r = applyResult(r.state, 100); assert.equal(r.state.pace, 2); assert.equal(r.paceChange, 1);
r = applyResult(r.state, 100); r = applyResult(r.state, 100); assert.equal(r.state.pace, PACES.length - 1);
// học chậm: lặp lại, hai lần thì giảm nhịp
s = defaultState('A1');
r = applyResult(s, 40); assert.equal(r.outcome, 'repeat'); assert.equal(r.state.lesson, 1); assert.equal(r.state.pace, 1);
r = applyResult(r.state, 30); assert.equal(r.state.pace, 0); assert.equal(r.paceChange, -1);
r = applyResult(r.state, 20); r = applyResult(r.state, 20); assert.equal(r.state.pace, 0);
// điểm vừa: qua bài nhưng không đổi nhịp
r = applyResult(defaultState('B1'), 75); assert.equal(r.outcome, 'advance'); assert.equal(r.paceChange, 0);
assert.ok(r.state.log.length === 1 && r.state.log[0].pct === 75);
// chuẩn hoá và tiện ích
assert.equal(normalizeState(null), null); assert.equal(normalizeState({ level: 'Z9' }), null);
assert.equal(normalizeState({ level: 'B2', pace: 9 }).pace, PACES.length - 1);
assert.equal(nextLevel('A1'), 'A2'); assert.equal(nextLevel('C2'), null);
assert.equal(promptFor('B1', 1).kind, 'speak'); assert.equal(promptFor('B1', 2).kind, 'write');
const mq = makeQ(words[0], words); assert.equal(mq.options[0], 'a'); assert.equal(mq.options.length, 4 > words.length - 1 ? words.length : 4); assert.equal(new Set(mq.options).size, mq.options.length);
console.log('test_class: OK (chọn từ, ngữ pháp, nhịp nhanh/chậm, lên cấp)');
