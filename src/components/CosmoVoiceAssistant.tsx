
/* eslint-disable @typescript-eslint/no-explicit-any */

import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  VolumeX,
  Send,
  Languages,
  AudioLines,
} from 'lucide-react';

import type {
  WeatherData,
} from '@/types/weather';

type Language = 'hi-IN' | 'en-IN';

interface Props {
  data: WeatherData;
}

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

function format(
  value: unknown,
  suffix = '',
  decimals = 0
) {
  return typeof value === 'number' &&
    Number.isFinite(value)
      ? value.toFixed(decimals) + suffix
      : '—';
}

function clockTime(value?: string) {
  const match = value?.match(/T(\d{2}):(\d{2})/);

  if (!match) return 'Unavailable';

  const hour = Number(match[1]);

  return `${hour % 12 || 12}:${match[2]} ${
    hour >= 12 ? 'PM' : 'AM'
  }`;
}

// ===========================================
// WEATHER RESPONSE ENGINE
// ===========================================

function answerQuestion(
  question: string,
  data: WeatherData,
  language: Language
) {
  const q = question.toLowerCase();

  const hindi = language === 'hi-IN';

  const { current, daily, hourly, location } = data;

  const start = hourly.time.findIndex(
    time => time >= current.time
  );

  const index = Math.max(0, start);

  const nextRain =
    hourly.precipitationProbability
      .slice(index, index + 6)
      .filter(value =>
        typeof value === 'number' &&
        Number.isFinite(value)
      );

  const rain = nextRain.length
    ? Math.max(...nextRain)
    : null;

  const temp = format(current.temperature);

  const humidity = format(current.humidity);

  const wind = format(current.windSpeed);

  const aqi = data.airQuality?.europeanAqi;

  if (
    /tomorrow|कल का|कल मौसम|kal ka|kal mausam/.test(q)
  ) {
    const high = format(
      daily.temperature2mMax[1]
    );

    const low = format(
      daily.temperature2mMin[1]
    );

    const chance = format(
      daily.precipitationProbabilityMax[1]
    );

    return hindi
      ? `कल ${location.name} में अधिकतम तापमान ${high} डिग्री और न्यूनतम तापमान ${low} डिग्री रहने का अनुमान है। बारिश की संभावना ${chance} प्रतिशत है।`
      : `Tomorrow in ${location.name}, the forecast high is ${high} degrees Celsius and the low is ${low} degrees. Rain probability is ${chance} percent.`;
  }

  if (
    /rain|बारिश|वर्षा|barish|rainfall/.test(q)
  ) {
    if (rain === null) {
      return hindi
        ? 'अभी बारिश का अनुमान उपलब्ध नहीं है।'
        : 'Rain forecast is currently unavailable.';
    }

    return hindi
      ? `अगले छह घंटों में बारिश की अधिकतम संभावना ${rain} प्रतिशत है।`
      : `The highest hourly rain probability in the next six hours is ${rain} percent.`;
  }

  if (
    /humidity|नमी|आर्द्रता|nami/.test(q)
  ) {
    return hindi
      ? `अभी हवा में नमी ${humidity} प्रतिशत है।`
      : `The current relative humidity is ${humidity} percent.`;
  }

  if (
    /wind|हवा|पवन|hawa/.test(q)
  ) {
    return hindi
      ? `अभी हवा की गति ${wind} किलोमीटर प्रति घंटा है।`
      : `The current wind speed is ${wind} kilometers per hour.`;
  }

  if (
    /aqi|pollution|air quality|प्रदूषण|वायु गुणवत्ता/.test(q)
  ) {
    if (
      typeof aqi !== 'number' ||
      !Number.isFinite(aqi)
    ) {
      return hindi
        ? 'अभी वायु गुणवत्ता का डेटा उपलब्ध नहीं है।'
        : 'Air quality data is currently unavailable.';
    }

    return hindi
      ? `वर्तमान अनुमानित यूरोपीय एयर क्वालिटी इंडेक्स ${aqi} है।`
      : `The current estimated European Air Quality Index is ${aqi}.`;
  }

  if (
    /sunrise|सूर्योदय|suraj kab niklega/.test(q)
  ) {
    return hindi
      ? `आज सूर्योदय ${clockTime(daily.sunrise[0])} पर है।`
      : `Today's sunrise is at ${clockTime(daily.sunrise[0])} local time.`;
  }

  if (
    /sunset|सूर्यास्त|suraj kab dubega/.test(q)
  ) {
    return hindi
      ? `आज सूर्यास्त ${clockTime(daily.sunset[0])} पर है।`
      : `Today's sunset is at ${clockTime(daily.sunset[0])} local time.`;
  }

  if (
    /cloud|बादल|badal/.test(q)
  ) {
    const cover = format(current.cloudCover);

    return hindi
      ? `अभी अनुमानित बादलों का कवरेज ${cover} प्रतिशत है।`
      : `Estimated cloud cover is currently ${cover} percent.`;
  }

  if (
    /temperature|तापमान|temp|गर्मी|ठंड/.test(q)
  ) {
    return hindi
      ? `अभी ${location.name} में तापमान ${temp} डिग्री सेल्सियस है।`
      : `The current temperature in ${location.name} is ${temp} degrees Celsius.`;
  }

  if (
    /weather|मौसम|mausam|forecast/.test(q)
  ) {
    return hindi
      ? `${location.name} में अभी तापमान ${temp} डिग्री सेल्सियस है। हवा में नमी ${humidity} प्रतिशत है और हवा की गति ${wind} किलोमीटर प्रति घंटा है।`
      : `In ${location.name}, the temperature is ${temp} degrees Celsius, humidity is ${humidity} percent, and wind speed is ${wind} kilometers per hour.`;
  }

  if (
    /hello|hi\b|नमस्ते|हेलो/.test(q)
  ) {
    return hindi
      ? 'नमस्ते। मैं आपका कॉस्मो वेदर असिस्टेंट हूँ। आप मौसम के बारे में सवाल पूछ सकते हैं।'
      : 'Hello. I am your CosmoWeather assistant. Ask me about your local weather.';
  }

  return hindi
    ? 'मैं अभी मौसम से संबंधित सवालों का जवाब दे सकता हूँ। आप तापमान, बारिश, नमी, हवा, प्रदूषण या कल के मौसम के बारे में पूछ सकते हैं।'
    : 'I currently answer weather-related questions. Ask about temperature, rain, humidity, wind, air quality, or tomorrow’s forecast.';
}

