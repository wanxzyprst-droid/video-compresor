const $ = (s) => document.querySelector(s);
const fileInput = $('#video-file');
const start = $('#start');
const status = $('#status');
let selectedFile = null;
let outputBlob = null;
let busy = false;
let mediabunnyPromise = null;

const hasWebCodecs = typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined';
$('#web-status').textContent = hasWebCodecs ? 'AVAILABLE' : 'NOT SUPPORTED';

function fmt(bytes) {
  return bytes < 1048576 ? (bytes / 1024).toFixed(0) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';
}
function progress(value, label) {
  $('#progress-wrap').classList.remove('hidden');
  $('#progress-bar').style.width = Math.max(0, Math.min(100, value * 100)) + '%';
  $('#progress-label').textContent = label || Math.round(value * 100) + '%';
}
function even(n) { return Math.max(2, Math.round(n / 2) * 2); }

fileInput.addEventListener('change', () => {
  selectedFile = fileInput.files?.[0] || null;
  outputBlob = null;
  $('#result').classList.add('hidden');
  $('#progress-wrap').classList.add('hidden');
  if (!selectedFile) return;
  const fileForMetadata = selectedFile;
  const url = URL.createObjectURL(fileForMetadata);
  const video = document.createElement('video');
  video.preload = 'metadata'; video.muted = true; video.playsInline = true; video.src = url;
  video.onloadedmetadata = () => {
    if (selectedFile !== fileForMetadata) { URL.revokeObjectURL(url); return; }
    $('#file-info').classList.remove('hidden');
    $('#file-info').textContent = `${fileForMetadata.name} · ${fmt(fileForMetadata.size)} · ${video.videoWidth}×${video.videoHeight} · ${Number(video.duration).toFixed(1)} detik`;
    URL.revokeObjectURL(url);
    start.disabled = !hasWebCodecs;
    status.textContent = hasWebCodecs ? 'File siap. Tekan Compress video untuk mulai.' : 'WebCodecs tidak tersedia di browser ini. Gunakan Safari/iOS terbaru.';
  };
  video.onerror = () => { status.textContent = 'Browser tidak dapat membaca metadata video ini.'; URL.revokeObjectURL(url); };
});

async function loadEngine() {
  if (!mediabunnyPromise) {
    mediabunnyPromise = import('https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm');
  }
  return mediabunnyPromise;
}

$('#save-result').addEventListener('click', async () => {
  if (!outputBlob) return;
  const name = (selectedFile?.name || 'video').replace(/\.(mov|mp4)$/i, '') + '_WANXZYY_1080p60.mp4';
  const file = new File([outputBlob], name, { type: 'video/mp4' });
  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'WANXZYY Video Compressor' });
    } else {
      const url = URL.createObjectURL(outputBlob);
      const a = document.createElement('a'); a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch (e) {
    if (e?.name !== 'AbortError') status.textContent = 'Gagal membuka menu simpan: ' + e.message;
  }
});

start.addEventListener('click', async () => {
  if (!selectedFile || busy || !hasWebCodecs) return;
  busy = true; start.disabled = true; start.textContent = 'Processing…';
  outputBlob = null; $('#result').classList.add('hidden');
  progress(0, 'Memuat encoder…');
  status.textContent = 'Memproses di iPhone. Jangan tutup tab atau kunci layar sampai selesai.';
  try {
    const { Input, BlobSource, Output, Mp4OutputFormat, BufferTarget, Conversion, Quality, ALL_FORMATS } = await loadEngine();
    progress(0.03, 'Membaca file…');
    const input = new Input({ source: new BlobSource(selectedFile), formats: ALL_FORMATS });
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });

    const conversion = await Conversion.init({
      input,
      output,
      video: async (track) => {
        const sourceW = await track.getDisplayWidth();
        const sourceH = await track.getDisplayHeight();
        const portrait = sourceH >= sourceW;
        const maxW = portrait ? 1080 : 1920;
        const maxH = portrait ? 1920 : 1080;
        const scale = Math.min(1, maxW / sourceW, maxH / sourceH);
        return {
          width: even(sourceW * scale),
          height: even(sourceH * scale),
          fit: 'contain',
          frameRate: 60,
          codec: 'avc',
          quality: new Quality({ bitrate: 17_000_000 }),
          hardwareAcceleration: 'prefer-hardware',
          forceTranscode: true
        };
      }
    });

    if (!conversion.isValid) {
      const why = conversion.discardedTracks.map(t => t.reason).filter(Boolean).join('; ');
      throw new Error('Konversi tidak didukung' + (why ? ': ' + why : '.'));
    }
    conversion.onProgress = p => progress(0.05 + p * 0.9, 'Encoding H.264 · ' + Math.round(p * 100) + '%');
    await conversion.execute();
    progress(0.97, 'Menyelesaikan MP4…');
    const buffer = target.buffer;
    if (!buffer?.byteLength) throw new Error('Hasil MP4 kosong.');
    outputBlob = new Blob([buffer], { type: 'video/mp4' });
    $('#result-name').textContent = selectedFile.name.replace(/\.(mov|mp4)$/i, '') + '_WANXZYY_1080p60.mp4';
    $('#result-info').textContent = fmt(selectedFile.size) + ' → ' + fmt(outputBlob.size);
    $('#result').classList.remove('hidden');
    progress(1, 'Selesai 100%');
    status.textContent = 'Encoding selesai. Simpan MP4 ke aplikasi File.';
    start.textContent = 'Compress again';
  } catch (e) {
    console.error(e);
    status.textContent = 'Gagal: ' + (e?.message || String(e)) + ' Coba file MP4/MOV lain atau pastikan Safari terbaru.';
    $('#progress-wrap').classList.add('hidden');
    start.textContent = 'Try again';
  } finally {
    busy = false;
    start.disabled = !selectedFile || !hasWebCodecs;
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
