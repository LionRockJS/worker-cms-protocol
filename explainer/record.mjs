// Records narration with Google's Gemini text-to-speech. Needs Node 22, ffmpeg and GEMINI_API_KEY.
//
//   node explainer/record.mjs "Meet a page." hello.wav                     one sentence
//   node explainer/record.mjs explainer/narration.md out.mp3               a whole script, on its timings
//   node explainer/record.mjs --voices yue-HK yue zh-HK                    list voices for a language
//
// Options: --voice Sulafat   --style "warm and conversational"   --model gemini-3.8-flash-lite-tts
// Finished lines are kept in ~/.cache/cms-protocol-tts, so a run that stops can carry on later.
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {parseArgs} from 'node:util';

const API = 'https://generativelanguage.googleapis.com/v1beta/';
const CACHE = join(homedir(), '.cache/cms-protocol-tts');
const RATE = 24000; // samples a second, 16-bit mono
const GAP = 0.33;   // seconds of quiet before the next line, as narration.md asks

const {values: opt, positionals: args} = parseArgs({allowPositionals: true, options: {
  voice: {type: 'string', default: 'Sulafat'},
  style: {type: 'string', default: 'brisk, warm and conversational'},
  model: {type: 'string', default: 'gemini-3.8-flash-tts'},
  voices: {type: 'boolean'},
}});

const fail = message => { console.error(message); process.exit(1); };

async function call(path, init) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + path, {...init,
      headers: {'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json'}});
    if (res.ok) return res.json();
    const body = await res.text();
    if ((res.status != 429 && res.status < 500) || attempt == 4) {
      fail(`Google answered ${res.status}: ${body}` +
        (res.status == 429 ? '\nThis is a rate limit. Run the same command later to carry on.' : ''));
    }
    console.error(`  ${res.status}, trying again in ${attempt * 20} s`);
    await sleep(attempt * 20000);
  }
}

// Returns the path of a WAV file.
async function speak(text) {
  const body = JSON.stringify({
    model: opt.model,
    input: [{type: 'user_input', content: [{type: 'text', text,
      annotations: [{type: 'speech_metadata', style: opt.style}]}]}],
    response_format: {type: 'audio'},
    generation_config: {speech_config: [{voice: opt.voice}]},
  });
  const file = join(CACHE, createHash('sha256').update(body).digest('hex').slice(0, 24) + '.wav');
  if (existsSync(file)) return file;
  const {steps = []} = await call('interactions', {method: 'POST', body});
  const audio = steps.filter(s => s.type == 'model_output').flatMap(s => s.content)
    .findLast(c => c.type == 'audio');
  if (!audio) fail(`No audio came back for: ${text}`);
  mkdirSync(CACHE, {recursive: true});
  writeFileSync(file, Buffer.from(audio.data, 'base64'));
  return file;
}

function ffmpeg(args, input) {
  const run = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], {input, maxBuffer: 1 << 28});
  if (run.status !== 0) fail(`ffmpeg failed: ${run.error ?? run.stderr}`);
  return run.stdout;
}

// Raw samples with the silence cut from both ends, sped up by `tempo`.
const trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse';
const samples = (file, tempo) => ffmpeg(['-i', file, '-af', `${trim},${trim},atempo=${tempo}`,
  '-f', 's16le', '-ar', RATE, '-ac', 1, '-']);

const seconds = time => { const [m, s] = time.split(':'); return m * 60 + +s; };

async function record(script, out) {
  // The 3D version repeats these lines with other timings, so stop before it.
  const lines = [...script.split(/^## 3D/m)[0]
    .matchAll(/^\| (\d+:[\d.]+) \| (\d+:[\d.]+) \| (.+) \|$/gm)]
    .map(([, start, end, text]) => ({start: seconds(start), end: seconds(end), time: start, text}));
  if (!lines.length) fail('No timed lines found in that script.');

  const track = Buffer.alloc(Math.round(lines.at(-1).end * RATE) * 2);
  for (const [i, {start, end, time, text}] of lines.entries()) {
    const file = await speak(text);
    let pcm = samples(file, 1);
    const tempo = pcm.length / 2 / RATE / (end - start - GAP);
    if (tempo > 1) pcm = samples(file, tempo);
    pcm.copy(track, Math.round(start * RATE) * 2);
    console.log(`${i + 1}/${lines.length}  ${time}  ${text}` +
      (tempo > 1 ? `  [sped up ${tempo.toFixed(2)}x${tempo > 1.2 ? ', consider shortening it' : ''}]` : ''));
  }
  ffmpeg(['-f', 's16le', '-ar', RATE, '-ac', 1, '-i', '-', '-b:a', '56k', out], track);
}

if (!process.env.GEMINI_API_KEY) fail('Set GEMINI_API_KEY first. Get one at https://aistudio.google.com/apikey');

if (opt.voices) {
  const query = new URLSearchParams([...args.map(a => ['language_code', a]), ['page_size', '1000']]);
  const {voices = []} = await call(`voices?${query}`);
  for (const v of voices) console.log([v.id, v.display_name, v.language_code, v.gender, v.description].join(' | '));
  if (!voices.length) console.log('No voices found.');
} else {
  const [what, out] = args;
  if (!what || !out) fail('Usage: node explainer/record.mjs <"text" or script.md> <output file>');
  if (existsSync(out)) fail(`${out} already exists. Choose another name.`);
  if (what.endsWith('.md')) await record(readFileSync(what, 'utf8'), out);
  else ffmpeg(['-i', await speak(what), out]);
  console.log(`Saved ${out}`);
}
