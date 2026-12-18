#!/usr/bin/env node
/**
 * 1920x1080 @ 60fps Headless Recorder & FFmpeg Audio Muxer
 *
 * Launches headless Chromium at exact 1920x1080 (deviceScaleFactor: 1),
 * captures 60fps frames while the tribute plays, and encodes + muxes audio via FFmpeg:
 *   -c:v libx264 -crf 16 -pix_fmt yuv420p -s 1920x1080 -r 60 -c:a aac -b:a 320k output.mp4
 *
 * Usage:
 *   EXPORT_URL="http://localhost:5179/?stage=slide3" DURATION_SEC=30 AUDIO_PATH="public/music/our-song.mp3" node scripts/export-1080p.mjs
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const TARGET_URL = process.env.EXPORT_URL || 'http://localhost:5179/?stage=slide3';
const DURATION_SEC = Number(process.env.DURATION_SEC || 30);
const AUDIO_PATH = process.env.AUDIO_PATH || path.resolve('public/music/our-song.mp3');
const OUTPUT_PATH = process.env.OUTPUT_PATH || path.resolve('output.mp4');

async function loadBrowserDriver() {
  try {
    const pw = await import('playwright');
    return { kind: 'playwright', mod: pw };
  } catch {
    try {
      const pup = await import('puppeteer');
      return { kind: 'puppeteer', mod: pup.default || pup };
    } catch {
      throw new Error(
        'Neither "playwright" nor "puppeteer" is installed. Run `npm i -D playwright` (or puppeteer) first.'
      );
    }
  }
}

function buildFfmpegArgs(hasAudio) {
  const args = [
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'png',
    '-r',
    String(FPS),
    '-i',
    'pipe:0',
  ];

  if (hasAudio) {
    args.push('-i', AUDIO_PATH, '-shortest');
  }

  args.push(
    '-c:v',
    'libx264',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-s',
    `${WIDTH}x${HEIGHT}`,
    '-r',
    String(FPS),
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', '320k'] : []),
    OUTPUT_PATH
  );
  return args;
}

async function main() {
  const driver = await loadBrowserDriver();
  const hasAudio = fs.existsSync(AUDIO_PATH);
  const totalFrames = Math.round(DURATION_SEC * FPS);
  const frameIntervalMs = 1000 / FPS;

  console.log(`Recording ${WIDTH}x${HEIGHT} @ ${FPS}fps (${DURATION_SEC}s / ${totalFrames} frames)`);
  console.log(`URL: ${TARGET_URL}`);
  console.log(hasAudio ? `Muxing audio: ${AUDIO_PATH}` : 'No MP3 found; encoding video-only.');

  const ffmpeg = spawn('ffmpeg', buildFfmpegArgs(hasAudio), {
    stdio: ['pipe', 'inherit', 'inherit'],
  });

  const ffmpegDone = new Promise((resolve, reject) => {
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });

  let browser;
  let page;

  if (driver.kind === 'playwright') {
    browser = await driver.mod.chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });
    page = await context.newPage();
    await page.goto(TARGET_URL, { waitUntil: 'networkidle' });
  } else {
    browser = await driver.mod.launch({
      headless: true,
      defaultViewport: { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 },
    });
    page = await browser.newPage();
    await page.goto(TARGET_URL, { waitUntil: 'networkidle2' });
  }

  try {
    const startMs = performance.now();
    for (let i = 0; i < totalFrames; i += 1) {
      const buf = await page.screenshot({ type: 'png' });
      if (!ffmpeg.stdin.write(buf)) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r));
      }
      const nextTargetMs = startMs + (i + 1) * frameIntervalMs;
      const waitMs = nextTargetMs - performance.now();
      if (waitMs > 1) {
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  } finally {
    ffmpeg.stdin.end();
    await browser.close();
  }

  await ffmpegDone;
  console.log(`Export complete: ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
