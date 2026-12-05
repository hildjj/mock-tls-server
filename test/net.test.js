import {Buffer} from 'node:buffer';
import assert from 'node:assert/strict';
import net from '../lib/net.js';
import {pEvent} from 'p-event';
import {promisify} from 'node:util';
import test from 'node:test';

async function emitsError(fun, code) {
  const o = fun();
  const err = await pEvent(o, 'error');
  assert(err instanceof Error);
  if (code) {
    assert.equal(err.code, code);
  }
}

test('echo server', async () => {
  const srv = net.createServer(s => {
    s.write('Echo\n');
    s.pipe(s); // Includes end()
  });

  assert.throws(() => srv.listen(Symbol('bad')));
  srv.listen(8000);
  await pEvent(srv, 'listening');
  assert.equal(srv.port, 8000);
  assert.equal(srv.address(), 'mock:8000');

  await emitsError(() => srv.listen(null), 'ERR_SERVER_ALREADY_LISTEN');

  const srv2 = net.createServer(null, s => s.end());
  await emitsError(() => srv2.listen(8000), 'EADDRINUSE');

  assert.equal(net.getServer(8000), srv);

  const cli = net.connect(8000, () => {
    cli.end('foo');
  });
  const bufs = [];
  cli.on('data', chunk => bufs.push(chunk));
  await pEvent(cli, 'close');
  assert.equal(Buffer.concat(bufs).toString(), 'Echo\nfoo');
  assert.equal(srv.clients.size, 0);
  srv.close(); // All clients already closed
  await pEvent(srv, 'close');
  assert.equal(srv.port, null);
  assert.equal(srv.address(), null);
});

test('bad inputs', async () => {
  assert.throws(() => net.connect(Symbol('bad')));
  assert.throws(() => net.connect(null));
  await emitsError(() => net.connect({port: 1}), 'ECONNREFUSED');
});

test('unused port', async () => {
  const srv = net.createServer();
  srv.listen({port: 1024});
  await pEvent(srv, 'listening');

  const srv2 = net.createServer();
  let listened = false;
  srv2.listen(() => (listened = true));
  await pEvent(srv2, 'listening');
  assert.equal(srv2.port, 1025);
  assert(listened);
  srv2.close();

  let closed = false;
  srv.close(() => (closed = true));
  await pEvent(srv, 'close');
  assert(closed);
});

test('close with active clients', async () => {
  const srv = net.createServer(s => {
    s.write('wait');
    s.on('data', () => ({})); // Drain data so 'finish' fires
  });
  srv.listen(8001);
  await pEvent(srv, 'listening');
  const cli = net.connect(8001);

  let cliClosed = false;
  cli.on('data', () => ({})); // Drain data so 'finish' fires
  cli.on('close', () => (cliClosed = true));
  await pEvent(cli, 'connect');
  assert(!cliClosed);

  srv.close();
  await pEvent(srv, 'close');
  assert(cliClosed);
});

test('not listening', () => {
  const srv = net.createServer(s => s.on('data', () => ({})));
  assert.throws(() => srv._addClient());
});

test('getConnections', async () => {
  const srv = net.createServer();
  assert.throws(() => srv.getConnections());
  const gc = promisify(srv.getConnections);
  await assert.rejects(() => gc.call(srv));

  srv.listen(8002);
  await pEvent(srv, 'listening');
  assert.equal(await gc.call(srv), 0);
  srv.close();
});

