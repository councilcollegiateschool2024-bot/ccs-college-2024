#!/usr/bin/env python3
import math
import os
import struct
import zlib

def make_png(width, height, get_pixel_fn):
    raw_data = bytearray()
    for y in range(height):
        raw_data.append(0)  # filter type None
        for x in range(width):
            r, g, b, a = get_pixel_fn(x, y, width, height)
            raw_data.extend([r, g, b, a])
    
    compressed = zlib.compress(bytes(raw_data), 9)
    
    def chunk(tag, data):
        ch = struct.pack('>I', len(data)) + tag + data
        crc = zlib.crc32(tag + data) & 0xffffffff
        return ch + struct.pack('>I', crc)
    
    png = bytearray(b'\x89PNG\r\n\x1a\n')
    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    png.extend(chunk(b'IHDR', ihdr))
    png.extend(chunk(b'IDAT', compressed))
    png.extend(chunk(b'IEND', b''))
    return bytes(png)

def render_school_emblem(x, y, w, h, is_maskable=False):
    cx, cy = w / 2.0, h / 2.0
    dx = x - cx
    dy = y - cy
    dist = math.sqrt(dx * dx + dy * dy)
    
    max_radius = min(w, h) * (0.40 if is_maskable else 0.48)
    
    # Background for maskable icon
    if is_maskable:
        bg_r, bg_g, bg_b, bg_a = 6, 78, 59, 255  # #064e3b
    else:
        bg_r, bg_g, bg_b, bg_a = 0, 0, 0, 0
        
    if dist > max_radius:
        # Anti-aliased outer edge
        edge_diff = dist - max_radius
        if edge_diff < 1.5 and not is_maskable:
            alpha = max(0, min(255, int((1.5 - edge_diff) / 1.5 * 255)))
            return 6, 78, 59, alpha
        return bg_r, bg_g, bg_b, bg_a

    # Outer Gold Rim: between max_radius - 0.04*max_radius and max_radius
    if dist >= max_radius * 0.92:
        return 245, 158, 11, 255  # Amber gold #f59e0b
    
    # Outer Emerald Ring
    if dist >= max_radius * 0.68:
        # Inner thin gold border
        if dist <= max_radius * 0.70 or dist >= max_radius * 0.90:
            return 251, 191, 36, 255  # Gold border #fbbf24
        # Middle emerald
        return 6, 95, 70, 255  # Emerald 800 #065f46
        
    # Center Dark Green Shield
    if dist >= max_radius * 0.65:
        return 245, 158, 11, 255  # Gold shield divider #f59e0b
    
    # Inner center disc (Deep Pine Green #022c22)
    center_color = (2, 44, 34, 255)
    
    # Draw Academic Mortarboard and Open Book in Center
    rel_x = dx / max_radius
    rel_y = dy / max_radius
    
    # Graduation Cap Top (Rhombus shape around rel_y = -0.25)
    # Equation: abs(rel_x) / 0.35 + abs(rel_y - (-0.25)) / 0.12 <= 1.0
    if abs(rel_x) / 0.35 + abs(rel_y + 0.25) / 0.12 <= 1.0:
        return 245, 158, 11, 255  # Gold Cap
        
    # Cap Skull Base
    if abs(rel_x) <= 0.18 and -0.22 <= rel_y <= -0.10:
        return 251, 191, 36, 255
        
    # Open Book Pages (around rel_y = 0.05 to 0.22)
    if -0.28 <= rel_x <= 0.28 and 0.02 <= rel_y <= 0.22:
        # Book spine in center
        if abs(rel_x) <= 0.02:
            return 245, 158, 11, 255
        # White Pages
        if -0.26 <= rel_x <= -0.03 or 0.03 <= rel_x <= 0.26:
            # Text lines on page
            if (0.06 <= rel_y <= 0.08) or (0.11 <= rel_y <= 0.13) or (0.16 <= rel_y <= 0.18):
                return 6, 78, 59, 255  # Green text lines
            return 255, 255, 255, 255  # White page
            
    # "CCS" Monogram letters representation
    if -0.22 <= rel_x <= 0.22 and 0.30 <= rel_y <= 0.42:
        return 251, 191, 36, 255  # Golden CCS text
        
    return center_color

def generate_all_icons():
    os.makedirs('public', exist_ok=True)
    os.makedirs('public/assets/images', exist_ok=True)
    
    # 1. PWA Icons
    print("Generating PWA 192x192...")
    png_192 = make_png(192, 192, lambda x, y, w, h: render_school_emblem(x, y, w, h, False))
    with open('public/pwa-192x192.png', 'wb') as f:
        f.write(png_192)
        
    print("Generating PWA 512x512...")
    png_512 = make_png(512, 512, lambda x, y, w, h: render_school_emblem(x, y, w, h, False))
    with open('public/pwa-512x512.png', 'wb') as f:
        f.write(png_512)
    with open('public/apple-touch-icon.png', 'wb') as f:
        f.write(png_512)
    with open('public/assets/images/ccs_official_logo.jpg', 'wb') as f:
        f.write(png_512)
        
    print("Generating PWA Maskable 512x512...")
    png_maskable = make_png(512, 512, lambda x, y, w, h: render_school_emblem(x, y, w, h, True))
    with open('public/pwa-maskable-512x512.png', 'wb') as f:
        f.write(png_maskable)

    # 2. Android Mipmap Icons
    mipmap_sizes = {
        'mdpi': 48,
        'hdpi': 72,
        'xhdpi': 96,
        'xxhdpi': 144,
        'xxxhdpi': 192
    }
    
    for density, size in mipmap_sizes.items():
        dir_path = f'android/app/src/main/res/mipmap-{density}'
        os.makedirs(dir_path, exist_ok=True)
        print(f"Generating Android {density} ({size}x{size})...")
        icon_png = make_png(size, size, lambda x, y, w, h: render_school_emblem(x, y, w, h, False))
        with open(f'{dir_path}/ic_launcher.png', 'wb') as f:
            f.write(icon_png)
        round_png = make_png(size, size, lambda x, y, w, h: render_school_emblem(x, y, w, h, True))
        with open(f'{dir_path}/ic_launcher_round.png', 'wb') as f:
            f.write(round_png)

    print("All icons successfully generated!")

if __name__ == '__main__':
    generate_all_icons()
