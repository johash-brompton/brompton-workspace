param(
    [string]$OutDir = (Join-Path (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)) "dashboard-v2")
)

# Renders the Dashboard V2 app icon (macOS-style squircle, system-blue gradient, white folding bike)
# to brommie-v2.png (1024 px master) and brommie-v2.ico (16-256 px, each size drawn natively).

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

function New-SquirclePath([float]$cx, [float]$cy, [float]$half, [float]$exponent = 5.0) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $points = New-Object System.Collections.Generic.List[System.Drawing.PointF]
    $steps = 720
    for ($i = 0; $i -lt $steps; $i++) {
        $t = 2 * [Math]::PI * $i / $steps
        $c = [Math]::Cos($t); $s = [Math]::Sin($t)
        $x = $half * [Math]::Sign($c) * [Math]::Pow([Math]::Abs($c), 2.0 / $exponent)
        $y = $half * [Math]::Sign($s) * [Math]::Pow([Math]::Abs($s), 2.0 / $exponent)
        $points.Add((New-Object System.Drawing.PointF ([float]($cx + $x)), ([float]($cy + $y))))
    }
    $path.AddPolygon($points.ToArray())
    return $path
}

function ColorHex([string]$hex, [int]$alpha = 255) {
    $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
    return [System.Drawing.Color]::FromArgb($alpha, $c.R, $c.G, $c.B)
}

# Draws the icon on a 1024-unit design grid, scaled to $size pixels.
function New-IconBitmap([int]$size) {
    $small = $size -le 32
    $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.ScaleTransform($size / 1024.0, $size / 1024.0)

    # Small sizes drop the margin and shadow so the tile stays readable in Explorer lists.
    if ($small) { $cx = 512; $cy = 512; $half = 500 } else { $cx = 512; $cy = 500; $half = 412 }

    if (-not $small) {
        for ($i = 24; $i -ge 0; $i--) {
            $shadow = New-SquirclePath $cx ($cy + 10 + $i * 0.5) ($half + $i * 0.8)
            $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(3, 0, 30, 90))
            $g.FillPath($brush, $shadow)
            $brush.Dispose(); $shadow.Dispose()
        }
    }

    $body = New-SquirclePath $cx $cy $half
    $bounds = New-Object System.Drawing.RectangleF ([float]($cx - $half)), ([float]($cy - $half)), ([float](2 * $half)), ([float](2 * $half))
    # Gradient rects are padded by 2 units: GDI+ tiles the brush, which leaves a hard seam at an exact edge.
    $gradRect = New-Object System.Drawing.RectangleF $bounds.X, ([float]($bounds.Y - 2)), $bounds.Width, ([float]($bounds.Height + 4))
    $fill = New-Object System.Drawing.Drawing2D.LinearGradientBrush $gradRect, (ColorHex "#4AA8FF"), (ColorHex "#005BD8"), 90.0
    $blend = New-Object System.Drawing.Drawing2D.ColorBlend 3
    $blend.Colors = @((ColorHex "#4AA8FF"), (ColorHex "#0A84FF"), (ColorHex "#005BD8"))
    $blend.Positions = @(0.0, 0.5, 1.0)
    $fill.InterpolationColors = $blend
    $g.FillPath($fill, $body)

    # Glass sheen fading out over the top half.
    $g.SetClip($body)
    $sheenRect = New-Object System.Drawing.RectangleF $bounds.X, ([float]($bounds.Y - 2)), $bounds.Width, ([float]($bounds.Height * 0.6))
    $sheen = New-Object System.Drawing.Drawing2D.LinearGradientBrush $sheenRect, ([System.Drawing.Color]::FromArgb(44, 255, 255, 255)), ([System.Drawing.Color]::FromArgb(0, 255, 255, 255)), 90.0
    $g.FillRectangle($sheen, $bounds.X, $bounds.Y, $bounds.Width, [float]($bounds.Height * 0.6 - 4))
    $g.ResetClip()

    # Glyph drawn on a 1024 grid centred on (512, 532), scaled into the tile.
    $k = if ($small) { 1.0 } else { 0.84 }
    $g.TranslateTransform(512, $cy)
    $g.ScaleTransform($k, $k)
    $g.TranslateTransform(-512, -532)
    $dy = 0
    $stroke = if ($small) { 68 } elseif ($size -le 64) { 54 } else { 44 }
    $wheelR = if ($small) { 124 } else { 112 }

    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), $stroke
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    $rear = @(318, (630 + $dy)); $front = @(706, (630 + $dy))
    $bb = @(486, (630 + $dy))
    $seatTop = @(442, (392 + $dy))
    $mainRear = @(462, (488 + $dy))
    $head = @(640, (452 + $dy))
    $barTop = @(608, (352 + $dy))

    $g.DrawEllipse($pen, [float]($rear[0] - $wheelR), [float]($rear[1] - $wheelR), [float](2 * $wheelR), [float](2 * $wheelR))
    $g.DrawEllipse($pen, [float]($front[0] - $wheelR), [float]($front[1] - $wheelR), [float](2 * $wheelR), [float](2 * $wheelR))

    $frame = New-Object System.Drawing.Drawing2D.GraphicsPath
    $frame.AddLines([System.Drawing.PointF[]]@(
        (New-Object System.Drawing.PointF $rear[0], $rear[1]),
        (New-Object System.Drawing.PointF $bb[0], $bb[1]),
        (New-Object System.Drawing.PointF $seatTop[0], $seatTop[1])
    ))
    $g.DrawPath($pen, $frame); $frame.Dispose()
    $g.DrawLine($pen, [float]$rear[0], [float]$rear[1], [float]$mainRear[0], [float]$mainRear[1])
    $g.DrawLine($pen, [float]$mainRear[0], [float]$mainRear[1], [float]$head[0], [float]$head[1])
    $g.DrawLine($pen, [float]$front[0], [float]$front[1], [float]$barTop[0], [float]$barTop[1])
    $g.DrawLine($pen, [float]$barTop[0], [float]$barTop[1], [float]($barTop[0] + 70), [float]($barTop[1] - 4))
    $g.DrawLine($pen, [float]($seatTop[0] - 52), [float]($seatTop[1] - 4), [float]($seatTop[0] + 44), [float]($seatTop[1] - 4))

    $hubBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
    $hub = $stroke * 0.5
    foreach ($p in @($rear, $front)) {
        $g.FillEllipse($hubBrush, [float]($p[0] - $hub), [float]($p[1] - $hub), [float](2 * $hub), [float](2 * $hub))
    }

    $hubBrush.Dispose(); $pen.Dispose(); $sheen.Dispose(); $fill.Dispose(); $body.Dispose(); $g.Dispose()
    return $bmp
}

