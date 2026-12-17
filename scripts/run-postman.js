// Starts the app on a spare port, runs the Postman collection against it, then stops it.
const { spawn } = require('node:child_process');
const path = require('node:path');
const newman = require('newman');

const PORT = 3200;
const root = path.join(__dirname, '..');
const server = spawn(process.execPath, ['app/server.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(PORT), DB_PATH: path.join(root, 'data', 'postman.db') },
  stdio: 'inherit',
});

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(`http://localhost:${PORT}/api/health`)).ok) return;
    } catch {
      // Not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The app did not start');
}

function finish(failed) {
  server.kill();
  process.exitCode = failed ? 1 : 0;
}

waitForServer()
  .then(() =>
    newman.run(
      {
        collection: path.join(root, 'postman', 'lablend.postman_collection.json'),
        envVar: [{ key: 'baseUrl', value: `http://localhost:${PORT}` }],
        reporters: 'cli',
      },
      (error, summary) => {
        if (error) console.error(error);
        finish(Boolean(error) || summary.run.failures.length > 0);
      },
    ),
  )
  .catch((error) => {
    console.error(error);
    finish(true);
  });
