'use strict';
/**
 * The teacher portal is deployed as its own Railway service: the dashboard
 * app, which serves the portal's API and the built portal from
 * dashboard/portal-frontend/dist. The service builds from the repo root with
 * infrastructure/railway/dashboard-portal.railway.json; these checks keep
 * that config and its build script pointing at real paths.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'infrastructure/railway/dashboard-portal.railway.json'), 'utf8'));
const script = fs.readFileSync(path.join(ROOT, 'infrastructure/railway/build-dashboard-portal.sh'), 'utf8');

describe('dashboard + portal Railway service', () => {
  test('builds with the script and starts the dashboard', () => {
    expect(config.build.buildCommand).toBe('bash infrastructure/railway/build-dashboard-portal.sh');
    expect(config.deploy.startCommand).toBe('cd dashboard && node entrypoint.js');
    expect(fs.existsSync(path.join(ROOT, 'dashboard/entrypoint.js'))).toBe(true);
    expect(config.deploy.healthcheckPath).toBe('/health');
  });

  test('the script builds the portal into the folder the dashboard serves', () => {
    expect(script).toMatch(/cd portal && npm ci/);
    expect(script).toMatch(/npm run build/);
    expect(script).toContain('dashboard/portal-frontend/dist');
    expect(script).toMatch(/cd dashboard && npm ci/);
    expect(script.startsWith('#!/usr/bin/env bash')).toBe(true);
    expect(script).toMatch(/set -euo pipefail/);
    const served = fs.readFileSync(path.join(ROOT, 'dashboard/index.js'), 'utf8');
    expect(served).toContain("path.join(__dirname, 'portal-frontend', 'dist')");
  });

  test('only portal/dashboard changes rebuild it (bot-only merges cost no dashboard deploy)', () => {
    expect(config.build.watchPatterns).toEqual(expect.arrayContaining(['dashboard/**', 'portal/**', 'infrastructure/railway/**']));
    expect(config.build.watchPatterns.some((p) => p.startsWith('bot/'))).toBe(false);
  });
});
