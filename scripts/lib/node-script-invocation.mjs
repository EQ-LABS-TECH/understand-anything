export function buildNodeScriptInvocation(scriptPath, args, nodePath = process.execPath) {
  return {
    command: nodePath,
    args: [scriptPath, ...args],
  };
}
