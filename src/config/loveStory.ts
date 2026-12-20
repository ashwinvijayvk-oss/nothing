import { MEDIA_PATHS } from './mediaPaths';

export type PolaroidMediaType = 'image' | 'video';

export interface SyncedLyricLine {
  time: number;
  line: string;
  translation?: string;
}

export interface PolaroidMemory {
  id: number;
  type: PolaroidMediaType;
  src: string;
  caption: string;
  date: string;
  songTitle: string;
  songArtist: string;
  songSrc: string;
  themeColor: string;
  themeAccent: string;
  lyrics: SyncedLyricLine[];
}

export interface OurMemoryCard {
  id: number;
  dateTag: string;
  title: string;
  summary: string;
  detail: string;
}

export interface VideoPlaylistItem {
  id: number;
  title: string;
  src: string;
}

export interface SlideTheme {
  id: number;
  name: string;
  background: string;
  glowColor: string;
}

export interface LoveStoryConfig {
  siteTitle: string;
  herFullName: string;
  nickname: string;
  turningAge: number;
  birthday: string;
  birthDateDisplay: string;
  senderName: string;
  soundtrack: {
    title: string;
    artist: string;
    src: string;
  };
  slideThemes: SlideTheme[];
  slide1: {
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
  };
  slide2: {
    eyebrow: string;
    heading: string;
    subtitleBefore: string;
    subtitleAfter: string;
    holdButtonLabel: string;
    nextButtonLabel: string;
  };
  slide3: {
    eyebrow: string;
    heading: string;
  };
  slide4: {
    eyebrow: string;
    heading: string;
    subtitle: string;
  };
  slide5: {
    eyebrow: string;
    envelopeTitle: string;
    envelopeHint: string;
    heading: string;
    paragraphs: string[];
    closingQuote: string;
    signature: string;
  };
  slide6: {
    eyebrow: string;
    lineOne: string;
    lineTwo: string;
    keepsakeButtonLabel: string;
    replayButtonLabel: string;
    tapHint: string;
    ticket: {
      header: string;
      subline: string;
      soundtrackLabel: string;
      footer: string;
    };
  };
  polaroids: PolaroidMemory[];
  videoPlaylist: VideoPlaylistItem[];
  azhagiyeLyrics: SyncedLyricLine[];
  ourMemories: OurMemoryCard[];
}

