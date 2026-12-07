
import {
  useEffect,
  useRef,
  useState
} from 'react';

import {
  Mic,
  PhoneOff,
  AudioLines,
  Sparkles,
  Loader2
} from 'lucide-react';

import type {
  WeatherData
} from '@/types/weather';

type Phase =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'error';

type LiveSession = {
  closed: boolean;
  socket: WebSocket | null;
  context: AudioContext | null;
  stream: MediaStream | null;
  processor: AudioWorkletNode | null;
  input: MediaStreamAudioSourceNode | null;
  mute: GainNode | null;
  sources: Set<AudioBufferSourceNode>;
  nextTime: number;
  ready: boolean;
  fallback: boolean;
  turnComplete: boolean;
  controller: AbortController;
  timer: number | null;
};

const styles = `
.cosmo-live-panel {
  position: relative;
  overflow: hidden;
  padding: 30px;
  border-radius: 25px;
  color: #f8fafc;
  border: 1px solid rgba(103,232,249,.17);
  background:
    radial-gradient(
      ellipse at center,
      rgba(37,99,235,.23),
      transparent 70%
    ),
    linear-gradient(
      145deg,#09182c,#050c19
    );
}

.cosmo-live-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cosmo-live-logo {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 15px;
  color: #67e8f9;
  background: #12314a;
}

.cosmo-live-title {
  flex: 1;
}

.cosmo-live-title h3 {
  font-size: 20px;
  font-weight: 700;
}

.cosmo-live-title p {
  color: #94a3b8;
  font-size: 12px;
}

.cosmo-live-indicator {
  color: #94a3b8;
  font-size: 11px;
}

.cosmo-live-indicator.online {
  color: #6ee7b7;
}

.cosmo-live-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 20px 0;
}

.cosmo-live-orb {
  position: relative;
  width: 270px;
  height: 270px;
  max-width: 100%;
  display: grid;
  place-items: center;
}

.cosmo-live-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(103,232,249,.25);
  pointer-events: none;
}

.cosmo-live-ring.one {
  width: 180px;
  height: 180px;
}

.cosmo-live-ring.two {
  width: 215px;
  height: 215px;
  border-style: dashed;
  animation: cosmoRotate 25s linear infinite;
}

.cosmo-live-ring.three {
  width: 250px;
  height: 250px;
  opacity: .5;
}

.cosmo-live-core {
  z-index: 2;
  width: 145px;
  height: 145px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: white;
  background:
    radial-gradient(
      circle at 30% 20%,
      #cffafe,
      #06b6d4 25%,
      #2563eb 60%,
      #6d28d9
    );
  box-shadow:
    0 0 40px #22d3ee66,
    0 0 90px #2563eb44;
  animation: cosmoPulse 4s ease-in-out infinite;
}

.cosmo-live-orb.listening .cosmo-live-core {
  animation-duration: 1.4s;
}

.cosmo-live-orb.speaking .cosmo-live-core {
  animation-duration: .6s;
}

.cosmo-live-orb.speaking .cosmo-live-ring {
  animation: cosmoWave 1.5s ease-out infinite;
}

.cosmo-live-orb .two {
  animation-delay: .25s;
}

.cosmo-live-orb .three {
  animation-delay: .5s;
}

.cosmo-live-status {
  font-size: 23px;
  font-weight: 650;
}

.cosmo-live-muted {
  color: #94a3b8;
  margin-top: 8px;
  font-size: 12px;
}

.cosmo-live-button {
  margin-top: 24px;
  width: 74px;
  height: 74px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: white;
  cursor: pointer;
  border: 1px solid #ffffff22;
  background:
    linear-gradient(
      135deg,#06b6d4,#2563eb
    );
  box-shadow: 0 0 30px #22d3ee44;
}

.cosmo-live-button.stop {
  background: #dc2626;
  box-shadow: 0 0 25px #ef444444;
}

.cosmo-live-error {
  margin-top: 15px;
  color: #fca5a5;
  background: #ef444411;
  padding: 12px;
  border-radius: 12px;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.cosmo-live-spin {
  animation: cosmoRotate 1s linear infinite;
}

@keyframes cosmoRotate {
  to { transform: rotate(360deg); }
}

@keyframes cosmoPulse {
  0%,100% { transform: scale(1); }
  50% { transform: scale(1.09); }
}

@keyframes cosmoWave {
  0% {
    transform: scale(.9);
    opacity: .7;
  }
  100% {
    transform: scale(1.15);
    opacity: 0;
  }
}

@media(max-width:520px) {
  .cosmo-live-panel { padding: 16px; }
  .cosmo-live-orb {
    transform: scale(.87);
    height: 250px;
  }
}

@media(prefers-reduced-motion:reduce) {
  .cosmo-live-core,
  .cosmo-live-ring,
  .cosmo-live-spin {
    animation: none !important;
  }
}

.cw-reduce-motion .cosmo-live-core,
.cw-reduce-motion .cosmo-live-ring,
.cw-reduce-motion .cosmo-live-spin {
  animation: none !important;
}
`;

