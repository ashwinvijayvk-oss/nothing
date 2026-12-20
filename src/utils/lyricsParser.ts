export interface LyricLineItem {
  time: number;
  text: string;
  side?: 'left' | 'right';
}

/**
 * Timed lyric lines for the romantic verse, bridge, and chorus of "Pattuma"
 * (provided by the user). Adjust `time` offsets or `SONG_TIMING.clipStartSec`
 * in `src/config/mediaPaths.ts` to fine-tune sync with your audio file.
 */
export const PATTUMA_LYRICS: LyricLineItem[] = [
  { time: 0.0, text: 'Sokka thangamadi', side: 'left' },
  { time: 3.4, text: 'Nee en angam adi', side: 'right' },
  { time: 6.8, text: 'Vaadi vandhu kattipudi', side: 'left' },
  { time: 10.4, text: 'Nethiyadi vendi kenjidhadi', side: 'right' },
  { time: 14.0, text: 'Thaadi mutha saravedi', side: 'left' },

  { time: 19.0, text: 'En saami nee dhaanadi', side: 'right' },
  { time: 22.8, text: 'En saavi nee dhaanadi', side: 'left' },
  { time: 26.6, text: 'En saabam nee dhaanadi', side: 'right' },
  { time: 30.4, text: 'En shanthi nee dhaanadi', side: 'left' },

  { time: 35.6, text: 'Pottunu pottuttiye pattuma', side: 'right' },
  { time: 39.4, text: 'Bottunu mokkittiye puppy ma', side: 'left' },
  { time: 43.2, text: 'Sattunu suttuttiye buchima', side: 'right' },
  { time: 47.0, text: 'Sikkula sikkittene paavama', side: 'left' },
];

/**
 * Best/hook section of "Annakiliye" (2026 Tamil single by Smith Asher & Dheekshitha).
 * Timestamps are relative to SONG_CLIP_START (elapsed = audio.currentTime - SONG_CLIP_START).
 * Can be overridden at runtime via parseLrcLyrics / parseJsonLyrics / parseLyricsAuto.
 */
export const ANNAKILIYE_LYRICS: LyricLineItem[] = [
  { time: 0.0, text: 'Annakiliye nee varum vazhiye', side: 'left' },
  { time: 4.2, text: 'Allaadi pogudhu maname', side: 'right' },
  { time: 8.5, text: 'Annakiliye nee varum vazhiye', side: 'left' },
  { time: 12.8, text: 'Thallaadi vaazura thaniye', side: 'right' },
  { time: 18.2, text: 'Vennilavu vaazha venpanium mooda', side: 'left' },
  { time: 22.8, text: 'Velichathai kaattudhu otha nodi paarvai', side: 'right' },
  { time: 27.4, text: 'Ekkachakkamaaga ennangalum kooda', side: 'left' },
  { time: 32.0, text: 'Ennai konjam meerinaan unna pathi paada', side: 'right' },
  { time: 37.2, text: 'En kannellaam vaadudhu unnaiye thedudhu', side: 'left' },
  { time: 41.8, text: 'Konjam nanjam illaama kondaadi paadudhu', side: 'right' },
  { time: 46.4, text: 'Nee ennenna aagudhu enna pandhaadudhu', side: 'left' },
  { time: 51.0, text: 'Unna sera en nenju thindaadi thedudhu', side: 'right' },
  { time: 56.6, text: 'Annakiliye nee varum vazhiye', side: 'left' },
  { time: 60.8, text: 'Allaadi pogudhu maname', side: 'right' },
  { time: 65.2, text: 'Annakiliye nee varum vazhiye', side: 'left' },
  { time: 69.6, text: 'Thallaadi vaazura thaniye... ♡', side: 'right' },
];

