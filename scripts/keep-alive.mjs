const REQUEST_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5_000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseUrls(rawInput, cliArgs) {
  const combined = rawInput?.trim() ? rawInput : cliArgs.join(',');
  return combined
    .split(/[\r\n,]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function validateUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: "${rawUrl}"`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol "${parsed.protocol}" for URL: "${rawUrl}"`);
  }

  return parsed.toString();
}

async function pingUrl(url) {
  let lastError = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const startedAt = Date.now();
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Fish-KeepAlive-Bot/1.0',
          'Cache-Control': 'no-cache',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const elapsedMs = Date.now() - startedAt;
      const timestamp = new Date().toISOString();

      if (response.status >= 200 && response.status < 400) {
        console.log(
          `[${timestamp}] OK ${url} -> HTTP ${response.status} (attempt ${attempt}/${MAX_ATTEMPTS}, ${elapsedMs}ms)`
        );
        return true;
      }

      const message = `HTTP ${response.status}`;
      lastError = new Error(message);
      console.warn(
        `[${timestamp}] WARN ${url} -> ${message} (attempt ${attempt}/${MAX_ATTEMPTS}, ${elapsedMs}ms)`
      );

      if (response.status < 500) {
        return false;
      }
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      const timestamp = new Date().toISOString();
      lastError = error;
      console.warn(
        `[${timestamp}] ERR ${url} -> ${error.message} (attempt ${attempt}/${MAX_ATTEMPTS}, ${elapsedMs}ms)`
      );
    }

    if (attempt < MAX_ATTEMPTS) {
      await sleep(RETRY_DELAY_MS);
    }
  }

  console.error(
    `[${new Date().toISOString()}] FAILED ${url} after ${MAX_ATTEMPTS} attempts: ${lastError?.message ?? 'Unknown error'}`
  );
  return false;
}

async function main() {
  const rawUrls = parseUrls(process.env.KEEP_ALIVE_URL, process.argv.slice(2));

  if (rawUrls.length === 0) {
    console.error(
      [
        'Error: KEEP_ALIVE_URL is not set.',
        'Set it as a GitHub Repository Variable (Settings -> Secrets and variables -> Actions -> Variables -> KEEP_ALIVE_URL)',
        'or pass URL(s) locally via environment variable or CLI arguments, e.g.:',
        '  KEEP_ALIVE_URL="https://your-site.example" npm run keep-alive',
        '  node scripts/keep-alive.mjs https://your-site.example',
      ].join('\n')
    );
    process.exitCode = 1;
    return;
  }

  const urls = [];
  for (const rawUrl of rawUrls) {
    try {
      urls.push(validateUrl(rawUrl));
    } catch (error) {
      console.error(`Error: ${error.message}`);
      process.exitCode = 1;
      return;
    }
  }

  let allSucceeded = true;
  for (const url of urls) {
    const ok = await pingUrl(url);
    if (!ok) {
      allSucceeded = false;
    }
  }

  if (!allSucceeded) {
    process.exitCode = 1;
  }
}

main();
