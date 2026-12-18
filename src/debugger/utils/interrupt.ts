import { execFile } from "child_process";

// Attaches to the console of the target process and raises a CTRL+C event on it. The event is delivered to
// every process attached to that console, so it is ignored in the helper itself before being raised.
const CTRL_C_SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Amalgam -Name ConsoleCtrl -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool FreeConsole();
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint dwProcessId);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool GenerateConsoleCtrlEvent(uint dwCtrlEvent, uint dwProcessGroupId);
'@
[void][Amalgam.ConsoleCtrl]::FreeConsole()
if (-not [Amalgam.ConsoleCtrl]::AttachConsole({pid})) { exit 2 }
[void][Amalgam.ConsoleCtrl]::SetConsoleCtrlHandler([IntPtr]::Zero, $true)
if (-not [Amalgam.ConsoleCtrl]::GenerateConsoleCtrlEvent(0, 0)) { exit 3 }
exit 0
`;

/**
 * Send a CTRL+C event to a Windows console process, the equivalent of a SIGINT.
 * Node cannot deliver this itself, on Windows `kill("SIGINT")` terminates the process unconditionally.
 * @param pid The id of a process attached to the target console.
 */
export const sendWindowsCtrlC = (pid: number): Promise<void> => {
  return new Promise((resolve, reject) => {
    const script = CTRL_C_SCRIPT.replace("{pid}", pid.toString());
    execFile(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        Buffer.from(script, "utf16le").toString("base64"),
      ],
      { windowsHide: true },
      (error, _stdout, stderr) => {
        if (error) {
          reject(new Error(`Failed to send CTRL+C to process ${pid}: ${stderr || error.message}`));
          return;
        }
        resolve();
      },
    );
  });
};
