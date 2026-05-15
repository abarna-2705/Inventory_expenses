const path = require('path');
const { execFileSync } = require('child_process');

describe('Purchase request workflow verification script', () => {
  const scriptPath = path.join(__dirname, '..', 'scripts', 'verifyPurchaseRequestWorkflow.js');

  it('runs end-to-end approval flow without errors', () => {
    let output = '';

    try {
      output = execFileSync('node', [scriptPath], {
        cwd: path.join(__dirname, '..'),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      const stderr = Buffer.isBuffer(error.stderr) ? error.stderr.toString('utf8') : error.stderr;
      const stdout = Buffer.isBuffer(error.stdout) ? error.stdout.toString('utf8') : error.stdout;
      throw new Error(`Workflow script failed.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`);
    }

    expect(output).toContain('Purchase request created:');
    expect(output).toContain('Final status: APPROVED');
    expect(output).toContain('Notifications after manager rejection');
    expect(output).toContain('Workflow verification completed successfully.');
  }, 120000);
});
