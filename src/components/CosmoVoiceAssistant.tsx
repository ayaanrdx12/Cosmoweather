
/* eslint-disable @typescript-eslint/no-explicit-any */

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
  Languages,
  Loader2,
  AlertCircle
} from 'lucide-react';

import type {
  WeatherData
} from '@/types/weather';

type Language = 'hi-IN' | 'en-IN';

type Phase =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

type Turn = {
  controller: AbortController;
  sources: Set<AudioBufferSourceNode>;
  nextTime: number;
  done: boolean;
  received: boolean;
};

const styles = `
.cv-panel {
  position: relative;
  overflow: hidden;
  padding: 28px;
  border-radius: 26px;
  color: #f8fafc;
  border: 1px solid rgba(103,232,249,.16);
  background:
    radial-gradient(
      ellipse at 50% 45%,
      rgba(37,99,235,.22),
      transparent 65%
    ),
    linear-gradient(
      145deg,
      #09182c,
      #050c19
    );
}

.cv-header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.cv-title {
  flex: 1;
}

.cv-title h3 {
  font-size: 21px;
  font-weight: 700;
}

.cv-title p {
  color: #94a3b8;
  font-size: 12px;
}

.cv-logo {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 15px;
  background: #12314a;
  color: #67e8f9;
}

.cv-badge {
  color: #94a3b8;
  font-size: 12px;
}

.cv-badge.online {
  color: #6ee7b7;
}

.cv-language {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 25px;
  color: #67e8f9;
}

.cv-language select {
  padding: 10px 18px;
  border: 1px solid #234057;
  border-radius: 12px;
  background: #0b1b30;
  color: white;
}

.cv-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 24px 0;
}

.cv-orb {
  position: relative;
  width: 280px;
  height: 280px;
  max-width: 100%;
  display: grid;
  place-items: center;
}

.cv-core {
  position: relative;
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
  animation: cvPulse 4s ease-in-out infinite;
}

.cv-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(103,232,249,.25);
  pointer-events: none;
}

.cv-ring.one {
  width: 180px;
  height: 180px;
}

.cv-ring.two {
  width: 215px;
  height: 215px;
  border-style: dashed;
  animation: cvRotate 25s linear infinite;
}

.cv-ring.three {
  width: 250px;
  height: 250px;
  opacity: .5;
}

.cv-orb.listening .cv-core {
  background: radial-gradient(
    circle at 30% 20%,
    #d1fae5,
    #10b981,
    #0891b2,
    #1d4ed8
  );
  animation-duration: 1.2s;
}

.cv-orb.speaking .cv-core {
  animation-duration: .6s;
}

.cv-orb.thinking .cv-core {
  animation-duration: .8s;
}

.cv-orb.speaking .cv-ring,
.cv-orb.listening .cv-ring {
  animation: cvWave 1.7s ease-out infinite;
}

.cv-orb .cv-ring.two {
  animation-delay: .3s;
}

.cv-orb .cv-ring.three {
  animation-delay: .6s;
}

.cv-status {
  font-size: 23px;
  font-weight: 650;
}

.cv-muted {
  color: #94a3b8;
  font-size: 12px;
  margin-top: 8px;
}

.cv-button {
  margin-top: 24px;
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  color: white;
  border: 1px solid #ffffff22;
  background: linear-gradient(
    135deg,#06b6d4,#2563eb
  );
  box-shadow: 0 0 30px #22d3ee33;
  cursor: pointer;
}

.cv-button.stop {
  background: #dc2626;
  box-shadow: 0 0 25px #ef444444;
}

.cv-error {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
  padding: 13px;
  border-radius: 12px;
  color: #fca5a5;
  border: 1px solid #ef444444;
  background: #ef444411;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.cv-footer {
  text-align: center;
  color: #94a3b8;
  font-size: 11px;
  line-height: 1.6;
}

.cv-spin {
  animation: cvRotate 1s linear infinite;
}

@keyframes cvRotate {
  to { transform: rotate(360deg); }
}

@keyframes cvPulse {
  0%,100% { transform: scale(1); }
  50% { transform: scale(1.09); }
}

@keyframes cvWave {
  0% {
    transform: scale(.9);
    opacity: .7;
  }
  100% {
    transform: scale(1.13);
    opacity: 0;
  }
}

@media(max-width:520px) {
  .cv-panel { padding: 16px; }
  .cv-orb {
    transform: scale(.86);
    height: 250px;
  }
}

@media(prefers-reduced-motion:reduce) {
  .cv-core,.cv-ring,.cv-spin {
    animation: none !important;
  }
}

.cw-reduce-motion .cv-core,
.cw-reduce-motion .cv-ring {
  animation: none !important;
}
`;