// ===========================================
// COSMO VOICE ASSISTANT COMPONENT
// ===========================================

export default function CosmoVoiceAssistant({
  data,
}: Props) {

  const [language, setLanguage] =
    useState<Language>('hi-IN');

  const [listening, setListening] =
    useState(false);

  const [speaking, setSpeaking] =
    useState(false);

  const [voiceEnabled, setVoiceEnabled] =
    useState(true);

  const [input, setInput] =
    useState('');

  const [status, setStatus] =
    useState('Ready to talk');

  const [messages, setMessages] =
    useState<Message[]>([]);

  const recognitionRef = useRef<any>(null);

  const conversationRef =
    useRef<HTMLDivElement>(null);

  const mountedRef = useRef(true);

  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      recognitionRef.current?.abort();

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const element = conversationRef.current;

    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages]);

  // =========================================
  // SPEAK RESPONSE
  // =========================================

  function speak(text: string) {
    if (
      !voiceEnabled ||
      !('speechSynthesis' in window)
    ) {
      setStatus('Ready to talk');
      return;
    }

    window.speechSynthesis.cancel();

    const speech =
      new SpeechSynthesisUtterance(text);

    speech.lang = language;

    speech.rate = 0.96;

    speech.pitch = 1;

    speech.volume = 1;

    const voices =
      window.speechSynthesis.getVoices();

    const matchingVoice = voices.find(
      voice =>
        voice.lang.toLowerCase() ===
        language.toLowerCase()
    );

    if (matchingVoice) {
      speech.voice = matchingVoice;
    }

    speech.onstart = () => {
      if (!mountedRef.current) return;

      setSpeaking(true);

      setStatus('Speaking...');
    };

    speech.onend = () => {
      if (!mountedRef.current) return;

      setSpeaking(false);

      setStatus('Ready to talk');
    };

    speech.onerror = () => {
      if (!mountedRef.current) return;

      setSpeaking(false);

      setStatus('Voice playback unavailable');
    };

    window.speechSynthesis.speak(speech);
  }

  // =========================================
  // PROCESS QUESTION
  // =========================================

  function submitQuestion(question: string) {
    const text = question.trim();

    if (!text) return;

    const answer = answerQuestion(
      text,
      dataRef.current,
      language
    );

    setMessages(previous => [

      ...previous.slice(-18),

      {
        role: 'user',
        text,
      },

      {
        role: 'assistant',
        text: answer,
      },

    ]);

    setInput('');

    speak(answer);
  }

  // =========================================
  // START MICROPHONE
  // =========================================

  function startListening() {
    const browser = window as any;

    const Recognition =
      browser.SpeechRecognition ||
      browser.webkitSpeechRecognition;

    if (!Recognition) {
      setStatus(
        'Speech recognition unavailable. Please type your question.'
      );

      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setSpeaking(false);

    const recognition = new Recognition();

    recognition.lang = language;

    recognition.continuous = false;

    recognition.interimResults = false;

    recognition.maxAlternatives = 1;

    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (!mountedRef.current) return;

      setListening(true);

      setStatus('Listening...');
    };

    recognition.onresult = (event: any) => {
      if (!mountedRef.current) return;

      const result =
        event.results[event.resultIndex];

      const transcript =
        result?.[0]?.transcript || '';

      if (transcript.trim()) {
        setListening(false);

        submitQuestion(transcript);
      }
    };

    recognition.onerror = (event: any) => {
      if (!mountedRef.current) return;

      setListening(false);

      setStatus(
        event.error === 'not-allowed'
          ? 'Microphone permission denied.'
          : 'Microphone unavailable. Try again or type.'
      );
    };

    recognition.onend = () => {
      if (!mountedRef.current) return;

      setListening(false);

      setStatus(previous =>
        previous === 'Listening...'
          ? 'Ready to talk'
          : previous
      );

      recognitionRef.current = null;
    };

    try {
      recognition.start();
    } catch {
      setListening(false);

      setStatus('Unable to start microphone.');
    }
  }

  function stopAudio() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setSpeaking(false);

    setStatus('Ready to talk');
  }

  // =========================================
  // PREMIUM VOICE INTERFACE
  // =========================================

  return (

    <section
      id="cosmo-ai"
      className="cw-section"
    >

      <div className="cw-section-heading">

        <div className="cw-section-icon">
          <Sparkles size={24} />
        </div>

        <div>

          <h2>Cosmo Voice Assistant</h2>

          <p>
            Explore your weather through voice
          </p>

        </div>

      </div>

      <div className="cw-glass cosmo-ai-panel">

        <div className="cosmo-ai-header">

          <div className="cosmo-ai-logo">
            <Sparkles size={27} />
          </div>

          <div>

            <h3>Cosmo Assistant</h3>

            <p>
              Weather Voice Engine
            </p>

          </div>

          <span className="cosmo-ai-ready">
            Ready
          </span>

        </div>

        <div className="cosmo-ai-settings">

          <div className="cosmo-ai-language">

            <Languages size={18} />

            <select
              value={language}
              disabled={listening || speaking}
              onChange={event =>
                setLanguage(
                  event.target.value as Language
                )
              }
              aria-label="Assistant language"
            >

              <option value="hi-IN">
                Hindi
              </option>

              <option value="en-IN">
                English
              </option>

            </select>

          </div>

          <button
            type="button"
            aria-label="Toggle voice output"
            aria-pressed={voiceEnabled}
            className="cw-small-button"
            onClick={() => {
              if (voiceEnabled) {
                stopAudio();
              }

              setVoiceEnabled(value => !value);
            }}
          >

            {voiceEnabled
              ? <Volume2 size={18} />
              : <VolumeX size={18} />}

            {voiceEnabled
              ? 'Voice ON'
              : 'Voice OFF'}

          </button>

        </div>

        {/* Animated Voice Orb */}

        <div className="cosmo-ai-orb-container">

          <div
            className={`cosmo-ai-orb ${
              listening || speaking ? 'active' : ''
            }`}
          >

            <div className="cosmo-ai-orb-ring ring-one" />

            <div className="cosmo-ai-orb-ring ring-two" />

            <div className="cosmo-ai-orb-ring ring-three" />

            <div className="cosmo-ai-orb-core">

              <AudioLines size={65} />

            </div>

          </div>

          <h3 aria-live="polite">
            {status}
          </h3>

          <p>
            Ask about weather in {data.location.name}
          </p>

          <div className="cosmo-ai-actions">

            <button
              type="button"
              className={`cosmo-ai-mic ${
                listening ? 'recording' : ''
              }`}
              onClick={startListening}
              aria-label={
                listening
                  ? 'Stop listening'
                  : 'Start microphone'
              }
            >

              {listening
                ? <MicOff size={28} />
                : <Mic size={28} />}

            </button>

            {speaking && (

              <button
                type="button"
                className="cw-small-button"
                onClick={stopAudio}
              >
                Stop voice
              </button>

            )}

          </div>

          <small className="cw-muted">
            {listening
              ? 'Microphone active'
              : 'Tap the microphone to speak'}
          </small>

        </div>

        {/* Conversation History */}

        <div
          ref={conversationRef}
          className="cosmo-ai-conversation"
          aria-live="polite"
        >

          {messages.length === 0 && (

            <div className="cosmo-ai-message assistant">

              {language === 'hi-IN'
                ? 'नमस्ते! आप अपने शहर के मौसम के बारे में क्या जानना चाहते हैं?'
                : 'Hello! What would you like to know about your local weather?'}

            </div>

          )}

          {messages.map((message, index) => (

            <div
              key={index}
              className={`cosmo-ai-message ${message.role}`}
            >

              <small>

                {message.role === 'assistant'
                  ? 'COSMO'
                  : 'YOU'}

              </small>

              <p>{message.text}</p>

            </div>

          ))}

        </div>

        {/* Suggested Questions */}

        <div className="cosmo-ai-suggestions">

          {(
            language === 'hi-IN'
              ? [
                  'अभी का मौसम बताओ',
                  'कल का मौसम कैसा रहेगा?',
                  'बारिश होगी क्या?',
                  'प्रदूषण कितना है?',
                ]
              : [
                  'Current weather',
                  'Tomorrow forecast',
                  'Will it rain?',
                  'Air quality',
                ]
          ).map(question => (

            <button
              key={question}
              type="button"
              disabled={listening}
              onClick={() =>
                submitQuestion(question)
              }
            >

              {question}

            </button>

          ))}

        </div>

        {/* Text Input */}

        <form
          className="cosmo-ai-input"
          onSubmit={event => {
            event.preventDefault();

            submitQuestion(input);
          }}
        >

          <input
            type="text"
            value={input}
            onChange={event =>
              setInput(event.target.value)
            }
            placeholder="Ask CosmoWeather..."
            aria-label="Ask a weather question"
            maxLength={300}
          />

          <button
            type="submit"
            disabled={!input.trim() || listening}
            aria-label="Send question"
          >

            <Send size={20} />

          </button>

        </form>

        <p className="cosmo-ai-privacy">

          Weather answers use the current dashboard data.
          Speech recognition may use your browser
          provider's online speech service.
          Microphone access starts only when requested.

        </p>

      </div>

    </section>

  );
}
