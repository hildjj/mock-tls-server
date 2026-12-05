import {HalfSocket, MockSocket} from '../lib/socket.js';
import {Buffer} from 'node:buffer';
import assert from 'node:assert/strict';
import {inspect} from 'node:util';
import {pEvent} from 'p-event';
import test from 'node:test';

test('HalfSocket', async () => {
  const hs = new HalfSocket('foo');
  assert.equal(hs.name, 'foo');
  process.nextTick(() => hs.write('bar'));
  const written = await pEvent(hs, 'written');
  assert.deepEqual(written, Buffer.from('bar'));
});

test('MockSocket', async () => {
  const ms = new MockSocket();
  assert(ms);

  // Write on client comes out as data on server
  process.nextTick(() => ms.clientSocket.write('bar'));
  const s_recv = await pEvent(ms.serverSocket, 'data');
  assert.deepEqual(s_recv, Buffer.from('bar'));

  // Write on server comes out as data on client
  process.nextTick(() => ms.serverSocket.write('baz'));
  const c_recv = await pEvent(ms.clientSocket, 'data');
  assert.deepEqual(c_recv, Buffer.from('baz'));

  process.nextTick(() => ms.clientSocket.end());
  // Since allowHalfOpen is false.
  // cli.end => srv.'end' => srv.end => cli.'finish' => cli.'close'
  const c_close = await pEvent(ms.clientSocket, 'close');
  assert.equal(c_close, undefined);
});

test('inspect', () => {
  const hs = new HalfSocket('foo');
  assert.equal(inspect(hs), '[HalfSocket "foo"]');
});
