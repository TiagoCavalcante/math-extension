import * as fs from "fs/promises";
import * as path from "path";
import { spawn } from "child_process";
import * as vscode from "vscode";

const outputChannel = vscode.window.createOutputChannel("Math");

type CoursePickItem = vscode.QuickPickItem & {
  courseId: string;
};

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    outputChannel,
    vscode.commands.registerCommand("math.newCourse", newCourse),
    vscode.commands.registerCommand("math.newPSet", newPSet),
    vscode.commands.registerCommand("math.checkStructure", checkStructure)
  );
}

export function deactivate(): void {
  outputChannel.dispose();
}

async function newCourse(): Promise<void> {
  const workspaceRoot = getWorkspaceRoot();
  if (!workspaceRoot) {
    return;
  }

  const courseId = await vscode.window.showInputBox({
    prompt: "Course ID",
    placeHolder: "math501",
    validateInput: (value) =>
      value.trim().length === 0 ? "Course ID is required." : undefined
  });

  if (courseId === undefined) {
    return;
  }

  const courseName = await vscode.window.showInputBox({
    prompt: "Course name",
    placeHolder: "Algebra I",
    validateInput: (value) =>
      value.trim().length === 0 ? "Course name is required." : undefined
  });

  if (courseName === undefined) {
    return;
  }

  await runPythonScript(
    workspaceRoot,
    "scripts/new_course.py",
    [courseId.trim(), courseName.trim()],
    `Created course ${courseId.trim()}.`
  );
}

async function newPSet(): Promise<void> {
  const workspaceRoot = getWorkspaceRoot();
  if (!workspaceRoot) {
    return;
  }

  const coursesDir = path.join(workspaceRoot.fsPath, "courses");
  const courseDirs = await readCourseDirectories(coursesDir);
  if (!courseDirs) {
    return;
  }

  if (courseDirs.length === 0) {
    vscode.window.showErrorMessage("No course folders found in courses/.");
    return;
  }

  const items = await Promise.all(
    courseDirs.map(async (courseId): Promise<CoursePickItem> => ({
      label: courseId,
      description: await readReadmeH1(path.join(coursesDir, courseId, "README.md")),
      courseId
    }))
  );

  const selected = await vscode.window.showQuickPick(items, {
    placeHolder: "Select a course",
    matchOnDescription: true
  });

  if (!selected) {
    return;
  }

  await runPythonScript(
    workspaceRoot,
    "scripts/new_pset.py",
    [selected.courseId],
    `Created new pset for ${selected.courseId}.`
  );
}

async function checkStructure(): Promise<void> {
  const workspaceRoot = getWorkspaceRoot();
  if (!workspaceRoot) {
    return;
  }

  await runPythonScript(
    workspaceRoot,
    "scripts/check_structure.py",
    [],
    "Structure check passed."
  );
}

function getWorkspaceRoot(): vscode.Uri | undefined {
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0].uri;
  if (!workspaceRoot) {
    vscode.window.showErrorMessage("Open a workspace folder before running Math commands.");
    return undefined;
  }

  return workspaceRoot;
}

async function readCourseDirectories(coursesDir: string): Promise<string[] | undefined> {
  try {
    const entries = await fs.readdir(coursesDir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      vscode.window.showErrorMessage("The courses/ directory does not exist.");
      return undefined;
    }

    const message = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(`Could not read courses/: ${message}`);
    return undefined;
  }
}

async function readReadmeH1(readmePath: string): Promise<string | undefined> {
  try {
    const contents = await fs.readFile(readmePath, "utf8");
    const h1Line = contents
      .split(/\r?\n/)
      .find((line) => /^#\s+/.test(line));

    return h1Line?.replace(/^#\s+/, "").trim();
  } catch {
    return undefined;
  }
}

async function runPythonScript(
  workspaceRoot: vscode.Uri,
  scriptPath: string,
  args: string[],
  successMessage: string
): Promise<void> {
  const command = "python";
  const commandArgs = [scriptPath, ...args];
  const commandLine = [command, ...commandArgs.map(formatShellArg)].join(" ");

  outputChannel.show(true);
  outputChannel.appendLine("");
  outputChannel.appendLine(`$ ${commandLine}`);

  await new Promise<void>((resolve) => {
    let finished = false;
    let combinedOutput = "";
    const child = spawn(command, commandArgs, {
      cwd: workspaceRoot.fsPath,
      shell: false
    });

    child.stdout.on("data", (data: Buffer) => {
      const text = data.toString();
      combinedOutput += text;
      outputChannel.append(text);
    });

    child.stderr.on("data", (data: Buffer) => {
      const text = data.toString();
      combinedOutput += text;
      outputChannel.append(text);
    });

    child.on("error", (error) => {
      if (finished) {
        return;
      }

      finished = true;
      const message = `Failed to run ${scriptPath}: ${error.message}`;
      outputChannel.appendLine(message);
      vscode.window.showErrorMessage(message);
      resolve();
    });

    child.on("close", (code, signal) => {
      if (finished) {
        return;
      }

      finished = true;
      const exitSummary =
        code === null ? `terminated by signal ${signal ?? "unknown"}` : `exited with code ${code}`;
      outputChannel.appendLine("");
      outputChannel.appendLine(`[${exitSummary}]`);

      if (code === 0) {
        vscode.window.showInformationMessage(successMessage);
      } else {
        const detail =
          combinedOutput.trim().length > 0 ? " See the Math output for details." : "";
        vscode.window.showErrorMessage(`${scriptPath} ${exitSummary}.${detail}`);
      }

      resolve();
    });
  });
}

function formatShellArg(value: string): string {
  if (/^[A-Za-z0-9_./:-]+$/.test(value)) {
    return value;
  }

  return `"${value.replace(/(["\\$`])/g, "\\$1")}"`;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