function weatherContext(data: WeatherData) {
  return {
    city: data.location.name,

    current: {
      temperature: data.current.temperature,
      feelsLike: data.current.feelsLike,
      humidity: data.current.humidity,
      windSpeed: data.current.windSpeed,
      cloudCover: data.current.cloudCover,
      condition: data.current.weatherDescription,
      time: data.current.time
    },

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
    },

    aqi: data.airQuality?.europeanAqi
  };
}

export default function CosmoVoiceAssistant({
  data
}: {
  data: WeatherData
}) {

  const [language, setLanguage] =
    useState<Language>('hi-IN');

  const [phase, setPhase] =
    useState<Phase>('idle');

  const [connected, setConnected] =
    useState(false);

  const [model, setModel] =
    useState('');

  const [error, setError] =
    useState('');

  const dataRef = useRef(data);

  const mountedRef = useRef(false);

  const sessionRef = useRef(0);

  const runningRef = useRef(false);

  const recognitionRef = useRef<any>(null);

  const audioRef =
    useRef<AudioContext | null>(null);

  const turnRef =
    useRef<Turn | null>(null);

  const restartRef =
    useRef<number | null>(null);

  const speechTimerRef =
    useRef<number | null>(null);

  const pendingSpeechRef =
    useRef('');

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      runningRef.current = false;
      sessionRef.current++;
      cleanup();
    };
  }, []);

  function active(session: number) {
    return (
      mountedRef.current &&
      runningRef.current &&
      sessionRef.current === session
    );
  }

  // =====================================
  // INTERRUPT OLD AI RESPONSE
  // =====================================

  function interruptAI() {

    const turn = turnRef.current;

    turnRef.current = null;

    if (!turn) return;

    turn.controller.abort();

    for (const source of turn.sources) {
      source.onended = null;

      try {
        source.stop();
      } catch {}

      try {
        source.disconnect();
      } catch {}
    }

    turn.sources.clear();

  }

  // =====================================
  // COMPLETE SESSION CLEANUP
  // =====================================

  function cleanup() {

    interruptAI();

    if (restartRef.current !== null) {
      clearTimeout(restartRef.current);
      restartRef.current = null;
    }

    if (speechTimerRef.current !== null) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }

    pendingSpeechRef.current = '';

    const recognition =
      recognitionRef.current;

    recognitionRef.current = null;

    if (recognition) {

      recognition.onresult = null;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onstart = null;

      try {
        recognition.abort();
      } catch {}
    }

    const context = audioRef.current;

    audioRef.current = null;

    if (context) {
      void context.close().catch(() => {});
    }
  }

  function disconnect() {

    runningRef.current = false;

    sessionRef.current++;

    cleanup();

    setConnected(false);
    setPhase('idle');
    setError('');
    setModel('');
  }

  function fail(
    message: string,
    session: number
  ) {

    if (!active(session)) return;

    runningRef.current = false;

    sessionRef.current++;

    cleanup();

    setConnected(false);
    setPhase('error');
    setError(message);
  }

  // =====================================
  // LOW-LATENCY NATIVE AUDIO
  // =====================================

  function playAudio(
    turn: Turn,
    base64: string,
    rate: number,
    session: number
  ) {

    if (
      !active(session) ||
      turnRef.current !== turn
    ) return;

    const context = audioRef.current;

    if (!context) {
      throw new Error('Audio unavailable');
    }

    const binary = atob(base64);

    const bytes = new Uint8Array(
      binary.length
    );

    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const length = Math.floor(
      bytes.length / 2
    );

    if (!length) return;

    const view = new DataView(bytes.buffer);

    const buffer = context.createBuffer(
      1,
      length,
      rate
    );

    const channel = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      channel[i] =
        view.getInt16(i * 2, true) / 32768;
    }

    const source =
      context.createBufferSource();

    source.buffer = buffer;

    source.connect(context.destination);

    const start = Math.max(
      turn.nextTime,
      context.currentTime + 0.06
    );

    turn.nextTime =
      start + buffer.duration;

    turn.sources.add(source);

    turn.received = true;

    source.onended = () => {

      turn.sources.delete(source);

      source.disconnect();

      finishTurn(turn, session);
    };

    source.start(start);

    setPhase('speaking');
  }

  function finishTurn(
    turn: Turn,
    session: number
  ) {

    if (
      !active(session) ||
      turnRef.current !== turn ||
      !turn.done ||
      turn.sources.size > 0
    ) return;

    turnRef.current = null;

    setPhase('listening');
  }

  // =====================================
  // STREAMING AI REQUEST
  // =====================================

  async function askAI(
    question: string,
    session: number,
    lang: Language
  ) {

    if (!active(session)) return;

    const text = question.trim();

    if (!text) return;

    interruptAI();

    setPhase('thinking');
    setError('');

    const turn: Turn = {
      controller: new AbortController(),
      sources: new Set(),
      nextTime: 0,
      done: false,
      received: false
    };

    turnRef.current = turn;

    const timeout = window.setTimeout(
      () => turn.controller.abort(),
      50000
    );

    function handleEvent(event: any) {

      if (
        !active(session) ||
        turnRef.current !== turn
      ) return;

      if (event.type === 'model') {
        setModel(event.model || 'Live AI');
      }

      if (event.type === 'audio') {
        playAudio(
          turn,
          event.data,
          event.rate || 24000,
          session
        );
      }

      if (event.type === 'done') {
        turn.done = true;
      }

      if (event.type === 'error') {
        throw new Error(
          event.message || 'Audio interrupted'
        );
      }
    }

    try {

      const response = await fetch(
        '/api/cosmo-ai',
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify({
            question: text.slice(0, 500),
            language: lang,
            weather: weatherContext(
              dataRef.current
            )
          }),

          signal: turn.controller.signal
        }
      );

      if (!response.ok) {

        const result =
          await response.json().catch(() => ({}));

        throw new Error(
          `HTTP ${response.status}: ${
            result.error || 'AI request failed'
          }`
        );
      }

      const contentType =
        response.headers.get('content-type') || '';

      if (!contentType.includes('ndjson')) {
        throw new Error(
          'Old backend detected. Native audio streaming backend required.'
        );
      }

      if (!response.body) {
        throw new Error('No audio stream');
      }

      const reader =
        response.body.getReader();

      const decoder =
        new TextDecoder();

      let pending = '';

      try {

        while (
          active(session) &&
          turnRef.current === turn
        ) {

          const { done, value } =
            await reader.read();

          if (done) break;

          pending += decoder.decode(
            value,
            { stream: true }
          );

          const lines = pending.split('\n');

          pending = lines.pop() || '';

          for (const line of lines) {
            if (line.trim()) {
              handleEvent(JSON.parse(line));
            }
          }
        }

        pending += decoder.decode();

        if (pending.trim()) {
          handleEvent(JSON.parse(pending));
        }

      } finally {
        reader.releaseLock();
      }

      if (
        !active(session) ||
        turnRef.current !== turn
      ) return;

      if (!turn.received || !turn.done) {
        throw new Error(
          'Incomplete AI audio response'
        );
      }

      finishTurn(turn, session);

    } catch (err) {

      // Ignore deliberately interrupted requests.
      if (
        !active(session) ||
        turnRef.current !== turn
      ) return;

      fail(
        err instanceof Error
          ? err.message
          : 'AI connection failed',
        session
      );

    } finally {

      clearTimeout(timeout);
    }
  }

  // =====================================
  // SEND COMPLETED USER SPEECH
  // =====================================

  function scheduleQuestion(
    session: number,
    lang: Language
  ) {

    if (speechTimerRef.current !== null) {
      clearTimeout(speechTimerRef.current);
    }

    speechTimerRef.current =
      window.setTimeout(() => {

        speechTimerRef.current = null;

        if (!active(session)) return;

        const question =
          pendingSpeechRef.current.trim();

        pendingSpeechRef.current = '';

        if (question) {
          void askAI(
            question,
            session,
            lang
          );
        }

      }, 250);
  }

  // =====================================
  // CONTINUOUS MICROPHONE + BARGE-IN
  // =====================================

  function listen(
    session: number,
    lang: Language
  ) {

    if (!active(session)) return;

    if (recognitionRef.current) return;

    const browser = window as any;

    const Recognition =
      browser.SpeechRecognition ||
      browser.webkitSpeechRecognition;

    if (!Recognition) {

      fail(
        'Speech recognition unsupported. Try Chrome.',
        session
      );

      return;
    }

    const recognition =
      new Recognition();

    recognitionRef.current = recognition;

    recognition.lang = lang;

    // Keep microphone active while AI speaks.
    recognition.continuous = true;

    // Detect speech before final transcription.
    recognition.interimResults = true;

    recognition.maxAlternatives = 1;

    recognition.onstart = () => {

      if (!active(session)) return;

      if (!turnRef.current) {
        setPhase('listening');
      }
    };

    recognition.onresult = (event: any) => {

      if (!active(session)) return;

      let finalText = '';
      let interimText = '';

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {

        const result = event.results[i];

        const transcript =
          result?.[0]?.transcript?.trim() || '';

        if (result.isFinal) {

          finalText += transcript + ' ';

        } else {

          interimText += transcript + ' ';
        }
      }

      if (
        !finalText.trim() &&
        !interimText.trim()
      ) return;

      // BARGE-IN:
      // Stop the old AI immediately when
      // new user speech is recognized.

      if (turnRef.current) {

        interruptAI();

        setPhase('listening');
      }

      if (speechTimerRef.current !== null) {

        clearTimeout(speechTimerRef.current);

        speechTimerRef.current = null;
      }

      if (finalText.trim()) {

        pendingSpeechRef.current += finalText;

      }

      if (
        pendingSpeechRef.current.trim() &&
        !interimText.trim()
      ) {

        scheduleQuestion(session, lang);
      }
    };

    recognition.onerror = (event: any) => {

      if (!active(session)) return;

      if (
        event.error === 'no-speech' ||
        event.error === 'aborted'
      ) return;

      fail(
        `Microphone error: ${event.error}`,
        session
      );
    };

    recognition.onend = () => {

      if (
        recognitionRef.current === recognition
      ) {
        recognitionRef.current = null;
      }

      if (!active(session)) return;

      if (pendingSpeechRef.current.trim()) {
        scheduleQuestion(session, lang);
      }

      // Browser may stop recognition.
      // Restart while session is connected.

      restartRef.current =
        window.setTimeout(() => {

          restartRef.current = null;

          if (active(session)) {
            listen(session, lang);
          }

        }, 250);
    };

    try {

      recognition.start();

    } catch {

      recognitionRef.current = null;

      fail(
        'Unable to start microphone',
        session
      );
    }
  }

  // =====================================
  // CONNECT AI
  // =====================================

  async function connect() {

    if (runningRef.current) return;

    cleanup();

    const session = ++sessionRef.current;

    runningRef.current = true;

    setConnected(true);
    setPhase('connecting');
    setError('');
    setModel('');

    try {

      const AudioContextClass =
        window.AudioContext ||
        (window as any).webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error(
          'Web Audio unsupported'
        );
      }

      const context: AudioContext =
        new AudioContextClass();

      audioRef.current = context;

      await context.resume();

      if (!active(session)) return;

      listen(session, language);

    } catch (err) {

      fail(
        err instanceof Error
          ? err.message
          : 'Unable to connect',
        session
      );
    }
  }

  const labels: Record<Phase, string> = {

    idle: 'Ready to Connect',

    connecting: 'Connecting...',

    listening: 'Listening...',

    thinking: 'Thinking...',

    speaking: 'Speaking — you can interrupt',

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
          <p>
            Natural Voice Intelligence
          </p>
        </div>

      </div>

      <div className="cv-panel">

        <div className="cv-header">

          <div className="cv-logo">
            <AudioLines size={25} />
          </div>

          <div className="cv-title">

            <h3>Cosmo Intelligence</h3>

            <p>
              {model || 'Live Voice Assistant'}
            </p>

          </div>

          <span
            className={`cv-badge ${
              connected ? 'online' : ''
            }`}
          >

            ● {
              connected
                ? model
                  ? 'AI Online'
                  : 'Microphone Active'
                : 'Standby'
            }

          </span>

        </div>

        <div className="cv-language">

          <Languages size={18} />

          <select
            value={language}
            disabled={connected}
            aria-label="Voice language"
            onChange={event =>
              setLanguage(
                event.target.value as Language
              )
            }
          >

            <option value="hi-IN">
              Hindi
            </option>

            <option value="en-IN">
              English
            </option>

          </select>

        </div>

        <div className="cv-center">

          <div className={`cv-orb ${phase}`}>

            <div className="cv-ring one" />

            <div className="cv-ring two" />

            <div className="cv-ring three" />

            <div className="cv-core">

              {
                phase === 'thinking' ||
                phase === 'connecting'

                  ? <Loader2
                      size={58}
                      className="cv-spin"
                    />

                  : <AudioLines size={65} />
              }

            </div>

          </div>

          <h3
            className="cv-status"
            aria-live="polite"
          >
            {labels[phase]}
          </h3>

          <p className="cv-muted">
            {data.location.name}
          </p>

          <p className="cv-muted">
            {
              connected
                ? 'Speak naturally. Interrupt anytime.'
                : 'Connect to start talking.'
            }
          </p>

          <button
            type="button"
            className={`cv-button ${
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

                ? <PhoneOff size={28} />

                : <Mic size={30} />
            }

          </button>

          <p className="cv-muted">
            {
              connected
                ? 'Disconnect'
                : 'Connect'
            }
          </p>

          {error && (

            <div
              className="cv-error"
              role="alert"
            >

              <AlertCircle
                size={22}
                style={{ flexShrink: 0 }}
              />

              <span>{error}</span>

            </div>

          )}

        </div>

        <div className="cv-footer">
          Microphone remains active during the session.
          Disconnect to stop listening.
          Browser speech services and the AI provider
          may process your questions.
          Do not share private information.
        </div>

      </div>

    </section>
  );
}
