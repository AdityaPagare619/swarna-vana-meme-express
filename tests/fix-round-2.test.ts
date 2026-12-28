// Fix round 2 (27 Dec 2026): critic FAILs on fix round 1 —
//  (1) Khidki → Akshara leaked the bgmGate suspend hold (radio BGM never
//      restored): crack handler handed off without destroy() and main
//      nulled the handle before closeActiveOverlays could destroy it.
//  (2) Voices-off bypasses: Rhyme Clash Play Reply and Coach Drama played
//      through local <audio> elements, ignoring the voices mute; drama
//      also double-played (audition auto-play + panned player).
//  (3) Bottom status bar stale after key save: refresh() dropped calls
//      while one was in flight, settling on the pre-save result.
//  (4) Intro film froze at the last frame if remix audio failed:
//      virtualTime reached duration but 'ended' never fired.
// Source-wiring assertions in the repo's established style (no DOM test
// env), order-sensitive where the ordering is the fix.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = read('../src/main.ts');
const khidki = read('../src/ui/khidkiWindow.ts');
const rhyme = read('../src/ui/rhymeClash.ts');
const voiceLab = read('../src/ui/voiceLab.ts');
const hud = read('../src/ui/sarvamHud.ts');
const cutscene = read('../src/ui/openingCutscene.ts');

describe('Khidki → Akshara releases the suspend hold', () => {
  it('crack-in-Sarvi destroys Khidki before handing off to Akshara', () => {
    const handler = khidki.slice(khidki.indexOf('#khd-crack-sarvi'));
    const destroyAt = handler.indexOf('destroy();');
    const handoffAt = handler.indexOf('opts.onOpenAkshara(word, lang);');
    expect(destroyAt).toBeGreaterThan(-1);
    expect(handoffAt).toBeGreaterThan(destroyAt);
  });
  it('destroy releases the bgmGate suspend hold (radio BGM restores)', () => {
    const destroy = khidki.slice(khidki.indexOf('function destroy()'));
    expect(destroy.slice(0, 900)).toContain('bgmGate.releaseSuspend(suspendReason);');
  });
  it('main keeps the handle so closeActiveOverlays destroys + un-ducks once', () => {
    const open = main.slice(main.indexOf('function openKhidkiWindow'));
    const handler = open.slice(open.indexOf('onOpenAkshara:'), open.indexOf('onAwardXp:'));
    expect(handler).toContain("openAksharaLab(word, lang, 'decoder');");
    expect(handler).not.toContain('activeKhidki = null;');
    const overlays = main.slice(main.indexOf('function closeActiveOverlays'));
    const khidkiBranch = overlays.slice(overlays.indexOf('if (activeKhidki)'));
    expect(khidkiBranch.slice(0, 220)).toContain('handle.destroy();');
    expect(khidkiBranch.slice(0, 220)).toContain('trainRadio?.duck(false);');
  });
});

describe('voices-off has no bypass', () => {
  it('Rhyme Clash Play Reply/chorus gate before constructing audio', () => {
    const play = rhyme.slice(rhyme.indexOf('const playUrlOrSpeak'));
    const gateAt = play.indexOf('if (opts.voicesEnabled && !opts.voicesEnabled()) return;');
    const audioAt = play.indexOf('new Audio(url)');
    expect(gateAt).toBeGreaterThan(-1);
    expect(audioAt).toBeGreaterThan(gateAt);
    // Play Reply routes through the gated helper, not its own player.
    const reply = rhyme.slice(rhyme.indexOf('[data-rc-play-reply]'));
    expect(reply.slice(0, 320)).toContain('playUrlOrSpeak(');
  });
  it('main wires the live voicesOn check into Rhyme Clash', () => {
    const open = main.slice(main.indexOf('function openRhymeClash'));
    expect(open.slice(0, 6000)).toContain('voicesEnabled: () => voicesOn && !bgmGate.isMasterMuted,');
  });
  it('Coach Drama checks voices mute per line before panned playback', () => {
    const drama = voiceLab.slice(voiceLab.indexOf('export async function playCoachDrama'));
    expect(drama).toContain(
      'if (res.audioUrl && (!opts.voicesEnabled || opts.voicesEnabled())) {',
    );
  });
  it('main wires voicesOn into drama and skips synthesis while muted', () => {
    const toggle = main.slice(main.indexOf('function toggleCoachDrama'));
    const body = toggle.slice(0, 1400);
    expect(body).toContain('voicesEnabled: () => voicesOn && !bgmGate.isMasterMuted,');
    expect(body).toContain('if (!voicesOn || bgmGate.isMasterMuted) return {};');
  });
  it('drama does not double-play: audition returns URL without playing it', () => {
    const toggle = main.slice(main.indexOf('function toggleCoachDrama'));
    expect(toggle.slice(0, 1400)).toContain('play: false,');
    const audition = main.slice(main.indexOf('async function auditionVoiceLine'));
    expect(audition.slice(0, 1600)).toContain(
      'if (j.audioUrl && input.play !== false) playAudio(j.audioUrl, 1);',
    );
  });
});

describe('status bar settles truthful after key save', () => {
  it('refresh never drops a call while one is in flight', () => {
    expect(hud).not.toContain('if (checking) return;');
    expect(hud).not.toContain('let checking');
  });
  it('refresh is seq-guarded like the main pill (latest wins)', () => {
    const refresh = hud.slice(hud.indexOf('const refresh = async'));
    const body = refresh.slice(0, 2400);
    expect(body).toContain('const seq = ++refreshSeq;');
    // Both the success and error paths refuse to write when superseded.
    expect((body.match(/if \(seq !== refreshSeq\) return;/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(body).toContain('sarvamAuthHeaders()');
  });
});

describe('film auto-advances even if remix audio fails', () => {
  it('virtualTime reaching duration exits gracefully from tick', () => {
    const tick = cutscene.slice(cutscene.indexOf('function tick(now: number)'));
    const body = tick.slice(0, 1600);
    const endAt = body.indexOf('if (virtualTime >= duration) {');
    expect(endAt).toBeGreaterThan(-1);
    expect(body.slice(endAt, endAt + 200)).toContain('exitGracefully();');
  });
  it('real audio end still exits via onEnded', () => {
    const onEnded = cutscene.slice(cutscene.indexOf('const onEnded'));
    expect(onEnded.slice(0, 400)).toContain('exitGracefully();');
  });
});
