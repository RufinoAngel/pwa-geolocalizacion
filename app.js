/* ==========================
   UBICACIÓN + MAPA
   ========================== */
const btnUbicar = document.getElementById('btn-ubicar');
const coordenadas = document.getElementById('coordenadas');
const precision = document.getElementById('precision');
const hora = document.getElementById('hora');
const btnCentrar = document.getElementById('btn-centrar');

let map = null;
let marker = null;
let currentPosition = null;

const ERRORES_GEO = {
  1: 'Permiso denegado: habilita la ubicación en el navegador.',
  2: 'Posición no disponible: revisa tu señal GPS o red.',
  3: 'Tiempo de espera agotado: intenta de nuevo.'
};

function mostrarMapa(latitude, longitude) {
  if (!map) {
    map = L.map('mapa').setView([latitude, longitude], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19
    }).addTo(map);
  } else {
    map.setView([latitude, longitude], 16);
  }
  if (marker) marker.remove();
  const currentIcon = L.icon({
    iconUrl: 'gps5.png',
    iconSize: [44, 44],
    iconAnchor: [22, 44],
    popupAnchor: [0, -42]
  });
  marker = L.marker([latitude, longitude], { icon: currentIcon })
    .addTo(map)
    .bindPopup('<strong>Tu ubicación actual</strong>')
    .openPopup();
  btnCentrar.disabled = false;
  setTimeout(() => map.invalidateSize(), 150);
}

btnUbicar.addEventListener('click', () => {
  if (!('geolocation' in navigator)) {
    coordenadas.querySelector('strong').textContent = 'Tu navegador no soporta geolocalización.';
    return;
  }
  coordenadas.querySelector('strong').textContent = 'Obteniendo ubicación...';
  btnUbicar.disabled = true;
  btnUbicar.querySelector('span').textContent = 'Localizando';

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      currentPosition = [latitude, longitude];
      coordenadas.querySelector('strong').textContent =
        `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
      precision.textContent = pos.coords.accuracy
        ? `± ${Math.round(pos.coords.accuracy)} m`
        : 'No disponible';
      hora.textContent = new Intl.DateTimeFormat('es-MX', {
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(pos.timestamp));
      mostrarMapa(latitude, longitude);
      btnUbicar.disabled = false;
      btnUbicar.querySelector('span').textContent = 'Actualizar ubicación';
    },
    (err) => {
      coordenadas.querySelector('strong').textContent =
        ERRORES_GEO[err.code] || ('Error: ' + err.message);
      btnUbicar.disabled = false;
      btnUbicar.querySelector('span').textContent = 'Obtener ubicación';
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

btnCentrar.addEventListener('click', () => {
  if (map && currentPosition) map.setView(currentPosition, 16);
});

/* ==========================
   CÁMARA (MediaDevices API)
   ========================== */
const btnCamara = document.getElementById('btn-camara');
const btnCambiar = document.getElementById('btn-cambiar');
const btnFoto = document.getElementById('btn-foto');
const estadoCamara = document.getElementById('estado-camara');
const visor = document.querySelector('.visor');
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const resultado = document.getElementById('resultado');
const foto = document.getElementById('foto');
const descargar = document.getElementById('descargar');

let stream = null;
let facing = 'environment'; // 'user' = frontal, 'environment' = trasera

function mensajeErrorCamara(err) {
  switch (err.name) {
    case 'NotAllowedError':  return 'Permiso denegado: permite el acceso a la cámara en el navegador.';
    case 'NotFoundError':    return 'No se encontró ninguna cámara en este dispositivo.';
    case 'NotReadableError': return 'La cámara está siendo usada por otra aplicación.';
    case 'OverconstrainedError': return 'La cámara solicitada no está disponible.';
    default: return 'Error de cámara: ' + err.message;
  }
}

async function iniciarCamara() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    estadoCamara.textContent = 'Tu navegador no soporta acceso a la cámara (usa HTTPS o localhost).';
    return;
  }
  detenerStream();
  estadoCamara.textContent = 'Solicitando acceso a la cámara...';

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing },
      audio: false
    });
    video.srcObject = stream;
    visor.classList.add('encendido');
    estadoCamara.classList.add('active');
    btnCamara.querySelector('span').textContent = 'Apagar cámara';
    btnCamara.classList.add('activa');
    btnCambiar.disabled = false;
    btnFoto.disabled = false;
    estadoCamara.textContent = 'Cámara activa (' + (facing === 'user' ? 'frontal' : 'trasera') + ').';
  } catch (err) {
    estadoCamara.textContent = mensajeErrorCamara(err);
    apagarCamara();
  }
}

function detenerStream() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  video.srcObject = null;
}

function apagarCamara() {
  detenerStream();
  visor.classList.remove('encendido');
  estadoCamara.classList.remove('active');
  btnCamara.querySelector('span').textContent = 'Activar cámara';
  btnCamara.classList.remove('activa');
  btnCambiar.disabled = true;
  btnFoto.disabled = true;
}

btnCamara.addEventListener('click', () => {
  if (stream) {
    apagarCamara();
    estadoCamara.textContent = 'Cámara apagada.';
  } else {
    iniciarCamara();
  }
});

btnCambiar.addEventListener('click', () => {
  facing = facing === 'user' ? 'environment' : 'user';
  iniciarCamara();
});

btnFoto.addEventListener('click', () => {
  if (!stream || !video.videoWidth) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

  const url = canvas.toDataURL('image/png');
  foto.src = url;
  descargar.href = url;
  resultado.hidden = false;
  estadoCamara.textContent = 'Foto capturada.';

  if ('vibrate' in navigator) navigator.vibrate(80); // retroalimentación háptica
});

window.addEventListener('pagehide', detenerStream);

/* ==========================
   SERVICE WORKER
   ========================== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(() => console.log('Service Worker registrado'))
      .catch((e) => console.error('Error al registrar SW:', e));
  });
}
