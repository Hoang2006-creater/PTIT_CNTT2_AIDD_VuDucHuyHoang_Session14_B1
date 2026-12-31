import {describe, it, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {calculateOrderTotal} from '../src/pricing.js';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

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

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return (
    dt.getFullYear() +
    '-' +
    String(dt.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(dt.getDate()).padStart(2, '0')
  );
}

describe('Express laundry feature', () => {
  const port = 4392;
  const baseUrl = `http://127.0.0.1:${port}`;
  let serverProcess;
  let tempDir;

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'laundry-express-'));
    const dbPath = join(tempDir, 'express-shop.db');
    serverProcess = spawn(process.execPath, ['server.js'], {
      cwd: projectRoot,
      env: {...process.env, PORT: String(port), DB_PATH: dbPath},
      stdio: 'ignore'
    });
    await waitForServer(baseUrl);
  });

  after(async () => {
    if (serverProcess && serverProcess.exitCode === null) {
      const exited = new Promise((resolve) => serverProcess.once('exit', resolve));
      serverProcess.kill();
      await exited;
    }
    if (tempDir) rmSync(tempDir, {recursive: true, force: true});
  });

  it('calculates 3 kg wash_dry express as 78,000 VND with same-day pickup', async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Gấp 3kg',
        phone: '0903000111',
        service: 'wash_dry',
        weight: 3,
        express: true
      })
    });
    assert.equal(res.status, 201);
    const order = await res.json();
    assert.equal(order.express, true);
    assert.equal(order.total, 78000);
    assert.equal(order.total, calculateOrderTotal('wash_dry', 3, true));
    assert.equal(order.pickupDate, order.receivedDate);
  });

  it('calculates 5 kg wash_dry express as 117,000 VND (discount first, then +30%)', async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Gấp 5kg',
        phone: '0903000222',
        service: 'wash_dry',
        weight: 5,
        express: true
      })
    });
    assert.equal(res.status, 201);
    const order = await res.json();
    assert.equal(order.express, true);
    assert.equal(order.total, 117000);
    assert.equal(order.total, calculateOrderTotal('wash_dry', 5, true));
    assert.equal(order.pickupDate, order.receivedDate);
  });

  it('defaults express to false and keeps 2-day pickup when omitted', async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Thường',
        phone: '0903000333',
        service: 'wash_dry',
        weight: 5
      })
    });
    assert.equal(res.status, 201);
    const order = await res.json();
    assert.equal(order.express, false);
    assert.equal(order.total, 90000);
    assert.equal(order.pickupDate, addDays(order.receivedDate, 2));
  });
});

describe('Legacy database migration (preserving existing shop.db)', () => {
  const port = 4393;
  const baseUrl = `http://127.0.0.1:${port}`;
  let serverProcess;
  let tempDir;

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'laundry-legacy-'));
    const dbPath = join(tempDir, 'legacy-shop.db');

    // Create a legacy database without the `express` column
    const legacyDb = new DatabaseSync(dbPath);
    legacyDb.exec(`CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
      status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
    )`);
    legacyDb
      .prepare(
        'INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)'
      )
      .run('Chị Hạnh', '0901000444', 'wash_dry', 5, 100000, 'received', '2026-12-30', '2027-01-01', null);
    legacyDb.close();

    serverProcess = spawn(process.execPath, ['server.js'], {
      cwd: projectRoot,
      env: {...process.env, PORT: String(port), DB_PATH: dbPath},
      stdio: 'ignore'
    });
    await waitForServer(baseUrl);
  });

  after(async () => {
    if (serverProcess && serverProcess.exitCode === null) {
      const exited = new Promise((resolve) => serverProcess.once('exit', resolve));
      serverProcess.kill();
      await exited;
    }
    if (tempDir) rmSync(tempDir, {recursive: true, force: true});
  });

  it('preserves legacy orders with original total and express=false', async () => {
    const res = await fetch(`${baseUrl}/api/orders`);
    assert.equal(res.status, 200);
    const orders = await res.json();
    assert.equal(orders.length, 1);
    assert.equal(orders[0].customer, 'Chị Hạnh');
    assert.equal(orders[0].total, 100000);
    assert.equal(orders[0].express, false);
    assert.equal(orders[0].pickupDate, '2027-01-01');
  });

  it('allows creating new express orders on migrated database', async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        customer: 'Khách Mới Gấp',
        phone: '0903000444',
        service: 'wash_dry',
        weight: 3,
        express: true
      })
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.express, true);
    assert.equal(created.total, 78000);
  });
});