function Get-PngBytes([System.Drawing.Bitmap]$bmp) {
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $ms.ToArray(); $ms.Dispose()
    return ,$bytes
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$master = New-IconBitmap 1024
$master.Save((Join-Path $OutDir "brommie-v2.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$master.Dispose()

# Classic 32-bit DIB entry (BGRA bottom-up plus an empty AND mask), readable by every icon consumer.
function Get-DibBytes([System.Drawing.Bitmap]$bmp) {
    $n = $bmp.Width
    $ms = New-Object System.IO.MemoryStream
    $w = New-Object System.IO.BinaryWriter $ms
    $w.Write([UInt32]40); $w.Write([Int32]$n); $w.Write([Int32]($n * 2))
    $w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]0)
    $maskStride = [int]([Math]::Ceiling($n / 32.0) * 4)
    $w.Write([UInt32]($n * $n * 4 + $maskStride * $n))
    $w.Write([Int32]0); $w.Write([Int32]0); $w.Write([UInt32]0); $w.Write([UInt32]0)
    for ($y = $n - 1; $y -ge 0; $y--) {
        for ($x = 0; $x -lt $n; $x++) {
            $c = $bmp.GetPixel($x, $y)
            $w.Write([byte]$c.B); $w.Write([byte]$c.G); $w.Write([byte]$c.R); $w.Write([byte]$c.A)
        }
    }
    $w.Write((New-Object byte[] ($maskStride * $n)))
    $w.Flush(); $bytes = $ms.ToArray(); $w.Dispose()
    return ,$bytes
}

$sizes = @(16, 24, 32, 48, 64, 128, 256)
$images = foreach ($s in $sizes) {
    $b = New-IconBitmap $s
    $bytes = if ($s -ge 256) { Get-PngBytes $b } else { Get-DibBytes $b }
    $b.Dispose(); ,$bytes
}

$icoPath = Join-Path $OutDir "brommie-v2.ico"
$fs = [System.IO.File]::Create($icoPath)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $dim = if ($sizes[$i] -ge 256) { 0 } else { $sizes[$i] }
    $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([UInt16]1); $w.Write([UInt16]32)
    $w.Write([UInt32]$images[$i].Length); $w.Write([UInt32]$offset)
    $offset += $images[$i].Length
}
foreach ($img in $images) { $w.Write($img) }
$w.Close()

Write-Host "Wrote $(Join-Path $OutDir 'brommie-v2.png') and $icoPath"
