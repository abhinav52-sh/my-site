#!/usr/bin/env python3
"""AbhinavOS "Aurora" icon set generator.

One shared design language: 96x96 dark-glass rounded tile, neon gradient
glyph (stroke line-art) with a soft glow. Re-run after editing a glyph:

    python3 scripts/generate-icons.py
"""
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')

# Neon gradient pairs (top-left -> bottom-right)
PAL = {
    'blue':   ('#4cc9f0', '#4361ee'),
    'cyan':   ('#2dd4bf', '#0ea5e9'),
    'purple': ('#a78bfa', '#7c3aed'),
    'pink':   ('#f472b6', '#db2777'),
    'amber':  ('#fbbf24', '#f59e0b'),
    'green':  ('#4ade80', '#16a34a'),
    'red':    ('#fb7185', '#e11d48'),
    'slate':  ('#94a3b8', '#64748b'),
}

# name -> (palette, glyph svg fragment)
# Glyphs are stroke-based line art in a 96x96 grid (content area ~26..70).
# class="s" = stroked, class="f" = filled accent.
ICONS = {
    'user': ('blue', '''
      <circle class="s" cx="48" cy="39" r="11"/>
      <path class="s" d="M29,69 C29,56 38,52 48,52 C58,52 67,56 67,69"/>
    '''),
    'mail': ('pink', '''
      <rect class="s" x="27" y="32" width="42" height="32" rx="6"/>
      <path class="s" d="M29,36 L48,51 L67,36"/>
    '''),
    'monitor': ('green', '''
      <rect class="s" x="26" y="29" width="44" height="29" rx="5"/>
      <path class="s" d="M33,45 L40,45 L44,37 L50,51 L54,44 L63,44"/>
      <path class="s" d="M48,58 L48,66 M37,68 L59,68"/>
    '''),
    'folder': ('amber', '''
      <path class="s" d="M27,38 a5,5 0 0 1 5,-5 h11 l6,7 h15 a5,5 0 0 1 5,5 v17 a5,5 0 0 1 -5,5 h-32 a5,5 0 0 1 -5,-5 z"/>
      <path class="s" d="M27,47 H69"/>
    '''),
    'terminal': ('cyan', '''
      <path class="s" d="M31,37 L44,48 L31,59"/>
      <path class="s" d="M50,61 L65,61"/>
    '''),
    'info': ('blue', '''
      <circle class="s" cx="48" cy="48" r="21"/>
      <circle class="f" cx="48" cy="38" r="3.4"/>
      <path class="s" d="M48,47 L48,59"/>
    '''),
    'notepad': ('amber', '''
      <rect class="s" x="30" y="26" width="36" height="44" rx="5"/>
      <path class="s" d="M38,40 H58 M38,48 H58 M38,56 H50"/>
    '''),
    'settings': ('purple', '''
      <circle class="s" cx="48" cy="48" r="10"/>
      <g class="s">
        <path d="M48,27 V33"/><path d="M48,63 V69"/>
        <path d="M27,48 H33"/><path d="M63,48 H69"/>
        <path d="M33.2,33.2 L37.4,37.4"/><path d="M58.6,58.6 L62.8,62.8"/>
        <path d="M62.8,33.2 L58.6,37.4"/><path d="M37.4,58.6 L33.2,62.8"/>
      </g>
    '''),
    'snake': ('green', '''
      <path class="s" d="M30,63 H53 C61,63 61,51 53,51 H41 C33,51 33,39 41,39 H62"/>
      <circle class="f" cx="64" cy="39" r="4.4"/>
    '''),
    'g2048': ('amber', '''
      <rect class="s" x="29" y="29" width="17" height="17" rx="4"/>
      <rect class="s" x="50" y="29" width="17" height="17" rx="4"/>
      <rect class="s" x="29" y="50" width="17" height="17" rx="4"/>
      <rect class="f" x="50" y="50" width="17" height="17" rx="4"/>
    '''),
    'tictactoe': ('cyan', '''
      <path class="s" d="M31,31 L45,45 M45,31 L31,45"/>
      <circle class="s" cx="58" cy="58" r="9"/>
      <path class="s" d="M58,28 V44 M28,58 H44" opacity="0.45"/>
    '''),
    'maze': ('purple', '''
      <path class="s" d="M30,30 H66 V66 H38 V38 H58 V58 H46"/>
    '''),
    'tetris': ('pink', '''
      <rect class="f" x="27" y="34" width="13" height="13" rx="3"/>
      <rect class="f" x="42" y="34" width="13" height="13" rx="3"/>
      <rect class="f" x="57" y="34" width="13" height="13" rx="3"/>
      <rect class="f" x="42" y="49" width="13" height="13" rx="3"/>
    '''),
    'helmet': ('amber', '''
      <path class="s" d="M31,57 a17,17 0 0 1 34,0"/>
      <path class="s" d="M26,57 H70"/>
      <path class="s" d="M48,40 V30"/>
      <circle class="f" cx="48" cy="46" r="3.6"/>
    '''),
    'shield': ('red', '''
      <path class="s" d="M48,26 L66,33 V47 C66,59 58,65 48,70 C38,65 30,59 30,47 V33 Z"/>
      <path class="s" d="M40,48 L46,54 L57,41"/>
    '''),
    'chart': ('green', '''
      <path class="s" d="M29,28 V68 H69"/>
      <path class="s" d="M39,60 V48"/>
      <path class="s" d="M50,60 V40"/>
      <path class="s" d="M61,60 V32"/>
    '''),
    'robot': ('cyan', '''
      <rect class="s" x="30" y="36" width="36" height="27" rx="7"/>
      <circle class="f" cx="40.5" cy="49" r="3.4"/>
      <circle class="f" cx="55.5" cy="49" r="3.4"/>
      <path class="s" d="M48,36 V28"/>
      <circle class="f" cx="48" cy="26" r="3"/>
    '''),
    'code': ('purple', '''
      <path class="s" d="M36,36 L25,48 L36,60"/>
      <path class="s" d="M60,36 L71,48 L60,60"/>
      <path class="s" d="M52,31 L44,65"/>
    '''),
    'flask': ('purple', '''
      <path class="s" d="M42,27 V41 L30,61 a5,5 0 0 0 4.4,7.5 H61.6 A5,5 0 0 0 66,61 L54,41 V27"/>
      <path class="s" d="M39,27 H57"/>
      <circle class="f" cx="44" cy="57" r="2.6"/>
      <circle class="f" cx="53" cy="61" r="2.2"/>
    '''),
    'pdf': ('red', '''
      <path class="s" d="M33,26 h17 l13,13 v27 a5,5 0 0 1 -5,5 h-25 a5,5 0 0 1 -5,-5 v-35 a5,5 0 0 1 5,-5 z"/>
      <path class="s" d="M50,26 v13 h13"/>
      <path class="s" d="M48,46 V60 M41,54 l7,7 7,-7"/>
    '''),
    'txt': ('slate', '''
      <path class="s" d="M33,26 h17 l13,13 v27 a5,5 0 0 1 -5,5 h-25 a5,5 0 0 1 -5,-5 v-35 a5,5 0 0 1 5,-5 z"/>
      <path class="s" d="M50,26 v13 h13"/>
      <path class="s" d="M40,50 H56 M40,58 H50"/>
    '''),
    'gamepad': ('pink', '''
      <path class="s" d="M36,38 H60 A13,13 0 0 1 71,52 C71,61 67,66 62,66 C57,66 56,60 52,60 H44 C40,60 39,66 34,66 C29,66 25,61 25,52 A13,13 0 0 1 36,38 Z"/>
      <path class="s" d="M36,48 H44 M40,44 V52"/>
      <circle class="f" cx="58" cy="46" r="2.8"/>
      <circle class="f" cx="63" cy="52" r="2.8"/>
    '''),
    'rocket': ('blue', '''
      <path class="s" d="M48,26 C56,32 58,42 58,50 L63,58 L55,56 C53,61 50,63 48,63 C46,63 43,61 41,56 L33,58 L38,50 C38,42 40,32 48,26 Z"/>
      <circle class="s" cx="48" cy="41" r="4.5"/>
      <path class="s" d="M48,66 V70" opacity="0.6"/>
    '''),
}


