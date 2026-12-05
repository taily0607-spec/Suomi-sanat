// Module phát âm bằng Web Speech API (fi-FI). Tự ẩn tính năng nếu thiết bị không hỗ trợ.

const LANG = 'fi-FI';

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function findFinnishVoice() {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('fi')) || null;
}

/** true nếu thiết bị có giọng tiếng Phần Lan (danh sách giọng có thể nạp muộn). */
export function hasFinnishVoice() {
  return findFinnishVoice() !== null;
}

/** Đọc một đoạn văn bản tiếng Phần Lan. Trả về true nếu đã gửi yêu cầu phát. */
export function speak(text) {
  if (!isSpeechSupported() || !text) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new window.SpeechSynthesisUtterance(text);
  utter.lang = LANG;
  utter.rate = 0.9;
  const voice = findFinnishVoice();
  if (voice) utter.voice = voice;
  synth.speak(utter);
  return true;
}

// Một số trình duyệt nạp giọng bất đồng bộ; gọi sớm để danh sách sẵn sàng khi người dùng bấm.
if (isSpeechSupported()) window.speechSynthesis.getVoices();