// =========================================
// REALTIME 16 kHz PCM MICROPHONE PROCESSOR
// =========================================

const processorCode = `
class CosmoMicProcessor extends AudioWorkletProcessor {

  constructor() {

    super();

    this.phase = 0;
    this.sum = 0;
    this.count = 0;
    this.index = 0;

    // 20 milliseconds of 16 kHz audio.
    this.buffer = new Int16Array(320);

  }

  process(inputs) {

    const input = inputs[0]?.[0];

    if (!input) return true;

    for (let i = 0; i < input.length; i++) {

      this.sum += input[i];
      this.count++;

      this.phase += 16000;

      if (this.phase >= sampleRate) {

        this.phase -= sampleRate;

        const sample = Math.max(
          -1,
          Math.min(
            1,
            this.sum / this.count
          )
        );

        this.buffer[this.index++] =
          sample < 0
            ? sample * 32768
            : sample * 32767;

        this.sum = 0;
        this.count = 0;

        if (this.index === 320) {

          const frame = this.buffer.buffer;

          this.port.postMessage(
            frame,
            [frame]
          );

          this.buffer = new Int16Array(320);
          this.index = 0;

        }
      }
    }

    return true;
  }
}

registerProcessor(
  'cosmo-mic',
  CosmoMicProcessor
);
`;

// =========================================
// BASE64 AUDIO
// =========================================

function encodeAudio(buffer: ArrayBuffer) {

  const bytes = new Uint8Array(buffer);

  let binary = '';

  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  return btoa(binary);
}

function weatherContext(data: WeatherData) {

  return {

    city: data.location.name,

    temperature: data.current.temperature,

    feelsLike: data.current.feelsLike,

    humidity: data.current.humidity,

    windSpeed: data.current.windSpeed,

    cloudCover: data.current.cloudCover,

    condition: data.current.weatherDescription,

    uvIndex: data.current.uvIndex,

    time: data.current.time,

    aqi: data.airQuality?.europeanAqi,

    today: {
      high: data.daily.temperature2mMax[0],
      low: data.daily.temperature2mMin[0],
      rainProbability:
        data.daily.precipitationProbabilityMax[0],
      sunrise: data.daily.sunrise[0],
      sunset: data.daily.sunset[0]
    },

    tomorrow: {
      high: data.daily.temperature2mMax[1],
      low: data.daily.temperature2mMin[1],
      rainProbability:
        data.daily.precipitationProbabilityMax[1]
    }

  };
}

// =========================================
// MAIN COMPONENT
// =========================================

