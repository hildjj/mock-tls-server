import {classNames, normalizeArgs} from '../lib/utils.js';
import {Buffer} from 'node:buffer';
import assert from 'node:assert/strict';
import test from 'node:test';

test('normalizeArgs', () => {
  assert.deepEqual(normalizeArgs(), {});
  assert.throws(() => normalizeArgs(() => 0));
});

test('classNames', () => {
  const o = Object.create(null);
  const n = classNames([1, 'two', null, {a: 1}, o, Buffer.from([])]);
  assert.deepEqual(n, ['1', 'two', 'null', 'Object', '{}', 'Buffer']);
});