export const LOVE_STORY: LoveStoryConfig = {
  siteTitle: 'FOR MY ANGEL, NANDHU ♡',
  herFullName: 'Nandhana',
  nickname: 'Nandhu',
  turningAge: 19,
  birthday: 'November 6',
  birthDateDisplay: '06 · 11 · 2007',
  senderName: 'Ashwin',
  soundtrack: {
    title: 'Pattuma',
    artist: 'Anirudh Ravichander, Ananthakrrishnan',
    src: MEDIA_PATHS.soundtrack,
  },
  slideThemes: [
    {
      id: 0,
      name: 'Obsidian Espresso',
      background:
        'radial-gradient(circle at 50% 42%, rgba(212, 138, 66, 0.24) 0%, rgba(74, 37, 17, 0.42) 34%, #0B0709 74%)',
      glowColor: 'rgba(212, 138, 66, 0.28)',
    },
    {
      id: 1,
      name: 'Midnight Velvet Burgundy',
      background:
        'radial-gradient(circle at 50% 38%, rgba(217, 74, 106, 0.22) 0%, rgba(74, 24, 38, 0.44) 38%, #16080D 76%)',
      glowColor: 'rgba(243, 213, 165, 0.24)',
    },
    {
      id: 2,
      name: 'Apple Music Dynamic',
      background: '#16080D',
      glowColor: 'rgba(217, 74, 106, 0.25)',
    },
    {
      id: 3,
      name: 'Twilight Plum',
      background:
        'radial-gradient(circle at 50% 42%, rgba(243, 213, 165, 0.16) 0%, rgba(52, 26, 68, 0.46) 40%, #120B17 78%)',
      glowColor: 'rgba(243, 213, 165, 0.2)',
    },
    {
      id: 4,
      name: 'Warm Dark Mahogany',
      background:
        'radial-gradient(circle at 50% 40%, rgba(212, 138, 66, 0.22) 0%, rgba(64, 34, 24, 0.48) 38%, #140C0A 78%)',
      glowColor: 'rgba(212, 138, 66, 0.24)',
    },
    {
      id: 5,
      name: 'Starlit Midnight Crimson',
      background:
        'radial-gradient(circle at 50% 45%, rgba(217, 74, 106, 0.24) 0%, rgba(62, 16, 30, 0.46) 40%, #0D0609 78%)',
      glowColor: 'rgba(217, 74, 106, 0.28)',
    },
  ],
  slide1: {
    eyebrow: '06 · 11 · 2007 · Turning 19',
    title: 'For My Angel, Nandhu ♡',
    subtitle:
      'An intimate candlelight evening of our favorite songs, memories, and a secret letter written just for your 19th birthday.',
    ctaLabel: 'Step Into Your Evening ♡',
  },
  slide2: {
    eyebrow: 'Chapter II · Candlelight Wish',
    heading: 'Happy 19th Birthday, My Angel ♡',
    subtitleBefore: 'Close your eyes for a moment—make a quiet wish before the flames fade.',
    subtitleAfter:
      'Time to cut our 19th birthday cake together — every sweet wish at 19 begins right here ♡',
    holdButtonLabel: 'Hold to Blow the Candles 🕯️',
    nextButtonLabel: 'Into Memories ✨',
  },
  slide3: {
    eyebrow: 'Chapter III · Soundtrack & Memories',
    heading: 'Pattuma',
  },
  slide4: {
    eyebrow: 'Chapter IV · Our Memories',
    heading: 'Little Moments I Hold Close',
    subtitle: 'Tap any candlelight card to read what I still smile thinking about.',
  },
  slide5: {
    eyebrow: 'Chapter V · Sealed For You',
    envelopeTitle: 'Secret Letter for Nandhana',
    envelopeHint: 'Tap to break the gold seal and read my heart',
    heading: 'Dear Nandhu,',
    paragraphs: [
      'Happy 19th Birthday to the girl who quietly became my favorite part of every single day.',
      'I wanted to make you a tiny corner of the world that belongs completely to you—because ordinary wishes never feel like enough for someone as rare as you. Thank you for every smile, every little moment, and for simply being the wonderful, warm person you are.',
      'As you step into 19, I hope this year brings you everything your heart secretly wishes for, endless reasons to laugh, and days as bright and gentle as you make mine.',
    ],
    closingQuote:
      'If I could give you one thing in this world, it would be the ability to see yourself through my eyes—only then would you realize how deeply loved you are.',
    signature: 'Forever yours, Ashwin ♡',
  },
  slide6: {
    eyebrow: 'Chapter VI · Always Yours',
    lineOne: 'This little candlelight universe will always belong to you.',
    lineTwo: 'Happy 19th Birthday, My Angel Nandhana ♡',
    keepsakeButtonLabel: 'Save Birthday Keepsake 🎟️',
    replayButtonLabel: 'Replay Evening ↺',
    tapHint: 'Tap anywhere in the dark sky to bloom velvet rose petals ♡',
    ticket: {
      header: "ADMIT ONE · NANDHU'S 19TH CANDLELIGHT UNIVERSE",
      subline: '06 · 11 · 2007  ·  TURNING 19',
      soundtrackLabel: 'SOUNDTRACK: KANNA VEESI',
      footer: 'Forever loved by Ashwin ♡',
    },
  },
  polaroids: [
    {
      id: 1,
      type: 'image',
      src: './photos/1.jpg',
      caption: 'Even the butterflies know where the prettiest smile is ♡',
      date: 'My Favorite Face',
      songTitle: 'Kanna Veesi',
      songArtist: 'Memory I · Candlelight Cut',
      songSrc: './music/song1.mp3',
      themeColor: '#2B0E18',
      themeAccent: '#D48A42',
      lyrics: [
        {
          time: 0,
          line: 'Kanna veesi, enna pesa vaikkira...',
          translation: 'With a single glance, you make my heart speak.',
        },
        {
          time: 4,
          line: 'Un sirippil ulagam maranthu pogudhe...',
          translation: 'In your smile, the whole world softly fades away.',
        },
        {
          time: 8,
          line: 'Pakkathil nee irundha podhumadi...',
          translation: 'Just having you right beside me is everything.',
        },
        {
          time: 12,
          line: 'En naalellam un peyaril vidiyudhe...',
          translation: 'Every morning of mine wakes up to your name.',
        },
        {
          time: 16,
          line: 'Indha nimisham endrum nilaikka vendume ♡',
          translation: 'I wish this quiet moment could stay forever.',
        },
      ],
    },
    {
      id: 2,
      type: 'image',
      src: './photos/2.jpg',
      caption: 'Effortlessly pretty, even on the simplest days',
      date: 'Pure Softness',
      songTitle: 'Munbe Vaa',
      songArtist: 'Memory II · Emerald Glow',
      songSrc: './music/song2.mp3',
      themeColor: '#0A2224',
      themeAccent: '#F3D5A5',
      lyrics: [
        {
          time: 0,
          line: 'Munbe vaa, en anbe vaa...',
          translation: 'Come before me, my love, come close.',
        },
        {
          time: 4,
          line: 'Oone vaa, uyire vaa...',
          translation: 'Come to me, my very soul.',
        },
        {
          time: 8,
          line: 'Poothaai poothaai poove nee...',
          translation: 'Like a quiet rose, you bloomed inside my days.',
        },
        {
          time: 12,
          line: 'Paarvai ondrile ennai vendraai...',
          translation: 'With just one soft look, you won me over.',
        },
        {
          time: 16,
          line: 'Endrum un arugil iruppen naane ♡',
          translation: 'I will always stay gentle beside you.',
        },
      ],
    },
    {
      id: 3,
      type: 'image',
      src: './photos/3.jpg',
      caption: 'Jhumkas, soft sunlight, and the glow that stops my heart',
      date: 'Golden Glow',
      songTitle: 'Enna Solla Pogirai',
      songArtist: 'Memory III · Velvet Rose',
      songSrc: './music/song3.mp3',
      themeColor: '#2E1019',
      themeAccent: '#F3D5A5',
      lyrics: [
        {
          time: 0,
          line: 'Sandhana thendralai jannalgal dhandithal...',
          translation: 'Even sunlight lingers longer near your smile.',
        },
        {
          time: 4,
          line: 'Kaadhalin mugavari un kannil kandene...',
          translation: 'I found the address of love inside your eyes.',
        },
        {
          time: 8,
          line: 'Jimikki asaiyum azhagai paarthu...',
          translation: 'Watching the little sway of your jhumkas...',
        },
        {
          time: 12,
          line: 'En manam mellave thudikka marandhadhe...',
          translation: 'My heart quietly forgot to beat for a second.',
        },
        {
          time: 16,
          line: 'Enna solla pogirai en uyir kaadhali ♡',
          translation: 'Every word softens when it belongs to you.',
        },
      ],
    },
    {
      id: 4,
      type: 'image',
      src: './photos/4.jpg',
      caption: 'Car rides & candid smiles — my favorite view in the world',
      date: 'Always You',
      songTitle: 'Nee Partha Vizhigal',
      songArtist: 'Memory IV · Espresso Amber',
      songSrc: './music/song4.mp3',
      themeColor: '#24150E',
      themeAccent: '#D48A42',
      lyrics: [
        {
          time: 0,
          line: 'Nee partha vizhigal, nee partha nodigal...',
          translation: 'Those glances you gave, those little moments...',
        },
        {
          time: 4,
          line: 'Hmm... kettaalum varuma, ketkaadha varama...',
          translation: 'They feel like a blessing I never even knew to ask for.',
        },
        {
          time: 8,
          line: 'Idhu podhum enake, indha payanam mudiyadhe...',
          translation: 'This ride with you is all I ever want.',
        },
        {
          time: 12,
          line: 'Pakkathil un sirippu koodave varudhe...',
          translation: 'Your candid laugh riding right next to me.',
        },
        {
          time: 16,
          line: 'Idhu podhum, podhum, endrum nee podhum ♡',
          translation: 'Always you—my favorite view in the world.',
        },
      ],
    },
    {
      id: 5,
      type: 'video',
      src: './photos/5.mp4',
      caption: 'The cutest moving Polaroid in my entire universe ✨',
      date: '100% Adorable',
      songTitle: 'Unakaga',
      songArtist: 'Memory V · Plum Crimson Dusk',
      songSrc: './music/song5.mp3',
      themeColor: '#1E1026',
      themeAccent: '#D94A6A',
      lyrics: [
        {
          time: 0,
          line: 'Unakaga vazha nenaikiren...',
          translation: 'Everything feels brighter just for you.',
        },
        {
          time: 4,
          line: 'Uyire unakkul irukiren...',
          translation: 'Tucked safely inside every little smile of yours.',
        },
        {
          time: 8,
          line: 'Un chinna chinna kurumbu ellam...',
          translation: 'All your cute little expressions and laughs...',
        },
        {
          time: 12,
          line: 'En ulagathaiye azhagaakkudhe...',
          translation: 'Turn my entire universe into something magical.',
        },
        {
          time: 16,
          line: 'Piranthanaal vazhthukkal, en chella Nandhu ✨',
          translation: 'Happy 19th Birthday, my sweetest Nandhu.',
        },
      ],
    },
  ],
  videoPlaylist: [
    { id: 1, title: 'Memory Clip 1', src: MEDIA_PATHS.lyricsClips[0] },
    { id: 2, title: 'Memory Clip 2', src: MEDIA_PATHS.lyricsClips[1] },
    { id: 3, title: 'Memory Clip 3', src: MEDIA_PATHS.lyricsClips[2] },
    { id: 4, title: 'Memory Clip 4', src: MEDIA_PATHS.lyricsClips[3] },
    { id: 5, title: 'Memory Clip 5', src: MEDIA_PATHS.lyricsClips[4] },
    { id: 6, title: 'Memory Clip 6', src: MEDIA_PATHS.lyricsClips[5] },
    { id: 7, title: 'Memory Clip 7', src: MEDIA_PATHS.lyricsClips[6] },
    { id: 8, title: 'Memory Clip 8', src: MEDIA_PATHS.lyricsClips[7] },
    { id: 9, title: 'Memory Clip 9', src: MEDIA_PATHS.lyricsClips[8] },
  ],
  azhagiyeLyrics: [
    { time: 0, line: '♪  Azhagiye  ♪' },
    { time: 15.5, line: 'Waiting for a punnagai, siri di' },
    { time: 18.8, line: 'Kaanavillai heartbeat, thirudi' },
    { time: 22.2, line: 'Adadaa! Naan kavignan' },
    { time: 24.5, line: 'Unnai paarthu kettu pona kavignan' },
    { time: 28.0, line: 'Honest-aa naan paesavaa?' },
    { time: 30.3, line: 'Illai idhu podhumaa?' },
    { time: 33.0, line: 'Oh my darling, naanga coming' },
    { time: 36.2, line: 'Pudhu pudhu kanakkellaam pending' },
    { time: 39.6, line: 'Chorus-aa naan kaekkavaa?' },
    { time: 42.3, line: 'Yes-aa? Yes-aa? No-aa? Yes-aa?' },
    { time: 45.3, line: 'Azhagiye... Marry me, marry me' },
    { time: 49.2, line: 'Azhagiye... Flirt with me, get high with me' },
    { time: 53.6, line: "Azhagiye... Kovam vandhaa, koocham vandhaa, don't worry" },
    { time: 58.5, line: 'Azhagiye... Hey, azhagiye... hey!' },
    { time: 65.5, line: 'Azhagiye... Marry me, marry me' },
    { time: 69.8, line: 'Azhagiye... Flirt with me, get high with me' },
    { time: 74.8, line: 'Azhagiye... Kaadhal vandhaa, matter vandhaa, call-adi' },
    { time: 80.5, line: 'Azhagiye... Hey, azhagiye... hey!' },
    { time: 91.5, line: 'Yaarum kaekkaa edhuvondrai' },
    { time: 95.2, line: 'Naan kaettaen unnai?' },
    { time: 97.4, line: 'Adhai thandhaal nandri' },
    { time: 99.5, line: 'Pidivaadham indri nee thandhaal nandri' },
    { time: 103.7, line: 'Thuli thulirae...!' },
    { time: 105.7, line: 'Thuli kaalam kaettaen' },
    { time: 107.7, line: 'Thuli kaadhal kaettaen' },
    { time: 109.7, line: 'Thuli kaamam kaettaen' },
    { time: 112.2, line: 'Maru uyirae...!' },
    { time: 115.2, line: 'Marukkaadhe nee, marakkaadhe nee' },
    { time: 120.0, line: 'Endhan azhagiye nee... ♡' },
  ],
  ourMemories: [
    {
      id: 1,
      dateTag: 'The Quiet Magic',
      title: 'The Way Your Smile Changes the Room',
      summary: 'Even an ordinary tired day turns soft the second you smile.',
      detail:
        'Nandhu, your smile has this quiet magic where noise fades away and an ordinary day suddenly feels warm and worth remembering. I never get tired of seeing it.',
    },
    {
      id: 2,
      dateTag: 'Golden Hour Drives',
      title: 'Car Rides & Candid Laughs',
      summary: 'No destination matters when you are sitting beside me.',
      detail:
        'Half-finished stories, our favorite songs playing low, and your candid smiles catching warm sunlight through the window—those rides are still my favorite view in the world.',
    },
    {
      id: 3,
      dateTag: 'Little Details',
      title: 'Jhumkas, Soft Light & Unplanned Moments',
      summary: 'The tiny things you don’t even realize I notice.',
      detail:
        'It is never just the big days—it is the tiny unplanned moments, the little sway of your jhumkas, and the effortless grace you carry into every frame.',
    },
    {
      id: 4,
      dateTag: 'Home Feeling',
      title: 'Calm After All the Noise',
      summary: 'Being around you feels like breathing easy.',
      detail:
        'Everything feels lighter, kinder, and calmer when I am talking to you. Somehow you feel less like a moment and more like home.',
    },
    {
      id: 5,
      dateTag: 'Chapter 19 · Nov 6',
      title: 'Simply Being You at 19',
      summary: 'Everything ahead of you looks so bright, Nandhana.',
      detail:
        'Turning 19 looks so good on you, Nandhana. Never change your kindness, your warmth, or that gentle heart that makes everyone around you feel cherished.',
    },
  ],
};
