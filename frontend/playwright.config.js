const path = require('path');

/** @type {import('@playwright/test').PlaywrightTestConfig} */
const config = {
  testDir: path.join(__dirname, 'tests'),
  timeout: 30000,
  use: {
    baseURL: process.env.FRONTEND_URL || 'http://127.0.0.1:3000',
    headless: true,
  }, 
  webServer: [
    {
      command: 'npm start',
      cwd: path.join(__dirname, '..', 'backend'),
      url: 'http://127.0.0.1:5000/api/health',
      timeout: 120000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...process.env,
        PORT: '5000',
      },
    },
    {
      command: 'npm start',
      cwd: __dirname,
      url: 'http://127.0.0.1:3000',
      timeout: 180000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...process.env,
        BROWSER: 'none',
        PORT: '3000',
        HOST: '127.0.0.1',
      },
    },
  ],
};

module.exports = config;
