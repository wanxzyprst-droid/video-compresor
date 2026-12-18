const $ = s => document.querySelector(s);
const fileInput = $('#video-file'), start = $('#start'), status = $('#status');
let selectedEngine = 'auto', selectedFile = null;

const hasWebCodecs = typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined';
$('#web-status').textContent = hasWebCodecs ? 'AVAILABLE' : 'NOT SUPPORTED';

document.querySelectorAll('.engine').forEach(card => {
  card.addEventListener('click', () => {
    const radio = card.querySelector('input');
    if (radio.disabled) return;
    selectedEngine = radio.value;
    document.querySelectorAll('.engine').forEach(x => x.classList.remove('selected'));
    card.classList.add('selected');
    radio.checked = true;
    $('#engine-note').textContent = selectedEngine === 'webcodecs'
      ? (hasWebCodecs ? 'WebCodecs API detected. Encoder configuration still needs a real-device capability test.' : 'This browser does not expose the required WebCodecs APIs.')
      : 'Automatic will use WebCodecs when available. AVFoundation requires the native iOS wrapper.';
    updateButton();
  });
});

fileInput.addEventListener('change', () => {
  selectedFile = fileInput.files?.[0] || null;
  if (!selectedFile) return;
  const url = URL.createObjectURL(selectedFile);
  const video = document.createElement('video');
  video.preload = 'metadata'; video.src = url;
  video.onloadedmetadata = () => {
    const size = (selectedFile.size / 1048576).toFixed(1);
    $('#file-info').classList.remove('hidden');
    $('#file-info').textContent = `${selectedFile.name} · ${size} MB · ${video.videoWidth}×${video.videoHeight} · ${Number(video.duration).toFixed(1)} detik`;
    URL.revokeObjectURL(url);
    updateButton();
  };
  video.onerror = () => { status.textContent = 'Tidak bisa membaca metadata video ini.'; URL.revokeObjectURL(url); };
});
function updateButton(){ start.disabled = !selectedFile; }
start.addEventListener('click', async () => {
  if (!selectedFile) return;
  if (selectedEngine === 'avfoundation') return;
  if (selectedEngine === 'webcodecs' && !hasWebCodecs) {
    status.textContent = 'WebCodecs tidak tersedia di browser ini. Tidak ada fallback WASM.';
    return;
  }
  // Deliberately do not claim conversion: a proper MP4 demuxer/muxer is required.
  status.textContent = 'Engine check selesai. Proses ekspor belum diaktifkan: build ini masih berupa UI dan pemeriksaan kompatibilitas. MP4 demux/mux belum dipasang, jadi file asli tidak akan diubah.';
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
