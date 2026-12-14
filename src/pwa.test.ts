import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('PWA offline boundary', () => {
  it('ships an installable standalone manifest', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/manifest.webmanifest'), 'utf8'));
    expect(manifest.display).toBe('standalone');
    expect(manifest.name).toContain('VELYQUA');
    expect(manifest.icons[0].purpose).toContain('maskable');
  });
  it('never caches API responses as offline truth', () => {
    const worker = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
    expect(worker).toContain("startsWith('/api/')");
    expect(worker).toContain("caches.match('/')");
  });
});

describe('Published brand asset contract', () => {
  const png = (name: string) => fs.readFileSync(path.join(process.cwd(), name));
  const dimensions = (image: Buffer) => {
    expect(image.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(image.subarray(12, 16).toString()).toBe('IHDR');
    return [image.readUInt32BE(16), image.readUInt32BE(20)];
  };

  it('ships the actual manifest dimensions and native icon sizes', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/manifest.webmanifest'), 'utf8'));
    expect(dimensions(png('public/velyqua-icon.png')).join('x')).toBe(manifest.icons[0].sizes);
    for (const name of ['assets/icon.png', 'assets/adaptive-icon.png', 'assets/splash.png']) {
      expect(dimensions(png(name))).toEqual([1024, 1024]);
    }
    expect(dimensions(png('public/velyqua-share.png'))).toEqual([1200, 630]);
  });

  it('keeps the adaptive foreground transparent and the background white', () => {
    const foreground = png('assets/adaptive-icon.png');
    expect(foreground.includes(Buffer.from('tRNS'))).toBe(true);
    const config = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'app.json'), 'utf8')).expo;
    expect(config.android.adaptiveIcon.backgroundColor).toBe('#FFFFFF');
    expect(config.splash.backgroundColor).toBe('#FFFFFF');
    expect(fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8')).toContain("velyqua-shell-v3");
  });
});
