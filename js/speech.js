// Module phát âm bằng Web Speech API (fi-FI). Tự ẩn tính năng nếu thiết bị không hỗ trợ.

const LANG = 'fi-FI';

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

import { currentTts } from './i18n.js';

// 'vi' nghĩa là "ngôn ngữ của người học" (mặc định tiếng Việt, đổi theo ngôn ngữ giao diện).
const langCode = (lang) => (lang === 'fi' ? 'fi-FI' : currentTts());

/** Điểm chất lượng giọng: ưu tiên giọng mạng/neural/enhanced, tránh giọng tổng hợp thô (espeak, compact). */
export function voiceScore(v) {
  const n = `${v.name} ${v.voiceURI || ''}`.toLowerCase();
  let sc = 0;
  if (/natural|neural|online|premium|enhanced|wavenet|studio/.test(n)) sc += 6;
  if (/google|microsoft|apple|siri/.test(n)) sc += 3;
  if (v.localService === false) sc += 2;
  if (/espeak|compact|festival|mbrola/.test(n)) sc -= 8;
  return sc;
}

function findVoice(prefix) {
  if (!isSpeechSupported()) return null;
  const voices = (window.speechSynthesis.getVoices() || []).filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(prefix));
  if (!voices.length) return null;
  return voices.reduce((best, v) => (voiceScore(v) > voiceScore(best) ? v : best), voices[0]);
}

// Tốc độ đọc theo ngôn ngữ (có thể đổi bằng setSpeechRates). Tiếng Việt từ đơn nghe khó nên mặc định chậm hơn.
const rates = { fi: 0.85, vi: 0.75 };
export function setSpeechRates(r) {
  if (r && Number.isFinite(r.fi)) rates.fi = r.fi;
  if (r && Number.isFinite(r.vi)) rates.vi = r.vi;
}
function findFinnishVoice() {
  return findVoice('fi');
}

/** true nếu thiết bị có giọng tiếng Phần Lan (danh sách giọng có thể nạp muộn). */
export function hasFinnishVoice() {
  return findFinnishVoice() !== null;
}

function makeUtterance(text, lang) {
  const utter = new window.SpeechSynthesisUtterance(text);
  utter.lang = langCode(lang) || LANG;
  utter.rate = rates[lang] || 0.85;
  const voice = findVoice(langCode(lang).slice(0, 2).toLowerCase());
  if (voice) utter.voice = voice;
  return utter;
}

/** Đọc một đoạn văn bản (mặc định tiếng Phần Lan; lang = 'fi' hoặc 'vi'). Trả về true nếu đã gửi yêu cầu phát. */
export function speak(text, lang = 'fi') {
  return speakSeq([{ text, lang }]);
}

/** Đọc lần lượt nhiều đoạn, mỗi đoạn một giọng: speakSeq([{text:'vesi',lang:'fi'},{text:'nước',lang:'vi'}]). */
export function speakSeq(parts) {
  const list = parts.filter((p) => p && p.text);
  if (!isSpeechSupported() || !list.length) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  for (const p of list) synth.speak(makeUtterance(p.text, p.lang));
  return true;
}

/** Đọc một đoạn và chờ đọc xong (có thời gian chờ tối đa, vì một số trình duyệt không bắn sự kiện kết thúc). */
export function speakAsync(text, lang = 'fi') {
  return new Promise((resolve) => {
    if (!isSpeechSupported() || !text) return resolve(false);
    const utter = makeUtterance(text, lang);
    let done = false;
    const end = (ok) => { if (!done) { done = true; clearTimeout(t); resolve(ok); } };
    const t = setTimeout(() => end(false), 2500 + text.length * 350);
    utter.onend = () => end(true);
    utter.onerror = () => end(false);
    window.speechSynthesis.speak(utter);
  });
}

/** Dừng mọi giọng đang đọc. */
export function stopSpeaking() {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

// Một số trình duyệt nạp giọng bất đồng bộ; gọi sớm để danh sách sẵn sàng khi người dùng bấm.
if (isSpeechSupported()) window.speechSynthesis.getVoices();
