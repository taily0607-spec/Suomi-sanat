// Module phát âm bằng Web Speech API (fi-FI). Tự ẩn tính năng nếu thiết bị không hỗ trợ.

const LANG = 'fi-FI';

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

const LANGS = { fi: 'fi-FI', vi: 'vi-VN' };

function findVoice(prefix) {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(prefix)) || null;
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
  utter.lang = LANGS[lang] || LANG;
  utter.rate = 0.9;
  const voice = findVoice(lang);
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