export default function CosmoVoiceAssistant({
  data
}: {
  data: WeatherData
}) {

  const [phase, setPhase] =
    useState<Phase>('idle');

  const [connected, setConnected] =
    useState(false);

  const [model, setModel] =
    useState('');

  const [error, setError] =
    useState('');

  const sessionRef =
    useRef<LiveSession | null>(null);

  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {

    return () => {

      const session = sessionRef.current;

      sessionRef.current = null;

      if (session) {
        closeSession(session);
      }

    };

  }, []);

  function active(session: LiveSession) {

    return (
      !session.closed &&
      sessionRef.current === session
    );
  }

  // =======================================
  // STOP ALL OLD AUDIO IMMEDIATELY
  // =======================================

  function stopAudio(session: LiveSession) {

    for (const source of session.sources) {

      source.onended = null;

      try {
        source.stop();
      } catch {}

      source.disconnect();

    }

    session.sources.clear();

    session.nextTime = 0;
    session.turnComplete = true;

  }

  // =======================================
  // CLOSE SESSION
  // =======================================

  function closeSession(session: LiveSession) {

    if (session.closed) return;

    session.closed = true;
    session.ready = false;

    session.controller.abort();

    if (session.timer !== null) {
      clearTimeout(session.timer);
    }

    stopAudio(session);

    if (session.socket) {

      session.socket.onmessage = null;
      session.socket.onopen = null;
      session.socket.onclose = null;
      session.socket.onerror = null;

      try {
        session.socket.close();
      } catch {}

    }

    if (session.processor) {
      session.processor.port.onmessage = null;
      session.processor.disconnect();
    }

    session.input?.disconnect();

    session.mute?.disconnect();

    session.stream?.getTracks().forEach(
      track => track.stop()
    );

    if (
      session.context &&
      session.context.state !== 'closed'
    ) {

      void session.context.close()
        .catch(() => {});

    }
  }

  function disconnect() {

    const session = sessionRef.current;

    sessionRef.current = null;

    if (session) {
      closeSession(session);
    }

    setConnected(false);
    setPhase('idle');
    setError('');
    setModel('');

  }

  function fail(
    session: LiveSession,
    message: string
  ) {

    if (!active(session)) return;

    sessionRef.current = null;

    closeSession(session);

    setConnected(false);
    setPhase('error');
    setError(message);
    setModel('');

  }

  // =======================================
  // NATIVE AI AUDIO PLAYBACK
  // =======================================

  function playAudio(
    session: LiveSession,
    base64: string,
    rate: number
  ) {

    if (!active(session)) return;

    const context = session.context;

    if (!context) return;

    const raw = atob(base64);

    const bytes = new Uint8Array(raw.length);

    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }

    const samples = Math.floor(
      bytes.length / 2
    );

    if (!samples) return;

    const buffer = context.createBuffer(
      1,
      samples,
      rate
    );

    const view = new DataView(bytes.buffer);

    const channel = buffer.getChannelData(0);

    for (let i = 0; i < samples; i++) {

      channel[i] =
        view.getInt16(i * 2, true) / 32768;

    }

    const source =
      context.createBufferSource();

    source.buffer = buffer;

    source.connect(context.destination);

    // Small playback buffer.
    // Preserve continuous audio scheduling.

    const start =
      session.nextTime > context.currentTime

        ? session.nextTime

        : context.currentTime + 0.04;

    session.nextTime =
      start + buffer.duration;

    session.sources.add(source);

    session.turnComplete = false;

    source.onended = () => {

      session.sources.delete(source);

      source.disconnect();

      if (
        active(session) &&
        session.turnComplete &&
        session.sources.size === 0
      ) {

        setPhase('listening');

      }
    };

    source.start(start);

    setPhase('speaking');

  }

  // =======================================
  // PERSISTENT LIVE WEBSOCKET
  // =======================================

  async function openSocket(
    session: LiveSession,
    fallback = false
  ) {

    if (!active(session)) return;

    session.ready = false;

    session.fallback = fallback;

    setPhase('connecting');

    const response = await fetch(
      '/api/cosmo-ai',
      {

        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({

          fallback,

          weather: weatherContext(
            dataRef.current
          )

        }),

        signal: session.controller.signal

      }
    );

    const result = await response.json();

    if (!active(session)) return;

    if (!response.ok || !result.token) {

      if (
        !fallback &&
        (
          response.status === 429 ||
          response.status === 503
        )
      ) {

        await openSocket(session, true);

        return;

      }

      throw new Error(
        result.error || 'Session unavailable'
      );

    }

    const url = new URL(

      'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.' +
      result.apiVersion +
      '.GenerativeService.BidiGenerateContentConstrained'

    );

    url.searchParams.set(
      'access_token',
      result.token
    );

    const socket = new WebSocket(url);

    socket.binaryType = 'arraybuffer';

    session.socket = socket;

    const currentSocket = () => (
      active(session) &&
      session.socket === socket
    );

    session.timer = window.setTimeout(() => {

      if (
        currentSocket() &&
        !session.ready
      ) {

        fail(
          session,
          'Live connection timeout'
        );

      }

    }, 12000);

    socket.onopen = () => {

      if (!currentSocket()) return;

      socket.send(JSON.stringify({

        setup: result.setup

      }));

    };

    socket.onmessage = event => {

      if (!currentSocket()) return;

      try {

        const raw =
          typeof event.data === 'string'

            ? event.data

            : new TextDecoder().decode(
                event.data
              );

        const message = JSON.parse(raw);

        if (message.error) {

          fail(
            session,
            'Live AI provider error'
          );

          return;

        }

        if (message.setupComplete) {

          if (session.timer !== null) {

            clearTimeout(session.timer);

            session.timer = null;

          }

          session.ready = true;

          setConnected(true);

          setModel(result.model);

          setPhase('listening');

          // Brief opening greeting.

          socket.send(JSON.stringify({

            realtimeInput: {

              text:
                'Greet the user briefly and invite them to speak.'

            }

          }));

        }

        const content =
          message.serverContent;

        if (!content) return;

        // Real Gemini Live interruption.

        if (content.interrupted) {

          stopAudio(session);

          setPhase('listening');

          return;

        }

        for (
          const part of
          content.modelTurn?.parts || []
        ) {

          const audio = part.inlineData;

          if (
            !audio?.data ||
            !audio.mimeType?.startsWith(
              'audio/pcm'
            )
          ) continue;

          const rate = Number(

            audio.mimeType.match(
              /rate=(\\d+)/i
            )?.[1]?.replace(/\\/g, '')

          ) || 24000;

          playAudio(
            session,
            audio.data,
            rate
          );

        }

        if (content.turnComplete) {

          session.turnComplete = true;

          if (session.sources.size === 0) {
            setPhase('listening');
          }

        }

      } catch {

        fail(
          session,
          'Invalid live audio response'
        );

      }
    };

    socket.onerror = () => {
      // Close event handles recovery.
    };

    socket.onclose = event => {

      if (!currentSocket()) return;

      session.ready = false;

      if (session.timer !== null) {

        clearTimeout(session.timer);

        session.timer = null;

      }

      stopAudio(session);

      const reason = event.reason || '';

      const denied =
        /permission|unauthorized|forbidden|safety|invalid.api.key|age.restriction/i
          .test(reason);

      const retryable =
        [1011, 1012, 1013].includes(event.code) ||
        /quota|resource.exhausted|rate.limit/i
          .test(reason);

      if (
        !session.fallback &&
        !denied &&
        retryable
      ) {

        void openSocket(
          session,
          true
        ).catch(() => {

          fail(
            session,
            'Backup AI unavailable'
          );

        });

        return;

      }

      fail(
        session,
        `Live session ended (${event.code}). Reconnect.`
      );

    };
  }

  // =======================================
  // DIRECT MICROPHONE STREAMING
  // =======================================

  async function connect() {

    if (sessionRef.current) return;

    const session: LiveSession = {

      closed: false,

      socket: null,

      context: null,

      stream: null,

      processor: null,

      input: null,

      mute: null,

      sources: new Set(),

      nextTime: 0,

      ready: false,

      fallback: false,

      turnComplete: true,

      controller: new AbortController(),

      timer: null

    };

    sessionRef.current = session;

    setConnected(true);
    setError('');
    setModel('');
    setPhase('connecting');

    try {

      const context = new AudioContext({

        latencyHint: 'interactive'

      });

      session.context = context;

      await context.resume();

      if (!active(session)) return;

      if (!context.audioWorklet) {

        throw new Error(
          'AudioWorklet unsupported'
        );

      }

      const stream =
        await navigator.mediaDevices.getUserMedia({

          audio: {

            channelCount: 1,

            echoCancellation: true,

            noiseSuppression: true,

            autoGainControl: true

          }

        });

      if (!active(session)) {

        stream.getTracks().forEach(
          track => track.stop()
        );

        return;

      }

      session.stream = stream;

      const blob = new Blob(
        [processorCode],
        { type: 'application/javascript' }
      );

      const workletURL =
        URL.createObjectURL(blob);

      try {

        await context.audioWorklet.addModule(
          workletURL
        );

      } finally {

        URL.revokeObjectURL(workletURL);

      }

      if (!active(session)) return;

      const processor =
        new AudioWorkletNode(
          context,
          'cosmo-mic'
        );

      session.processor = processor;

      const input =
        context.createMediaStreamSource(
          stream
        );

      session.input = input;

      const mute = context.createGain();

      mute.gain.value = 0;

      session.mute = mute;

      input.connect(processor);

      processor.connect(mute);

      mute.connect(context.destination);

      processor.port.onmessage = event => {

        if (
          !active(session) ||
          !session.ready
        ) return;

        const socket = session.socket;

        if (
          !socket ||
          socket.readyState !== WebSocket.OPEN
        ) return;

        if (socket.bufferedAmount > 65536) {

          fail(
            session,
            'Audio network is too slow'
          );

          return;

        }

        socket.send(JSON.stringify({

          realtimeInput: {

            audio: {

              mimeType:
                'audio/pcm;rate=16000',

              data: encodeAudio(event.data)

            }

          }

        }));

      };

      await openSocket(session);

    } catch (err) {

      fail(

        session,

        err instanceof Error

          ? err.message

          : 'Microphone connection failed'

      );

    }
  }

  const labels: Record<Phase, string> = {

    idle: 'Ready to Connect',

    connecting: 'Connecting...',

    listening: 'Listening...',

    speaking: 'Speaking...',

    error: 'Connection Interrupted'

  };

  return (

    <section
      id="cosmo-ai"
      className="cw-section"
    >

      <style>{styles}</style>

      <div className="cw-section-heading">

        <div className="cw-section-icon">

          <Sparkles size={24} />

        </div>

        <div>

          <h2>Cosmo AI Live</h2>

          <p>Natural Voice Intelligence</p>

        </div>

      </div>

      <div className="cosmo-live-panel">

        <div className="cosmo-live-header">

          <div className="cosmo-live-logo">

            <AudioLines size={25} />

          </div>

          <div className="cosmo-live-title">

            <h3>Cosmo AI</h3>

            <p>
              {model || 'Realtime Intelligence'}
            </p>

          </div>

          <span
            className={`cosmo-live-indicator ${
              connected && model
                ? 'online'
                : ''
            }`}
          >

            ● {
              connected && model
                ? 'Live'
                : connected
                  ? 'Connecting'
                  : 'Standby'
            }

          </span>

        </div>

        <div className="cosmo-live-center">

          <div
            className={`cosmo-live-orb ${phase}`}
          >

            <div className="cosmo-live-ring one" />

            <div className="cosmo-live-ring two" />

            <div className="cosmo-live-ring three" />

            <div className="cosmo-live-core">

              {
                phase === 'connecting'

                  ? <Loader2
                      size={58}
                      className="cosmo-live-spin"
                    />

                  : <AudioLines size={65} />
              }

            </div>

          </div>

          <h3
            className="cosmo-live-status"
            aria-live="polite"
          >

            {labels[phase]}

          </h3>

          <p className="cosmo-live-muted">

            Speak naturally in your language.

          </p>

          <button

            type="button"

            className={`cosmo-live-button ${
              connected ? 'stop' : ''
            }`}

            onClick={
              connected
                ? disconnect
                : () => void connect()
            }

            aria-label={
              connected
                ? 'Disconnect'
                : 'Connect'
            }

          >

            {
              connected

                ? <PhoneOff size={30} />

                : <Mic size={30} />
            }

          </button>

          <p className="cosmo-live-muted">

            {connected ? 'Disconnect' : 'Connect'}

          </p>

          {error && (

            <div
              className="cosmo-live-error"
              role="alert"
            >

              {error}

            </div>

          )}

          <p className="cosmo-live-muted">

            Microphone audio and weather context
            are sent to the AI provider during
            the live session. Disconnect to stop.

          </p>

        </div>

      </div>

    </section>

  );
}
