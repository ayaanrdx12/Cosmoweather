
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
  Loader2,
} from 'lucide-react';

import type { WeatherData } from '@/types/weather';

type Language = 'hi-IN' | 'en-IN';

interface Props {
  data: WeatherData;
}

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

// ===========================================
// FORMAT HELPERS
// ===========================================

function format(
  value: unknown,
  suffix = '',
  decimals = 0
) {
  return typeof value === 'number' &&
    Number.isFinite(value)
    ? value.toFixed(decimals) + suffix
    : 'Unavailable';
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
// LOCAL WEATHER FALLBACK
// ===========================================

function answerQuestion(
  question: string,
  data: WeatherData,
  language: Language
) {
  const q = question.toLowerCase();
  const hindi = language === 'hi-IN';

  const {
    current,
    daily,
    hourly,
    location,
  } = data;

  const start = Math.max(
    0,
    hourly.time.findIndex(
      time => time >= current.time
    )
  );

  const rainValues =
    hourly.precipitationProbability
      .slice(start, start + 6)
      .filter(value =>
        typeof value === 'number' &&
        Number.isFinite(value)
      );

  const rain = rainValues.length
    ? Math.max(...rainValues)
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
      : `Tomorrow in ${location.name}, the forecast high is ${high} degrees and the low is ${low} degrees. Rain probability is ${chance} percent.`;
  }

  if (/rain|बारिश|वर्षा|barish/.test(q)) {
    if (rain === null) {
      return hindi
        ? 'बारिश का अनुमान उपलब्ध नहीं है।'
        : 'Rain forecast is unavailable.';
    }

    return hindi
      ? `अगले छह घंटों में बारिश की अधिकतम संभावना ${rain} प्रतिशत है।`
      : `The highest hourly rain probability in the next six hours is ${rain} percent.`;
  }

  if (/humidity|नमी|आर्द्रता|nami/.test(q)) {
    return hindi
      ? `अभी हवा में नमी ${humidity} प्रतिशत है।`
      : `Current humidity is ${humidity} percent.`;
  }

  if (
    /aqi|pollution|air quality|प्रदूषण|वायु गुणवत्ता/.test(q)
  ) {
    if (
      typeof aqi !== 'number' ||
      !Number.isFinite(aqi)
    ) {
      return hindi
        ? 'वायु गुणवत्ता का डेटा उपलब्ध नहीं है।'
        : 'Air quality data is unavailable.';
    }

    return hindi
      ? `वर्तमान अनुमानित यूरोपीय एयर क्वालिटी इंडेक्स ${aqi} है।`
      : `The estimated European Air Quality Index is ${aqi}.`;
  }

  if (/wind|हवा|पवन|hawa/.test(q)) {
    return hindi
      ? `अभी हवा की गति ${wind} किलोमीटर प्रति घंटा है।`
      : `Current wind speed is ${wind} kilometers per hour.`;
  }

  if (/sunrise|सूर्योदय/.test(q)) {
    return hindi
      ? `आज सूर्योदय ${clockTime(daily.sunrise[0])} पर है।`
      : `Sunrise is at ${clockTime(daily.sunrise[0])} local time.`;
  }

  if (/sunset|सूर्यास्त/.test(q)) {
    return hindi
      ? `आज सूर्यास्त ${clockTime(daily.sunset[0])} पर है।`
      : `Sunset is at ${clockTime(daily.sunset[0])} local time.`;
  }

  if (/cloud|बादल|badal/.test(q)) {
    const cover = format(current.cloudCover);

    return hindi
      ? `अभी बादलों का अनुमानित कवरेज ${cover} प्रतिशत है।`
      : `Estimated cloud cover is ${cover} percent.`;
  }

  if (
    /temperature|तापमान|temp|गर्मी|ठंड/.test(q)
  ) {
    return hindi
      ? `अभी ${location.name} में तापमान ${temp} डिग्री सेल्सियस है।`
      : `The temperature in ${location.name} is ${temp} degrees Celsius.`;
  }

  if (/weather|मौसम|mausam|forecast/.test(q)) {
    return hindi
      ? `${location.name} में अभी तापमान ${temp} डिग्री है। हवा में नमी ${humidity} प्रतिशत और हवा की गति ${wind} किलोमीटर प्रति घंटा है।`
      : `In ${location.name}, the temperature is ${temp} degrees Celsius, humidity is ${humidity} percent, and wind speed is ${wind} kilometers per hour.`;
  }

  return hindi
    ? 'अभी ऑनलाइन AI उपलब्ध नहीं है। आप स्थानीय मौसम, तापमान, बारिश या नमी के बारे में पूछ सकते हैं।'
    : 'The online AI is unavailable. You can ask about local weather, temperature, rain or humidity.';
}

