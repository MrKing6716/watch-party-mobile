Set fileSystem = CreateObject("Scripting.FileSystemObject")
Set launcherShell = CreateObject("WScript.Shell")
projectDirectory = fileSystem.GetParentFolderName(fileSystem.GetParentFolderName(WScript.ScriptFullName))
launcherShell.CurrentDirectory = projectDirectory
launcherShell.Run "node.exe """ & projectDirectory & "\desktop\start.cjs""", 0, False
