
/* eslint-disable @typescript-eslint/no-explicit-any */

import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Mic,
  Sparkles,
  AudioLines,
  Languages,
  Loader2,
  PhoneOff,
  Radio,
  AlertCircle,
} from 'lucide-react';

import type { WeatherData } from '@/types/weather';

type Language = 'hi-IN' | 'en-IN';

type Phase =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

interface Props {
  data: WeatherData;
}

const styles = `
.cosmo-voice-panel {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  width: 100%;
  padding: 30px;
  border-radius: 24px;
  color: #f8fafc;
  border: 1px solid rgba(103,232,249,.14);
  background:
    radial-gradient(
      ellipse at 50% 45%,
      rgba(37,99,235,.16),
      transparent 65%
    ),
    linear-gradient(
      145deg,
      #09182c,
      #050c19
    );
  box-shadow:
    0 20px 60px rgba(0,0,0,.25);
}

.cosmo-voice-header {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.cosmo-voice-logo {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  color: #67e8f9;
  background: rgba(34,211,238,.08);
  border: 1px solid rgba(103,232,249,.2);
}

.cosmo-voice-title {
  flex: 1;
}

.cosmo-voice-title h3 {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
  color: #f8fafc;
}

.cosmo-voice-title p {
  margin-top: 5px;
  color: #94a3b8;
  font-size: 12px;
}

.cosmo-voice-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: #94a3b8;
  padding: 8px 12px;
  border-radius: 20px;
  border: 1px solid rgba(148,163,184,.16);
  background: rgba(148,163,184,.06);
}

.cosmo-voice-badge.online {
  color: #6ee7b7;
  border-color: rgba(52,211,153,.2);
  background: rgba(52,211,153,.08);
}

.cosmo-voice-badge.error {
  color: #fca5a5;
  border-color: rgba(248,113,113,.2);
}

.cosmo-voice-dot {
  width: 7px;
  height: 7px;
  background: currentColor;
  border-radius: 50%;
}

.cosmo-voice-settings {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

.cosmo-voice-language {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #67e8f9;
}

.cosmo-voice-language select {
  padding: 9px 16px;
  border-radius: 10px;
  color: #e2e8f0;
  background: #0d1d31;
  border: 1px solid rgba(103,232,249,.15);
  outline: none;
  cursor: pointer;
}

.cosmo-voice-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 30px 0 10px;
}

.cosmo-voice-orb {
  position: relative;
  width: 280px;
  height: 280px;
  display: grid;
  place-items: center;
  margin-bottom: 15px;
}

.cosmo-voice-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(103,232,249,.25);
  pointer-events: none;
}

.cosmo-voice-ring.one {
  width: 180px;
  height: 180px;
}

.cosmo-voice-ring.two {
  width: 215px;
  height: 215px;
  border-style: dashed;
  animation: cosmoVoiceRotate 30s linear infinite;
}

.cosmo-voice-ring.three {
  width: 250px;
  height: 250px;
  opacity: .45;
}

.cosmo-voice-core {
  position: relative;
  z-index: 1;
  width: 150px;
  height: 150px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: white;
  background:
    radial-gradient(
      circle at 32% 20%,
      #cffafe,
      #06b6d4 25%,
      #2563eb 58%,
      #6d28d9 100%
    );
  box-shadow:
    0 0 35px rgba(34,211,238,.45),
    0 0 75px rgba(37,99,235,.35),
    inset 0 0 25px rgba(255,255,255,.2);
  animation: cosmoVoiceBreathe 5s ease-in-out infinite;
}

.cosmo-voice-orb.listening .cosmo-voice-core {
  background:
    radial-gradient(
      circle at 30% 20%,
      #d1fae5,
      #10b981,
      #0891b2,
      #1d4ed8
    );
  animation: cosmoVoiceBreathe 1.2s ease-in-out infinite;
}

.cosmo-voice-orb.thinking .cosmo-voice-core {
  animation: cosmoVoiceBreathe .8s ease-in-out infinite;
}

.cosmo-voice-orb.speaking .cosmo-voice-core {
  animation: cosmoVoiceBreathe .6s ease-in-out infinite;
}

.cosmo-voice-orb.listening .cosmo-voice-ring,
.cosmo-voice-orb.speaking .cosmo-voice-ring {
  animation: cosmoVoiceWave 2s ease-out infinite;
}

.cosmo-voice-orb .cosmo-voice-ring.two {
  animation-delay: .3s;
}

.cosmo-voice-orb .cosmo-voice-ring.three {
  animation-delay: .6s;
}

.cosmo-voice-status {
  color: #f8fafc;
  font-size: 23px;
  font-weight: 650;
  margin-bottom: 8px;
}

.cosmo-voice-description {
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.6;
}

.cosmo-voice-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  margin-top: 25px;
}

.cosmo-voice-button {
  width: 72px;
  height: 72px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: white;
  border: 1px solid rgba(255,255,255,.18);
  background: linear-gradient(
    135deg,
    #0891b2,
    #2563eb
  );
  box-shadow: 0 0 30px rgba(34,211,238,.22);
  cursor: pointer;
  transition: transform .2s ease;
}

.cosmo-voice-button:hover {
  transform: scale(1.07);
}

.cosmo-voice-button.disconnect {
  background: linear-gradient(
    135deg,
    #ef4444,
    #b91c1c
  );
  box-shadow: 0 0 30px rgba(239,68,68,.2);
}

.cosmo-voice-label {
  display: block;
  margin-top: 12px;
  color: #94a3b8;
  font-size: 12px;
}

.cosmo-voice-error {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(239,68,68,.08);
  border: 1px solid rgba(239,68,68,.2);
  color: #fca5a5;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.cosmo-voice-footer {
  margin-top: 26px;
  text-align: center;
  color: #64748b;
  font-size: 11px;
  line-height: 1.6;
}

.cosmo-voice-spinner {
  animation: cosmoVoiceRotate 1s linear infinite;
}

@keyframes cosmoVoiceRotate {
  to {
    transform: rotate(360deg);
  }
}

@keyframes cosmoVoiceBreathe {
  0%, 100% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.09);
  }
}

@keyframes cosmoVoiceWave {
  0% {
    transform: scale(.9);
    opacity: .65;
  }

  100% {
    transform: scale(1.15);
    opacity: 0;
  }
}

@media (max-width: 520px) {
  .cosmo-voice-panel {
    padding: 18px;
  }

  .cosmo-voice-orb {
    width: 250px;
    max-width: 100%;
    height: 250px;
    transform: scale(.86);
  }

  .cosmo-voice-title h3 {
    font-size: 18px;
  }

  .cosmo-voice-status {
    font-size: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cosmo-voice-core,
  .cosmo-voice-ring,
  .cosmo-voice-spinner {
    animation: none !important;
  }
}

.cw-reduce-motion .cosmo-voice-core,
.cw-reduce-motion .cosmo-voice-ring {
  animation: none !important;
}
`;

