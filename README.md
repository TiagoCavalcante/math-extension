# Math

Private VS Code extension for a local math repository. It adds Command Palette commands that call existing Python scripts in the first open workspace folder.

## Commands

- `Math: New Course`
  - Prompts for a course ID and course name.
  - Runs `python scripts/new_course.py <course-id> <course-name>`.
- `Math: New PSet`
  - Reads folders from `courses/`.
  - Shows a searchable course picker.
  - Uses the first H1 from each course `README.md` as the picker description when available.
  - Runs `python scripts/new_pset.py <course-id>`.
- `Math: Check Structure`
  - Runs `python scripts/check_structure.py`.

All commands run with `cwd` set to the first workspace folder. Script stdout and stderr are shown in the VS Code Output panel under `Math`.

## Expected Repository Layout

```text
math/
  scripts/
    new_course.py
    new_pset.py
    check_structure.py
  courses/
    math501/
      README.md
    stat310/
      README.md
```

## Development

Install dependencies:

```bash
npm install
```

Compile:

```bash
npm run compile
```

Run in development mode:

1. Open this extension folder in VS Code.
2. Press `F5`.
3. In the Extension Development Host window, open your math repository folder.
4. Run `Math: New Course`, `Math: New PSet`, or `Math: Check Structure` from the Command Palette.

## Package and Install Locally

Install the VS Code extension packaging tool if needed:

```bash
npm install -g @vscode/vsce
```

Build a `.vsix` package:

```bash
vsce package
```

Install the generated package:

```bash
code --install-extension math-0.0.1.vsix
```

Linux is the primary target. The extension invokes `python`, so make sure that command is available on your PATH.
