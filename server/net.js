import { networkInterfaces } from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';

const VIRTUAL = /^(lo|docker|br-|veth|virbr|tailscale|tun|wg|vmnet|zt)/;
export const lanAddresses = () => Object.entries(networkInterfaces())
  .filter(([n]) => !VIRTUAL.test(n))
  .flatMap(([, a]) => a).filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address);

const ssl = (...a) => execFileSync('openssl', a, { stdio: ['ignore', 'pipe', 'pipe'] });

/** A private authority, only able to sign for private addresses, plus a certificate renewed when the PC changes address. */
export function certificates(dir, ips) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const f = n => join(dir, n);
  if (!existsSync(f('ca.crt'))) {
    writeFileSync(f('ca.cnf'), `[req]
distinguished_name=dn
x509_extensions=ext
prompt=no
[dn]
CN=Nihongo Line (reseau local)
[ext]
basicConstraints=critical,CA:TRUE,pathlen:0
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
nameConstraints=critical,permitted;IP:10.0.0.0/255.0.0.0,permitted;IP:172.16.0.0/255.240.0.0,permitted;IP:192.168.0.0/255.255.0.0,permitted;IP:127.0.0.0/255.0.0.0,permitted;DNS:localhost,permitted;DNS:local
`);
    ssl('req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '3650', '-config', f('ca.cnf'), '-keyout', f('ca.key'), '-out', f('ca.crt'));
    chmodSync(f('ca.key'), 0o600);
  }
  const san = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map(i => 'IP:' + i)].join(',');
  const stamp = san + '|' + Math.floor(Date.now() / (180 * 864e5));
  if (!existsSync(f('srv.crt')) || !existsSync(f('srv.txt')) || readFileSync(f('srv.txt'), 'utf8') !== stamp) {
    writeFileSync(f('srv.ext'), `basicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=${san}\n`);
    ssl('req', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-subj', '/CN=Nihongo Line', '-keyout', f('srv.key'), '-out', f('srv.csr'));
    ssl('x509', '-req', '-in', f('srv.csr'), '-CA', f('ca.crt'), '-CAkey', f('ca.key'), '-CAcreateserial', '-days', '390', '-extfile', f('srv.ext'), '-out', f('srv.crt'));
    chmodSync(f('srv.key'), 0o600);
    writeFileSync(f('srv.txt'), stamp);
  }
  return { key: readFileSync(f('srv.key')), cert: readFileSync(f('srv.crt')), ca: readFileSync(f('ca.crt')) };
}
