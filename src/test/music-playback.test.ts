import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const html = readFileSync("src/site/gia-dien.html", "utf8");
const music = html.slice(html.indexOf("const synth = toggleMusicPlay;"), html.indexOf("\nfunction useTrack(t)"));
const switchTrack = html.slice(html.indexOf("const kdgSwitchTrack ="), html.indexOf("\nwindow.kdgSys ="));

function exercise(actions: string) {
  const result: unknown = runInNewContext(`
    const messages = [], handlers = {}, timers = [];
    let frame = null;
    const contentWindow = { postMessage: (s) => messages.push(JSON.parse(s)) };
    const classList = { toggle() {} };
    const status = { textContent: '', classList, setAttribute() {} };
    const box = { classList, setAttribute() {}, querySelector: () => frame, remove: () => { frame = null; } };
    const $ = (id) => id === 'ytBox' ? (frame ? box : null) : status;
    const document = {
      body: { classList, insertAdjacentHTML() { frame = { contentWindow }; } },
      querySelectorAll: () => [], addEventListener() {}
    };
    const window = { addEventListener: (name, fn) => { handlers[name] = fn; } };
    const location = { origin: 'https://example.test' };
    class Audio { pause() { this.onpause?.(); } }
    const setTimeout = (fn) => { timers.push(fn); return timers.length; };
    const setInterval = () => 1, clearTimeout = () => {}, clearInterval = () => {};
    const toast = () => {};
    let isPlayingMusic = false, melodyTimer = null;
    let toggleMusicPlay = () => {};
    const db = { track: { title: 'Gia khúc', url: 'https://youtu.be/abcdefghijk' } };
    ${music}
    ${switchTrack}
    const receive = (info, event = 'onStateChange') => handlers.message({
      origin: 'https://www.youtube.com', source: contentWindow,
      data: JSON.stringify({ event, info })
    });
    ${actions}
  `);
  if (typeof result !== "string") throw new Error("Kết quả kiểm tra nhạc không hợp lệ");
  return result;
}

describe("Gia khúc tự phát", () => {
  it("tự mở nhạc và đặt âm lượng 100% khi sẵn sàng", () => {
    expect(exercise(`
      startMusic(); receive(null, 'onReady'); receive(1);
      JSON.stringify([isPlayingMusic, bgm.volume, messages.some(m => m.func === 'setVolume' && m.args[0] === 100), messages.some(m => m.func === 'unMute')]);
    `)).toBe("[true,1,true,true]");
  });

  it("thanh tiến độ tua đến đúng thời điểm và không tự bỏ tạm dừng", () => {
    expect(exercise(`
      startMusic(); receive(1); pauseMusic(); messages.length = 0;
      receive({ duration: 200, currentTime: 20 }, 'infoDelivery'); seekMusic('25');
      JSON.stringify([musicPosition, musicPaused, messages.filter(m => m.func === 'seekTo').map(m => m.args), messages.some(m => m.func === 'playVideo')]);
    `)).toBe('[50,true,[[50,true]],false]');
  });

  it("đổi bài đưa thanh tiến độ về đầu", () => {
    expect(exercise(`
      musicDuration = 200; musicPosition = 80;
      kdgSwitchTrack({ title: 'Bài mới', url: 'https://youtu.be/lmnopqrstuv' }, true);
      JSON.stringify([musicDuration, musicPosition]);
    `)).toBe('[0,0]');
  });

  it("hai nút chuyển bài đi vòng trong danh sách nhạc", () => {
    const step = html.slice(html.indexOf('  function stepTrack(direction)'), html.indexOf('  function renderPlaylistBox()'));
    const result: unknown = runInNewContext(`
      const state = { music: { url: 'main' }, playlist: [{ url: 'second' }, { url: 'third' }] };
      let current = 'main'; const picked = [];
      const window = { kdgSys: { current: () => current, pick: (t) => { current = t.url; picked.push(current); } } };
      function renderPlaylistBox() {}
      ${step}
      stepTrack(-1); stepTrack(1); stepTrack(1); JSON.stringify(picked);
    `);
    expect(result).toBe('["third","main","second"]');
  });

  it("hết bài thì phát lại", () => {
    expect(exercise(`
      startMusic(); receive(1); messages.length = 0; receive(0);
      JSON.stringify(messages.map(m => m.func));
    `)).toBe('["seekTo","playVideo"]');
  });

  it("tạm dừng cả lúc đang mở nhạc, không tự bật lại sau cập nhật hoặc tín hiệu đến muộn", () => {
    expect(exercise(`
      startMusic(); toggleMusicPlay(); messages.length = 0;
      startMusic(); kdgSwitchTrack({ title: 'Bài mới', url: 'https://youtu.be/lmnopqrstuv' }, false);
      receive(0); receive(1); handlers['kdg:vao']();
      JSON.stringify([musicPaused, isPlayingMusic, messages.some(m => m.func === 'playVideo')]);
    `)).toBe("[true,false,false]");
  });

  it("đổi bài khi đang nghe vẫn tiếp tục phát, bấm phát lại khôi phục sau tạm dừng", () => {
    expect(exercise(`
      startMusic(); receive(1);
      kdgSwitchTrack({ title: 'Bài mới', url: 'https://youtu.be/lmnopqrstuv' }, false);
      receive(1); toggleMusicPlay(); toggleMusicPlay(); receive(1);
      JSON.stringify([musicPaused, isPlayingMusic, db.track.title]);
    `)).toBe('[false,true,"Bài mới"]');
  });
});