export const SAMPLE_LYRICS: LyricLineItem[] = [
  { time: 15.5, text: 'Waiting for a punnagai, siri di', side: 'left' },
  { time: 18.8, text: 'Kaanavillai heartbeat, thirudi', side: 'right' },
  { time: 22.2, text: 'Adadaa! Naan kavignan', side: 'left' },
  { time: 24.5, text: 'Unnai paarthu kettu pona kavignan', side: 'left' },
  { time: 28.0, text: 'Honest-aa naan paesavaa?', side: 'right' },
  { time: 30.3, text: 'Illai idhu podhumaa?', side: 'right' },
  { time: 33.0, text: 'Oh my darling, naanga coming', side: 'left' },
  { time: 36.2, text: 'Pudhu pudhu kanakkellaam pending', side: 'left' },
  { time: 39.6, text: 'Chorus-aa naan kaekkavaa?', side: 'right' },
  { time: 42.3, text: 'Yes-aa? Yes-aa? No-aa? Yes-aa?', side: 'right' },
  { time: 45.3, text: 'Azhagiye... Marry me, marry me', side: 'left' },
  { time: 49.2, text: 'Azhagiye... Flirt with me, get high with me', side: 'left' },
  {
    time: 53.6,
    text: "Azhagiye... Kovam vandhaa, koocham vandhaa, don't worry",
    side: 'left',
  },
  { time: 58.5, text: 'Azhagiye... Hey, azhagiye... hey!', side: 'right' },
  { time: 65.5, text: 'Azhagiye... Marry me, marry me', side: 'left' },
  { time: 69.8, text: 'Azhagiye... Flirt with me, get high with me', side: 'left' },
  {
    time: 74.8,
    text: 'Azhagiye... Kaadhal vandhaa, matter vandhaa, call-adi',
    side: 'left',
  },
  { time: 80.5, text: 'Azhagiye... Hey, azhagiye... hey!', side: 'right' },
  { time: 91.5, text: 'Yaarum kaekkaa edhuvondrai', side: 'left' },
  { time: 95.2, text: 'Naan kaettaen unnai?', side: 'right' },
  { time: 97.4, text: 'Adhai thandhaal nandri', side: 'left' },
  { time: 99.5, text: 'Pidivaadham indri nee thandhaal nandri', side: 'left' },
  { time: 103.7, text: 'Thuli thulirae...!', side: 'right' },
  { time: 105.7, text: 'Thuli kaalam kaettaen', side: 'left' },
  { time: 107.7, text: 'Thuli kaadhal kaettaen', side: 'left' },
  { time: 109.7, text: 'Thuli kaamam kaettaen', side: 'left' },
  { time: 112.2, text: 'Maru uyirae...!', side: 'right' },
  { time: 115.2, text: 'Marukkaadhe nee, marakkaadhe nee', side: 'left' },
  { time: 120.0, text: 'Endhan azhagiye nee... ♡', side: 'left' },
];

const LRC_LINE_RE = /^((?:\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\])+)(.*)$/;
const LRC_TAG_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrcLyrics(raw: string): LyricLineItem[] {
  const entries: LyricLineItem[] = [];
  const lines = raw.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const match = trimmed.match(LRC_LINE_RE);
    if (!match) continue;

    const tagsBlock = match[1];
    let text = match[2].trim();
    if (!text) continue;

    let side: 'left' | 'right' = 'left';
    if (text.startsWith('<R>') || text.startsWith('[R]')) {
      side = 'right';
      text = text.slice(3).trim();
    } else if (text.startsWith('<L>') || text.startsWith('[L]')) {
      side = 'left';
      text = text.slice(3).trim();
    }

    LRC_TAG_RE.lastIndex = 0;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = LRC_TAG_RE.exec(tagsBlock)) !== null) {
      const mins = Number.parseInt(tagMatch[1], 10);
      const secs = Number.parseInt(tagMatch[2], 10);
      const fracRaw = tagMatch[3] ?? '0';
      const frac = Number.parseInt(fracRaw, 10) / Math.pow(10, fracRaw.length);
      const time = mins * 60 + secs + frac;
      if (Number.isFinite(time)) {
        entries.push({ time, text, side });
      }
    }
  }

  return entries.sort((a, b) => a.time - b.time);
}

export function parseJsonLyrics(raw: string): LyricLineItem[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('JSON lyrics must be an array');
  }

  const out: LyricLineItem[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const timeVal = typeof rec.time === 'number' ? rec.time : Number(rec.time);
    const textVal =
      typeof rec.text === 'string'
        ? rec.text
        : typeof rec.line === 'string'
          ? rec.line
          : '';
    if (!Number.isFinite(timeVal) || !textVal.trim()) continue;
    const sideVal = rec.side === 'right' ? 'right' : 'left';
    out.push({
      time: Math.max(0, timeVal),
      text: textVal.trim(),
      side: sideVal,
    });
  }

  return out.sort((a, b) => a.time - b.time);
}

export function parseLyricsAuto(raw: string): LyricLineItem[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') && !trimmed.match(/^\[\d{1,3}:\d{2}/)) {
    return parseJsonLyrics(trimmed);
  }
  const lrc = parseLrcLyrics(trimmed);
  if (lrc.length > 0) return lrc;
  return parseJsonLyrics(trimmed);
}
