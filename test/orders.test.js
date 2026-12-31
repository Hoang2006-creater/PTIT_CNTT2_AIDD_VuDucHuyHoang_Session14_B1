import {describe, it, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const TEST_PORT = 4391;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

async function waitForServer(url, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/orders`);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server did not start in time');
}

describe('Order pricing - Bug #7 (10% discount from 5 kg)', () => {
  let serverProcess;
  let tempDir;

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'laundry-bug7-'));
    const dbPath = join(tempDir, 'test-shop.db');
    serverProcess = spawn(process.execPath, ['server.js'], {
      cwd: projectRoot,
      env: {...process.env, PORT: String(TEST_PORT), DB_PATH: dbPath},
      stdio: 'ignore'
    });
    await waitForServer(BASE_URL);
  });

  after(async () => {
    if (serverProcess && serverProcess.exitCode === null) {
      const exited = new Promise((resolve) => serverProcess.once('exit', resolve));
      serverProcess.kill();
      await exited;
    }
    if (tempDir) rmSync(tempDir, {recursive: true, force: true});
  });

  it('applies 10% discount for exactly 5 kg wash_dry (90,000 VND)', async () => {
    const res = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Chị Hạnh',
        phone: '0901000555',
        service: 'wash_dry',
        weight: 5
      })
    });
    assert.equal(res.status, 201);
    const order = await res.json();
    assert.equal(order.total, 90000);
  });

  it('applies 10% discount for exactly 5 kg wash (67,500 VND) and wash_iron (135,000 VND)', async () => {
    const washRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Giặt 5kg',
        phone: '0901000556',
        service: 'wash',
        weight: 5
      })
    });
    assert.equal(washRes.status, 201);
    assert.equal((await washRes.json()).total, 67500);

    const ironRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Giặt Ủi 5kg',
        phone: '0901000557',
        service: 'wash_iron',
        weight: 5
      })
    });
    assert.equal(ironRes.status, 201);
    assert.equal((await ironRes.json()).total, 135000);
  });

  it('does not apply discount below 5 kg (4.9 kg wash_dry = 98,000 VND)', async () => {
    const res = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Dưới 5kg',
        phone: '0901000558',
        service: 'wash_dry',
        weight: 4.9
      })
    });
    assert.equal(res.status, 201);
    assert.equal((await res.json()).total, 98000);
  });
});