// ===========================================
// BUILD WEATHER CONTEXT FOR AI
// ===========================================

function buildWeatherContext(data: WeatherData) {
  const { current, daily, hourly, location } = data;

  const start = Math.max(
    0,
    hourly.time.findIndex(
      time => time >= current.time
    )
  );

  return {
    city: location.name,

    units: {
      temperature: 'Celsius',
      windSpeed: 'km/h',
      humidity: 'percent',
      rainProbability: 'percent',
      cloudCover: 'percent',
    },

    current: {
      time: current.time,
      temperature: current.temperature,
      humidity: current.humidity,
      windSpeed: current.windSpeed,
      cloudCover: current.cloudCover,
      europeanAqi: data.airQuality?.europeanAqi,
    },

    today: {
      maximumTemperature:
        daily.temperature2mMax[0],

      minimumTemperature:
        daily.temperature2mMin[0],

      rainProbability:
        daily.precipitationProbabilityMax[0],

      sunrise: daily.sunrise[0],
      sunset: daily.sunset[0],
    },

    tomorrow: {
      maximumTemperature:
        daily.temperature2mMax[1],

      minimumTemperature:
        daily.temperature2mMin[1],

      rainProbability:
        daily.precipitationProbabilityMax[1],

      sunrise: daily.sunrise[1],
      sunset: daily.sunset[1],
    },

    nextSixHours: hourly.time
      .slice(start, start + 6)
      .map((time, index) => ({
        time,

        temperature:
          hourly.temperature2m[start + index],

        rainProbability:
          hourly.precipitationProbability[
            start + index
          ],

        humidity:
          hourly.humidity[start + index],
      })),
  };
}

