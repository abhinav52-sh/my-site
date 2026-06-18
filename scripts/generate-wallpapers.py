#!/usr/bin/env python3
"""AbhinavOS "Aurora" wallpaper generator — three original wallpapers.

    python3 scripts/generate-wallpapers.py

Outputs SVG masters to /tmp and final JPEG-compressed PNGs via rsvg+magick.
"""
import os, random, subprocess

ROOT = os.path.join(os.path.dirname(__file__), '..')
W, H = 2560, 1440
random.seed(48)  # reproducible star fields


def stars(n, ymax=H, rmin=0.8, rmax=2.2, omin=0.15, omax=0.75):
    out = []
    for _ in range(n):
        x, y = random.uniform(0, W), random.uniform(0, ymax)
        r = random.uniform(rmin, rmax)
        o = round(random.uniform(omin, omax), 2)
        out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.1f}" fill="#dfe9ff" opacity="{o}"/>')
    return '\n'.join(out)


# ── 1. Aurora Peak — default ────────────────────────────────────────────
aurora_peak = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#070b16"/>
      <stop offset="55%" stop-color="#0b1224"/>
      <stop offset="100%" stop-color="#0d1426"/>
    </linearGradient>
    <linearGradient id="rib1" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#2dd4bf" stop-opacity="0"/>
      <stop offset="35%" stop-color="#34d399" stop-opacity="0.55"/>
      <stop offset="65%" stop-color="#4cc9f0" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rib2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7c3aed" stop-opacity="0"/>
      <stop offset="50%" stop-color="#a78bfa" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#2dd4bf" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#101a30"/>
      <stop offset="100%" stop-color="#080d18"/>
    </linearGradient>
    <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#182441"/>
      <stop offset="100%" stop-color="#0a101e"/>
    </linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="55"/>
    </filter>
  </defs>

  <rect width="{W}" height="{H}" fill="url(#sky)"/>
  {stars(220, ymax=int(H * 0.72))}

  <!-- aurora ribbons -->
  <path d="M-100,620 C500,380 900,560 1400,330 C1800,150 2200,260 2700,120 L2700,690 C2200,800 1700,640 1300,760 C800,900 300,760 -100,900 Z"
        fill="url(#rib1)" filter="url(#soft)"/>
  <path d="M-100,420 C600,260 1100,420 1700,230 C2100,110 2400,180 2700,80 L2700,420 C2300,520 1800,420 1400,540 C900,680 400,540 -100,640 Z"
        fill="url(#rib2)" filter="url(#soft)" opacity="0.8"/>

  <!-- mountain layers -->
  <path d="M-50,1440 L-50,1120 L300,860 L560,1060 L860,760 L1180,1040 L1500,820 L1860,1100 L2160,900 L2400,1060 L2610,960 L2610,1440 Z" fill="url(#m2)"/>
  <path d="M-50,1440 L-50,1240 L260,1060 L600,1260 L980,980 L1380,1260 L1720,1080 L2080,1300 L2420,1140 L2610,1240 L2610,1440 Z" fill="url(#m1)"/>

  <!-- summit glow -->
  <circle cx="980" cy="980" r="9" fill="#9ff2e0" opacity="0.9"/>
  <circle cx="980" cy="980" r="26" fill="#34d399" opacity="0.25" filter="url(#soft)"/>
