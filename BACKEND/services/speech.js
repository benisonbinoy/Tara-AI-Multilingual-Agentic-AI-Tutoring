const speech = require('@google-cloud/speech');
const textToSpeech = require('@google-cloud/text-to-speech');

let sttClient = null;
let ttsClient = null;

function getSTTClient() {
  if (!sttClient) sttClient = new speech.SpeechClient();
  return sttClient;
}

function getTTSClient() {
  if (!ttsClient) ttsClient = new textToSpeech.TextToSpeechClient();
  return ttsClient;
}

// Map common mimetypes to Google STT encodings
function detectEncoding(mime) {
  if (!mime) return undefined;
  const m = mime.toLowerCase();
  if (m.includes('wav')) return 'LINEAR16';
  if (m.includes('webm')) return 'WEBM_OPUS';
  if (m.includes('ogg')) return 'OGG_OPUS';
  if (m.includes('mp3')) return 'MP3';
  return undefined;
}

async function transcribeWithGoogle(buffer, options = {}) {
  const client = getSTTClient();
  const { languageCode = 'en-IN', mimeType } = options;

  const audio = { content: buffer.toString('base64') };

  // sampleRateHertz can be omitted for WAV with headers; STT detects it
  const config = {
    languageCode,
    encoding: detectEncoding(mimeType),
    enableAutomaticPunctuation: true,
    model: 'latest_long' // robust general model
  };

  const request = { audio, config };

  const [response] = await client.recognize(request);
  const transcript = (response.results || [])
    .map(r => (r.alternatives && r.alternatives[0] && r.alternatives[0].transcript) || '')
    .filter(Boolean)
    .join('\n');
  return transcript;
}

async function synthesizeWithGoogle(text, options = {}) {
  const client = getTTSClient();
  const {
    languageCode = 'en-IN',
    voiceName = 'en-IN-Neural2-A',
    ssmlGender = 'FEMALE',
    speakingRate = 1.0,
    pitch = 0.0
  } = options;

  const request = {
    input: { text },
    voice: {
      languageCode,
      name: voiceName,
      ssmlGender
    },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate,
      pitch
    }
  };

  const [response] = await client.synthesizeSpeech(request);
  return Buffer.from(response.audioContent, 'base64');
}

module.exports = { transcribeWithGoogle, synthesizeWithGoogle };