// ===========================================
// MAIN COSMO AI COMPONENT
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

  const [thinking, setThinking] =
    useState(false);

  const [voiceEnabled, setVoiceEnabled] =
    useState(true);

  const [input, setInput] =
    useState('');

  const [status, setStatus] =
    useState('Ready to talk');

  const [messages, setMessages] =
    useState<Message[]>([]);

  const [activeModel, setActiveModel] =
    useState('');

  const [connection, setConnection] =
    useState<'ready' | 'online' | 'fallback'>(
      'ready'
    );

  const recognitionRef =
    useRef<any>(null);

  const conversationRef =
    useRef<HTMLDivElement>(null);

  const mountedRef =
    useRef(true);

  const dataRef =
    useRef(data);

  const aiBusyRef =
    useRef(false);

  const voiceEnabledRef =
    useRef(true);

  const speechIdRef =
    useRef(0);

  const requestRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {

    mountedRef.current = true;

    return () => {

      mountedRef.current = false;

      requestRef.current?.abort();

      if (recognitionRef.current) {

        recognitionRef.current.onresult = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;

        recognitionRef.current.abort();

        recognitionRef.current = null;
      }

      speechIdRef.current += 1;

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

  }, [messages, thinking]);

  // =========================================
  // STOP VOICE
  // =========================================

  function stopAudio() {

    speechIdRef.current += 1;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setSpeaking(false);

    if (!aiBusyRef.current) {
      setStatus('Ready to talk');
    }
  }

  // =========================================
  // SPEAK AI RESPONSE
  // =========================================

  function speak(
    text: string,
    readyStatus = 'Ready to talk'
  ) {

    if (!mountedRef.current) return;

    if (
      !voiceEnabledRef.current ||
      !('speechSynthesis' in window)
    ) {

      setSpeaking(false);
      setStatus(readyStatus);

      return;
    }

    const speechId = ++speechIdRef.current;

    window.speechSynthesis.cancel();

    const cleanText = text
      .replace(/[*#`]/g, '')
      .trim();

    const speech =
      new SpeechSynthesisUtterance(cleanText);

    speech.lang = language;
    speech.rate = 0.96;
    speech.pitch = 1;
    speech.volume = 1;

    const voices =
      window.speechSynthesis.getVoices();

    const matchingVoice =
      voices.find(
        voice =>
          voice.lang.toLowerCase() ===
          language.toLowerCase()
      ) ||
      voices.find(
        voice =>
          voice.lang
            .toLowerCase()
            .startsWith(
              language.split('-')[0]
            )
      );

    if (matchingVoice) {
      speech.voice = matchingVoice;
    }

    setStatus('Preparing voice...');

    speech.onstart = () => {

      if (
        !mountedRef.current ||
        speechId !== speechIdRef.current
      ) return;

      setSpeaking(true);
      setStatus('Speaking...');

    };

    speech.onend = () => {

      if (
        !mountedRef.current ||
        speechId !== speechIdRef.current
      ) return;

      setSpeaking(false);
      setStatus(readyStatus);

    };

    speech.onerror = () => {

      if (
        !mountedRef.current ||
        speechId !== speechIdRef.current
      ) return;

      setSpeaking(false);

      setStatus(
        'Voice unavailable — read the answer below'
      );

    };

    window.speechSynthesis.speak(speech);

  }

  // =========================================
  // AI BACKEND CONNECTION
  // =========================================

  async function submitQuestion(
    question: string
  ) {

    const text = question.trim();

    if (
      !text ||
      aiBusyRef.current
    ) return;

    stopAudio();

    aiBusyRef.current = true;

    setThinking(true);

    setInput('');

    setStatus('Cosmo AI is thinking...');

    setMessages(previous => [

      ...previous.slice(-18),

      {
        role: 'user',
        text,
      },

    ]);

    const controller =
      new AbortController();

    requestRef.current = controller;

    const timeout = window.setTimeout(
      () => controller.abort(),
      35000
    );

    let answer = '';

    let fallback = false;

    try {

      const weatherContext =
        buildWeatherContext(
          dataRef.current
        );

      const response = await fetch(
        '/api/cosmo-ai',
        {

          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({

            question: text.slice(0, 500),

            language,

            weather: weatherContext,

          }),

          signal: controller.signal,

        }
      );

      const result = await response.json();

      if (!response.ok) {

        throw new Error(
          result.error ||
          'AI backend unavailable'
        );

      }

      if (
        typeof result.answer !== 'string' ||
        !result.answer.trim()
      ) {

        throw new Error(
          'Empty AI response'
        );

      }

      if (!mountedRef.current) return;

      answer = result.answer.trim();

      setConnection('online');

      setActiveModel(
        typeof result.model === 'string'
          ? result.model
          : 'Online AI'
      );

    } catch (error) {

      if (!mountedRef.current) return;

      console.warn(
        'Cosmo AI request failed:',
        error
      );

      fallback = true;

      setConnection('fallback');

      setActiveModel('');

      answer = answerQuestion(
        text,
        dataRef.current,
        language
      );

    } finally {

      window.clearTimeout(timeout);

      if (requestRef.current === controller) {

        requestRef.current = null;

        aiBusyRef.current = false;

        if (mountedRef.current) {
          setThinking(false);
        }

      }

    }

    if (
      !mountedRef.current ||
      !answer
    ) return;

    setMessages(previous => [

      ...previous.slice(-19),

      {
        role: 'assistant',

        text: fallback
          ? `${
              language === 'hi-IN'
                ? '[स्थानीय मौसम असिस्टेंट]'
                : '[Local weather fallback]'
            }\n${answer}`
          : answer,

      },

    ]);

    speak(
      answer,
      fallback
        ? 'Local weather mode'
        : 'Ready to talk'
    );

  }

  // =========================================
  // MICROPHONE CONNECTION
  // =========================================

  function startListening() {

    if (aiBusyRef.current) return;

    if (recognitionRef.current) {

      recognitionRef.current.stop();

      return;

    }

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

    stopAudio();

    const recognition =
      new Recognition();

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

        recognition.stop();

        void submitQuestion(transcript);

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

      if (
        recognitionRef.current === recognition
      ) {
        recognitionRef.current = null;
      }

      setStatus(previous =>

        previous === 'Listening...'

          ? 'Ready to talk'

          : previous

      );

    };

    try {

      recognition.start();

    } catch {

      recognitionRef.current = null;

      setListening(false);

      setStatus(
        'Unable to start microphone.'
      );

    }

  }

  // =========================================
  // VOICE ON / OFF
  // =========================================

  function toggleVoice() {

    const enabled =
      !voiceEnabledRef.current;

    voiceEnabledRef.current = enabled;

    setVoiceEnabled(enabled);

    if (!enabled) {

      stopAudio();

    }

  }

  const suggestions =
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

        ];

  // =========================================
  // PREMIUM COSMO AI INTERFACE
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

            Intelligent weather and space assistant

          </p>

        </div>

      </div>

      <div className="cw-glass cosmo-ai-panel">

        {/* HEADER */}

        <div className="cosmo-ai-header">

          <div className="cosmo-ai-logo">

            <Sparkles size={27} />

          </div>

          <div>

            <h3>Cosmo AI</h3>

            <p>

              {activeModel ||

                'Intelligent Voice Assistant'}

            </p>

          </div>

          <span className="cosmo-ai-ready">

            {thinking

              ? 'Thinking'

              : connection === 'online'

                ? 'AI Online'

                : connection === 'fallback'

                  ? 'Local Mode'

                  : 'Ready'}

          </span>

        </div>

        {/* LANGUAGE AND AUDIO SETTINGS */}

        <div className="cosmo-ai-settings">

          <div className="cosmo-ai-language">

            <Languages size={18} />

            <select

              value={language}

              disabled={
                listening ||
                speaking ||
                thinking
              }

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

            onClick={toggleVoice}

          >

            {voiceEnabled

              ? <Volume2 size={18} />

              : <VolumeX size={18} />}

            {voiceEnabled

              ? 'Voice ON'

              : 'Voice OFF'}

          </button>

        </div>

        {/* ANIMATED AI ORB */}

        <div className="cosmo-ai-orb-container">

          <div

            className={`cosmo-ai-orb ${

              listening ||
              speaking ||
              thinking

                ? 'active'

                : ''

            }`}

          >

            <div className="cosmo-ai-orb-ring ring-one" />

            <div className="cosmo-ai-orb-ring ring-two" />

            <div className="cosmo-ai-orb-ring ring-three" />

            <div className="cosmo-ai-orb-core">

              {thinking

                ? <Loader2 size={58} className="animate-spin" />

                : <AudioLines size={65} />}

            </div>

          </div>

          <h3 aria-live="polite">

            {status}

          </h3>

          <p>

            Ask about weather in {data.location.name}

          </p>

          {/* MICROPHONE BUTTON */}

          <div className="cosmo-ai-actions">

            <button

              type="button"

              disabled={thinking}

              className={`cosmo-ai-mic ${

                listening

                  ? 'recording'

                  : ''

              }`}

              onClick={startListening}

              aria-label={

                listening

                  ? 'Stop listening'

                  : 'Start microphone'

              }

            >

              {thinking

                ? <Loader2 size={28} className="animate-spin" />

                : listening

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

            {thinking

              ? 'Processing your question'

              : listening

                ? 'Microphone active'

                : speaking

                  ? 'Cosmo AI is speaking'

                  : 'Tap the microphone to speak'}

          </small>

        </div>

        {/* CONVERSATION HISTORY */}

        <div

          ref={conversationRef}

          className="cosmo-ai-conversation"

          aria-live="polite"

        >

          {messages.length === 0 && (

            <div className="cosmo-ai-message assistant">

              {language === 'hi-IN'

                ? 'नमस्ते! मैं कॉस्मो AI हूँ। आप मौसम, पृथ्वी और अंतरिक्ष के बारे में सवाल पूछ सकते हैं।'

                : 'Hello! I am Cosmo AI. Ask me about weather, Earth or space.'}

            </div>

          )}

          {messages.map((message, index) => (

            <div

              key={index}

              className={`cosmo-ai-message ${message.role}`}

            >

              <small>

                {message.role === 'assistant'

                  ? 'COSMO AI'

                  : 'YOU'}

              </small>

              <p style={{ whiteSpace: 'pre-wrap' }}>

                {message.text}

              </p>

            </div>

          ))}

          {thinking && (

            <div className="cosmo-ai-message assistant">

              <small>COSMO AI</small>

              <p>

                Thinking...

              </p>

            </div>

          )}

        </div>

        {/* SUGGESTED QUESTIONS */}

        <div className="cosmo-ai-suggestions">

          {suggestions.map(question => (

            <button

              key={question}

              type="button"

              disabled={listening || thinking}

              onClick={() =>

                void submitQuestion(question)

              }

            >

              {question}

            </button>

          ))}

        </div>

        {/* TEXT INPUT */}

        <form

          className="cosmo-ai-input"

          onSubmit={event => {

            event.preventDefault();

            void submitQuestion(input);

          }}

        >

          <input

            type="text"

            value={input}

            disabled={thinking}

            onChange={event =>

              setInput(event.target.value)

            }

            placeholder="Ask Cosmo AI..."

            aria-label="Ask Cosmo AI a question"

            maxLength={500}

          />

          <button

            type="submit"

            disabled={

              !input.trim() ||

              listening ||

              thinking

            }

            aria-label="Send question"

          >

            {thinking

              ? <Loader2 size={20} className="animate-spin" />

              : <Send size={20} />}

          </button>

        </form>

        {/* CONNECTION AND PRIVACY */}

        <p className="cosmo-ai-privacy">

          Your questions, selected city and weather

          data may be sent to the configured AI provider.

          Speech recognition may use your browser's

          online speech service.

          Microphone access starts only when requested.

          Do not share private information.

        </p>

      </div>

    </section>

  );

}