</svg>'''

# ── 2. Synth Horizon ────────────────────────────────────────────────────
grid_lines = []
for i in range(1, 14):  # horizontal perspective lines, denser near horizon
    y = 900 + (i ** 1.9) * 9
    if y > H:
        break
    grid_lines.append(f'<line x1="0" y1="{y:.0f}" x2="{W}" y2="{y:.0f}" stroke="#f72585" stroke-opacity="{max(0.12, 0.42 - i * 0.02):.2f}" stroke-width="2"/>')
for i in range(-14, 15):  # radiating verticals from vanishing point
    grid_lines.append(f'<line x1="{W / 2}" y1="900" x2="{W / 2 + i * 260}" y2="{H}" stroke="#f72585" stroke-opacity="0.18" stroke-width="2"/>')

synth_horizon = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#10041f"/>
      <stop offset="70%" stop-color="#2b0a4a"/>
      <stop offset="100%" stop-color="#4a1259"/>
    </linearGradient>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="55%" stop-color="#fb7185"/>
      <stop offset="100%" stop-color="#f72585"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1c0533"/>
      <stop offset="100%" stop-color="#0d0221"/>
    </linearGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="60"/>
    </filter>
    <clipPath id="sunclip">
      <path d="M880,900 h800 v-560 h-800 z M780,0 h0 z"/>
    </clipPath>
  </defs>

  <rect width="{W}" height="{H}" fill="url(#sky)"/>
  {stars(160, ymax=760, omin=0.2, omax=0.9)}

  <circle cx="{W / 2}" cy="880" r="330" fill="url(#sun)" opacity="0.35" filter="url(#soft)"/>
  <g clip-path="url(#sunclip)">
    <circle cx="{W / 2}" cy="880" r="290" fill="url(#sun)"/>
    <!-- scanline slits -->
    <g fill="#10041f">
      <rect x="900" y="760" width="760" height="14"/>
      <rect x="900" y="800" width="760" height="20"/>
      <rect x="900" y="846" width="760" height="26"/>
    </g>
  </g>

  <rect x="0" y="900" width="{W}" height="{H - 900}" fill="url(#floor)"/>
  {''.join(grid_lines)}
  <rect x="0" y="896" width="{W}" height="6" fill="#ff6ad5" opacity="0.7"/>
</svg>'''

# ── 3. Deep Field ───────────────────────────────────────────────────────
deep_field = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <defs>
    <radialGradient id="neb1" cx="0.3" cy="0.35" r="0.5">
      <stop offset="0%" stop-color="#4361ee" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#4361ee" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="neb2" cx="0.75" cy="0.7" r="0.45">
      <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="neb3" cx="0.6" cy="0.2" r="0.3">
      <stop offset="0%" stop-color="#2dd4bf" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#2dd4bf" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="comet" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#9ff2e0" stop-opacity="0"/>
      <stop offset="100%" stop-color="#dffcf5" stop-opacity="0.9"/>
    </linearGradient>
  </defs>

  <rect width="{W}" height="{H}" fill="#05070d"/>
  <rect width="{W}" height="{H}" fill="url(#neb1)"/>
  <rect width="{W}" height="{H}" fill="url(#neb2)"/>
  <rect width="{W}" height="{H}" fill="url(#neb3)"/>
  {stars(420, rmin=0.6, rmax=2.6, omin=0.1, omax=0.95)}

  <!-- comet -->
  <line x1="1620" y1="430" x2="1995" y2="305" stroke="url(#comet)" stroke-width="3" stroke-linecap="round"/>
  <circle cx="1998" cy="304" r="5" fill="#eafffa"/>
  <circle cx="1998" cy="304" r="14" fill="#9ff2e0" opacity="0.25"/>
</svg>'''

JOBS = [
    ('aurora-peak', aurora_peak, os.path.join(ROOT, 'public', 'wallpaper.png')),
    ('synth-horizon', synth_horizon, os.path.join(ROOT, 'public', 'wallpapers', 'synth-horizon.png')),
    ('deep-field', deep_field, os.path.join(ROOT, 'public', 'wallpapers', 'deep-field.png')),
]

os.makedirs(os.path.join(ROOT, 'public', 'wallpapers'), exist_ok=True)
for name, svg_src, out in JOBS:
    tmp_svg = f'/tmp/wp-{name}.svg'
    tmp_png = f'/tmp/wp-{name}.png'
    with open(tmp_svg, 'w') as f:
        f.write(svg_src)
    subprocess.run(['rsvg-convert', '-w', str(W), '-h', str(H), tmp_svg, '-o', tmp_png], check=True)
    # JPEG-in-.png keeps existing filenames/paths while staying small
    subprocess.run(['magick', tmp_png, '-quality', '87', '-strip', f'jpg:{out}'], check=True)
    print(name, '→', out, os.path.getsize(out) // 1024, 'KB')
