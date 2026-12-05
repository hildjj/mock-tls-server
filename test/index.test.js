import {MockTLSServer, connect} from '../lib/index.js';
import {Buffer} from 'node:buffer';
import {CertificateAuthority} from '@cto.af/ca';
import assert from 'node:assert/strict';
import {pEvent} from 'p-event';
import test from 'node:test';

test('echo server', async () => {
  const s = new MockTLSServer();
  assert(s);
  await s.listen(sock => {
    sock.write('Hi\n');
    sock.pipe(sock);
  });
  await pEvent(s, 'listening');
  const cli = connect(s.port);
  const bufs = [];
  cli.on('data', chunk => {
    bufs.push(chunk);
  });
  await pEvent(cli, 'secureConnect');
  cli.end('foo');
  await pEvent(cli, 'close');
  assert.equal(Buffer.concat(bufs).toString(), 'Hi\nfoo');
  s.close();
});

test('echo server2', async () => {
  let gotSecureConnect = false;
  const s = new MockTLSServer({
    secureConnectionListener(sock) {
      gotSecureConnect = true;
      sock.write('Hi\n');
      sock.pipe(sock);
    },
  });
  assert(s);
  await s.listen();
  await pEvent(s, 'listening');
  let gotConnect = false;
  const cli = connect(s.port, () => (gotConnect = true));
  const bufs = [];
  cli.on('data', chunk => bufs.push(chunk));
  await pEvent(cli, 'secure');
  assert(gotConnect);
  cli.end('foo');
  await pEvent(cli, 'close');
  assert(gotSecureConnect);
  assert.equal(Buffer.concat(bufs).toString(), 'Hi\nfoo');
  s.close();
});

test('explicit cert and ca', async () => {
  const ca = new CertificateAuthority({temp: true});
  const kc = await ca.issue({temp: true});
  assert.throws(() => new MockTLSServer({cert: kc.cert}));
  const s = new MockTLSServer({
    key: kc.key,
    cert: kc.cert,
    ca: kc.ca.cert,
  });
  assert(s);
  await s.listen();
  await pEvent(s, 'listening');
  // Extra steps to ensure node 18 doesn't deadlock.
  let res = null;
  const connected = new Promise(resolve => {
    res = resolve;
  });
  const cli = connect(s.port, res);
  assert(cli);
  await connected;
  const close = pEvent(cli, 'close');
  cli.end();
  await close;
  s.close();
});

test('just a callback', () => {
  const s = new MockTLSServer(sock => {
    sock.write('Hi\n');
    sock.pipe(sock);
  });
  assert(s);
});

test('connect fail', () => {
  assert.throws(() => connect({}));
});