def svg(name, pal_key, glyph):
    c1, c2 = PAL[pal_key]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <defs>
    <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1d2539"/>
      <stop offset="100%" stop-color="#0b101d"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.30"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.04"/>
    </linearGradient>
    <!-- userSpaceOnUse: bbox gradients degenerate on straight H/V line segments -->
    <linearGradient id="ink" x1="22" y1="22" x2="74" y2="74" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="{c1}"/>
      <stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="3.2"/>
    </filter>
  </defs>
  <rect x="6" y="6" width="84" height="84" rx="21" fill="url(#tile)"/>
  <rect x="6.75" y="6.75" width="82.5" height="82.5" rx="20.25" fill="none" stroke="url(#edge)" stroke-width="1.5"/>
  <path d="M6,34 a21,28 0 0 1 21,-28 h42 a21,28 0 0 1 21,28 z" fill="#ffffff" opacity="0.025"/>
  <style>
    .s {{ fill: none; stroke: url(#ink); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }}
    .f {{ fill: url(#ink); }}
  </style>
  <g filter="url(#glow)" opacity="0.55">{glyph}</g>
  <g>{glyph}</g>
</svg>
'''


os.makedirs(OUT, exist_ok=True)
for name, (pal_key, glyph) in ICONS.items():
    with open(os.path.join(OUT, f'{name}.svg'), 'w') as f:
        f.write(svg(name, pal_key, glyph.strip()))
print(f'wrote {len(ICONS)} icons to public/icons/')
