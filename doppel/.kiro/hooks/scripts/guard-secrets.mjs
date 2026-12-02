// PreToolUse guard: block reading or printing secret env files.
// Kiro passes the event JSON on stdin. Exit 2 blocks the tool call; stderr tells the agent why.
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input = {};
  try { input = JSON.parse(raw).tool_input ?? {}; } catch { process.exit(0); }
  const text = JSON.stringify(input);
  const secretFile = /(\.env(\.local|\.production|\.development)?\b|foundry\.env|agent-web\/env)/;
  if (!secretFile.test(text)) process.exit(0);
  const cmd = typeof input.command === "string" ? input.command : "";
  // Allowed: piping a single value into `vercel env add` without printing it.
  if (cmd && /vercel env add/.test(cmd) && !/\b(cat|less|more|head|tail|bat|echo|printf|printenv)\b[^|]*\.env/.test(cmd)) process.exit(0);
  // Allowed: listing variable names only.
  if (cmd && /cut -d= -f1/.test(cmd) && !/-f2/.test(cmd)) process.exit(0);
  process.stderr.write(
    "Blocked by .kiro/hooks/guard-secrets.json: this reads or prints a secret env file. " +
    "Use variable names only, or pipe a value straight into `vercel env add NAME production`.\n",
  );
  process.exit(2);
});