// ==========================================
// WEATHER CONTEXT
// ==========================================

function getWeatherContext(data: WeatherData) {

  const {
    current,
    daily,
    location,
    airQuality,
  } = data;

  return {

    city: location.name,

    current: {

      temperature: current.temperature,

      feelsLike: current.feelsLike,

      humidity: current.humidity,

      windSpeed: current.windSpeed,

      cloudCover: current.cloudCover,

      condition: current.weatherDescription,

      pressure: current.pressureMsl,

      uvIndex: current.uvIndex,

      time: current.time,

    },

    airQuality: {

      europeanAqi: airQuality?.europeanAqi,

      pm25: airQuality?.pm2_5,

      pm10: airQuality?.pm10,

    },

    today: {

      high: daily.temperature2mMax[0],

      low: daily.temperature2mMin[0],

      rainProbability:
        daily.precipitationProbabilityMax[0],

      sunrise: daily.sunrise[0],

      sunset: daily.sunset[0],

    },

    tomorrow: {

      high: daily.temperature2mMax[1],

      low: daily.temperature2mMin[1],

      rainProbability:
        daily.precipitationProbabilityMax[1],

    },

  };

}

// ==========================================
// MAIN VOICE ASSISTANT
// ==========================================

export default function CosmoVoiceAssistant({
  data,
}: Props) {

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

  const recognitionRef = useRef<any>(null);

  const requestRef =
    useRef<AbortController | null>(null);

  const restartRef =
    useRef<number | null>(null);

  useEffect(() => {

    dataRef.current = data;

  }, [data]);

  useEffect(() => {

    mountedRef.current = true;

    return () => {

      mountedRef.current = false;

      sessionRef.current += 1;

      cleanup();

    };

  }, []);

  function isActive(session: number) {

    return (
      mountedRef.current &&
      sessionRef.current === session
    );

  }

  // ========================================
  // CLEANUP
  // ========================================

  function cleanup() {

    if (restartRef.current !== null) {

      window.clearTimeout(
        restartRef.current
      );

      restartRef.current = null;

    }

    const recognition =
      recognitionRef.current;

    recognitionRef.current = null;

    if (recognition) {

      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;

      try {

        recognition.abort();

      } catch {}

    }

    requestRef.current?.abort();

    requestRef.current = null;

    if ('speechSynthesis' in window) {

      window.speechSynthesis.cancel();

    }

  }

  // ========================================
  // CONNECTION ERROR
  // ========================================

  function fail(
    message: string,
    session: number
  ) {

    if (!isActive(session)) return;

    sessionRef.current += 1;

    cleanup();

    setConnected(false);

    setModel('');

    setError(message);

    setPhase('error');

  }

  // ========================================
  // DISCONNECT
  // ========================================

  function disconnect() {

    sessionRef.current += 1;

    cleanup();

    setConnected(false);

    setPhase('idle');

    setError('');

    setModel('');

  }

  // ========================================
  // AI VOICE OUTPUT
  // ========================================

  function speak(
    answer: string,
    session: number,
    lang: Language
  ) {

    if (!isActive(session)) return;

    if (!('speechSynthesis' in window)) {

      fail(
        'Voice playback is not supported.',
        session
      );

      return;

    }

    const cleanText = answer
      .replace(/[*#`]/g, '')
      .trim();

    if (!cleanText) {

      fail(
        'AI returned an empty response.',
        session
      );

      return;

    }

    window.speechSynthesis.cancel();

    const speech =
      new SpeechSynthesisUtterance(cleanText);

    speech.lang = lang;

    speech.rate = 0.98;

    speech.pitch = 1;

    speech.volume = 1;

    const voices =
      window.speechSynthesis.getVoices();

    const selectedVoice =
      voices.find(
        voice =>
          voice.lang.toLowerCase() ===
          lang.toLowerCase()
      ) ||
      voices.find(
        voice =>
          voice.lang.toLowerCase().startsWith(
            lang.split('-')[0]
          )
      );

    if (selectedVoice) {

      speech.voice = selectedVoice;

    }

    speech.onstart = () => {

      if (!isActive(session)) return;

      setPhase('speaking');

    };

    speech.onend = () => {

      if (!isActive(session)) return;

      setPhase('connecting');

      restartRef.current =
        window.setTimeout(() => {

          restartRef.current = null;

          if (isActive(session)) {

            startListening(session, lang);

          }

        }, 500);

    };

    speech.onerror = () => {

      if (!isActive(session)) return;

      fail(
        'Voice playback failed. Reconnect to try again.',
        session
      );

    };

    setPhase('speaking');

    try {

      window.speechSynthesis.speak(speech);

    } catch {

      fail('Voice playback failed.', session);

    }

  }

  // ========================================
  // AI SERVER REQUEST
  // ========================================

  async function askAI(
    question: string,
    session: number,
    lang: Language
  ) {

    if (!isActive(session)) return;

    if (requestRef.current) return;

    setPhase('thinking');

    setError('');

    const controller =
      new AbortController();

    requestRef.current = controller;

    const timeout = window.setTimeout(
      () => controller.abort(),
      35000
    );

    try {

      const response = await fetch(
        '/api/cosmo-ai',
        {

          method: 'POST',

          headers: {

            'Content-Type': 'application/json',

          },

          body: JSON.stringify({

            question: question.slice(0, 500),

            language: lang,

            weather: getWeatherContext(
              dataRef.current
            ),

          }),

          signal: controller.signal,

        }
      );

      let result: any = null;

      try {

        result = await response.json();

      } catch {

        throw new Error(
          `HTTP ${response.status}: Backend returned an invalid response.`
        );

      }

      if (!response.ok) {

        const detail =
          typeof result?.error === 'string'
            ? result.error.slice(0, 180)
            : 'Backend connection failed';

        throw new Error(
          `HTTP ${response.status}: ${detail}`
        );

      }

      if (
        typeof result?.answer !== 'string' ||
        !result.answer.trim()
      ) {

        throw new Error(
          'AI returned an empty answer.'
        );

      }

      if (!isActive(session)) return;

      setModel(

        typeof result.model === 'string'
          ? result.model
          : 'Online AI'

      );

      speak(
        result.answer,
        session,
        lang
      );

    } catch (err) {

      if (!isActive(session)) return;

      const message =
        controller.signal.aborted

          ? 'AI server timeout (35 seconds).'

          : err instanceof Error

            ? err.message

            : 'AI connection failed.';

      console.error(
        'Cosmo AI:',
        message
      );

      fail(message, session);

    } finally {

      window.clearTimeout(timeout);

      if (requestRef.current === controller) {

        requestRef.current = null;

      }

    }

  }

  // ========================================
  // MICROPHONE / SPEECH RECOGNITION
  // ========================================

  function startListening(
    session: number,
    lang: Language
  ) {

    if (!isActive(session)) return;

    if (recognitionRef.current) return;

    const browser = window as any;

    const Recognition =
      browser.SpeechRecognition ||
      browser.webkitSpeechRecognition;

    if (!Recognition) {

      fail(
        'Speech recognition unavailable. Try Google Chrome.',
        session
      );

      return;

    }

    const recognition =
      new Recognition();

    recognitionRef.current = recognition;

    let transcript = '';

    recognition.lang = lang;

    recognition.continuous = false;

    recognition.interimResults = false;

    recognition.maxAlternatives = 1;

    recognition.onstart = () => {

      if (!isActive(session)) return;

      setPhase('listening');

    };

    recognition.onresult = (event: any) => {

      if (!isActive(session)) return;

      const result =
        event.results[event.resultIndex];

      transcript =
        result?.[0]?.transcript?.trim() || '';

    };

    recognition.onerror = (event: any) => {

      if (!isActive(session)) return;

      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed'
      ) {

        fail(
          'Microphone permission denied.',
          session
        );

      } else if (
        event.error === 'no-speech'
      ) {

        fail(
          'No speech detected. Tap Connect to try again.',
          session
        );

      } else {

        fail(
          `Microphone error: ${event.error}`,
          session
        );

      }

    };

    recognition.onend = () => {

      if (
        recognitionRef.current === recognition
      ) {

        recognitionRef.current = null;

      }

      if (!isActive(session)) return;

      if (transcript) {

        void askAI(
          transcript,
          session,
          lang
        );

      } else {

        fail(
          'No voice detected. Please reconnect.',
          session
        );

      }

    };

    try {

      setPhase('connecting');

      recognition.start();

    } catch {

      recognitionRef.current = null;

      fail(
        'Unable to start microphone.',
        session
      );

    }

  }

  // ========================================
  // START SESSION
  // ========================================

  function connect() {

    if (connected) return;

    cleanup();

    const session =
      ++sessionRef.current;

    setError('');

    setModel('');

    setConnected(true);

    setPhase('connecting');

    startListening(
      session,
      language
    );

  }

  // ========================================
  // STATUS TEXT
  // ========================================

  const statusText: Record<Phase, string> = {

    idle: 'Ready to Connect',

    connecting: 'Starting microphone...',

    listening: 'Listening...',

    thinking: 'Cosmo AI is thinking...',

    speaking: 'Cosmo AI is speaking...',

    error: 'Connection Interrupted',

  };

  // ========================================
  // VOICE-ONLY USER INTERFACE
  // ========================================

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

          <h2>Cosmo AI</h2>

          <p>
            Intelligent Weather & Space Assistant
          </p>

        </div>

      </div>

      <div className="cosmo-voice-panel">

        <div className="cosmo-voice-header">

          <div className="cosmo-voice-logo">

            <Radio size={27} />

          </div>

          <div className="cosmo-voice-title">

            <h3>Cosmo Intelligence</h3>

            <p>
              {model || 'Voice Assistant'}
            </p>

          </div>

          <div
            className={`cosmo-voice-badge ${
              error
                ? 'error'
                : connected && model
                  ? 'online'
                  : ''
            }`}
          >

            <span className="cosmo-voice-dot" />

            {
              error
                ? 'Disconnected'
                : connected && model
                  ? 'AI Online'
                  : connected
                    ? 'Voice Active'
                    : 'Standby'
            }

          </div>

        </div>

        <div className="cosmo-voice-settings">

          <div className="cosmo-voice-language">

            <Languages size={19} />

            <select
              aria-label="Voice language"
              value={language}
              disabled={connected}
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

        </div>

        <div className="cosmo-voice-center">

          <div
            className={`cosmo-voice-orb ${phase}`}
          >

            <div className="cosmo-voice-ring one" />

            <div className="cosmo-voice-ring two" />

            <div className="cosmo-voice-ring three" />

            <div className="cosmo-voice-core">

              {
                phase === 'thinking' ||
                phase === 'connecting'

                  ? (
                    <Loader2
                      size={58}
                      className="cosmo-voice-spinner"
                    />
                  )

                  : <AudioLines size={65} />

              }

            </div>

          </div>

          <h3
            className="cosmo-voice-status"
            aria-live="polite"
          >

            {statusText[phase]}

          </h3>

          <p className="cosmo-voice-description">

            Explore weather, Earth and space

            <br />

            {data.location.name}

          </p>

          <div className="cosmo-voice-actions">

            <div>

              <button

                type="button"

                className={`cosmo-voice-button ${
                  connected
                    ? 'disconnect'
                    : ''
                }`}

                onClick={
                  connected
                    ? disconnect
                    : connect
                }

                aria-label={
                  connected
                    ? 'Disconnect voice assistant'
                    : 'Connect voice assistant'
                }

              >

                {
                  connected

                    ? <PhoneOff size={28} />

                    : <Mic size={30} />

                }

              </button>

              <span className="cosmo-voice-label">

                {
                  connected
                    ? 'Disconnect'
                    : 'Connect'
                }

              </span>

            </div>

          </div>

          {
            error && (

              <div
                className="cosmo-voice-error"
                role="alert"
              >

                <AlertCircle
                  size={22}
                  style={{ flexShrink: 0 }}
                />

                <span>{error}</span>

              </div>

            )
          }

        </div>

        <div className="cosmo-voice-footer">

          Microphone is active only during a voice session.
          Questions, city and weather data may be sent
          to the configured AI provider.
          Browser speech services may process your voice.
          Do not share private information.

        </div>

      </div>

    </section>

  );

}
