# ============================================================
# copy-resolved.ps1 - 把带 junction 的 node_modules 解析后拷贝到目标
# 解决 Windows pnpm junction 在 Docker COPY 时无法解析的问题
# ============================================================
param(
    [Parameter(Mandatory = $true)][string]$Source,
    [Parameter(Mandatory = $true)][string]$Destination
)

if (Test-Path $Destination) {
    Remove-Item -Path $Destination -Recurse -Force
}
New-Item -ItemType Directory -Path $Destination -Force | Out-Null

# 使用 Robocopy /MIR 镜像拷贝（不解 junction，但保留）
# 实际方案：用 cmd 的 xcopy 解 junction
# 关键: 用 cmd /c "xcopy" 不会跟随 junction
# 改用直接遍历 + 复制文件

Write-Host "[copy-resolved] Source: $Source" -ForegroundColor Cyan
Write-Host "[copy-resolved] Destination: $Destination" -ForegroundColor Cyan

$fileCount = 0
$dirCount = 0
$symlinkCount = 0
$totalSize = 0

function Resolve-AndCopy {
    param([string]$Src, [string]$Dst)

    if (-not (Test-Path $Src)) {
        return
    }

    $item = Get-Item $Src -Force

    if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
        # 这是一个 junction/symlink
        $target = $item.Target
        if (-not $target) {
            # 尝试读取 reparse data
            return
        }

        if (Test-Path $target -PathType Container) {
            # 目录 junction: 创建同名目录并递归
            if (-not (Test-Path $Dst)) {
                New-Item -ItemType Directory -Path $Dst -Force | Out-Null
                $script:dirCount++
            }
            Get-ChildItem $target -Force | ForEach-Object {
                $childSrc = $_.FullName
                $childDst = Join-Path $Dst $_.Name
                Resolve-AndCopy -Src $childSrc -Dst $childDst
            }
        } else {
            # 文件 junction: 复制文件本身
            Copy-Item -Path $target -Destination $Dst -Force
            $script:symlinkCount++
        }
    } elseif (Test-Path $Src -PathType Container) {
        # 真实目录
        if (-not (Test-Path $Dst)) {
            New-Item -ItemType Directory -Path $Dst -Force | Out-Null
            $script:dirCount++
        }
        Get-ChildItem $Src -Force | ForEach-Object {
            $childSrc = $_.FullName
            $childDst = Join-Path $Dst $_.Name
            Resolve-AndCopy -Src $childSrc -Dst $childDst
        }
    } else {
        # 真实文件
        Copy-Item -Path $Src -Destination $Dst -Force
        $script:fileCount++
        $script:totalSize += $item.Length
    }
}

Resolve-AndCopy -Src $Source -Dst $Destination

Write-Host "[copy-resolved] Files: $fileCount, Dirs: $dirCount, Symlinks: $symlinkCount, Size: $([math]::Round($totalSize / 1MB, 1)) MB" -ForegroundColor Green
