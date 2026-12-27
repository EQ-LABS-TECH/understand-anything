export function buildNodeScriptInvocation(scriptPath, args, nodePath = process.execPath) {
  if (/\.exe$/i.test(scriptPath)) {
    return {
      command: scriptPath,
      args,
    };
  }

  return {
    command: nodePath,
    args: [scriptPath, ...args],
  };
}
